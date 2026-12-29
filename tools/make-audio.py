#!/usr/bin/env python3
"""Make the voice clips with ElevenLabs and write audio/clips.js.

  ELEVENLABS_API_KEY=... python3 tools/make-audio.py --dry-run     what is missing, and what it costs
  ELEVENLABS_API_KEY=... python3 tools/make-audio.py               make the missing clips
  ... --drop-others                                                afterwards, remove the clips of the other set

One file per text and voice: audio/<voice>-<hash>.mp3. Existing files are never remade,
so a rerun only costs credits (1 per character) for new or changed text.
Texts come from js/content.js. Words and drills use every "main" voice, words also use the "word" voice
(hearing several speakers helps the ear), the other
person in a dialogue uses a male voice, and ear training uses every voice in the set.
"""
import argparse, concurrent.futures, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
V2, V3, V4 = "eleven_multilingual_v2", "eleven_v3", "eleven_v4"
# tag: (voice id, f/m, roles, model)
SETS = {
    # Native Moroccan voices (paid plan). Voice and model pairs were picked on 2026-12-29 by transcribing test
    # words back: short words came out right most often with these.
    "moroccan": {"ghizlane": ("OfGMGmhShO8iL9jCkXy8", "f", {"main", "you", "ear"}, V4),
                 "hamid": ("A9ATTqUUQ6GHu0coCz8t", "m", {"main", "other", "ear"}, V2),
                 "jawad": ("PmGnwGtnBs40iau7JfoF", "m", {"word", "ear"}, V2)},
    # Built-in voices, usable on the free plan. Their short words sound English at times.
    "free": {"sarah": ("EXAVITQu4vr4xnSDxMaL", "f", {"main", "you", "ear"}, V3),
             "george": ("JBFqnCBsd6RMkjVDRZzb", "m", {"other", "ear"}, V3),
             "laura": ("FGY2WhTYpPnrIDTdsKH5", "f", {"ear"}, V3)},
}

def clip_key(ar):  # must match clipKey() in js/audio.js
    return re.sub(r"\s+", " ", re.sub(r"[؟?….!،,]", "", ar)).strip()

def texts():
    """{key: (text to read, roles)} for everything in the course."""
    js = ("const c=require(process.argv[1]);const o=[];c.UNITS.forEach(u=>{u.items.forEach(i=>o.push([i[1],'main'],[i[1],'word']));"
          "u.pattern.drills.forEach(d=>o.push([d[2],'main']));u.dialogue.lines.forEach(l=>o.push([l[2],l[0]==='Y'?'you':'other']))});"
          "c.EAR.forEach(e=>e.pairs.flat().forEach(p=>o.push([p[1],'ear'])));console.log(JSON.stringify(o))")
    out = {}
    for ar, role in json.loads(subprocess.run(["node", "-e", js, os.path.join(ROOT, "js/content.js")], capture_output=True, text=True, check=True).stdout):
        out.setdefault(clip_key(ar), (ar.replace("…", "").strip(), set()))[1].add(role)
    return out

def path_for(tag, key):
    return "audio/%s-%s.mp3" % (tag, hashlib.sha1(key.encode("utf8")).hexdigest()[:10])

def tts(key, voice, text, model):
    body = {"text": text, "model_id": model}
    if model != V2: body["language_code"] = "ar"      # multilingual v2 rejects a language code
    req = urllib.request.Request("https://api.elevenlabs.io/v1/text-to-speech/%s?output_format=mp3_44100_64" % voice,
        data=json.dumps(body).encode("utf8"),
        headers={"xi-api-key": key, "Content-Type": "application/json", "Accept": "audio/mpeg"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf8", "replace")[:300]
            if e.code in (429, 500, 502, 503) and attempt < 4:
                time.sleep(4 * (attempt + 1)); continue
            sys.exit("ElevenLabs refused %r (%s): %s" % (text, e.code, body))
        except (urllib.error.URLError, TimeoutError):
            time.sleep(4 * (attempt + 1))
    sys.exit("No answer from ElevenLabs for %r" % text)

def ear_pairs():
    js = "const c=require(process.argv[1]);console.log(JSON.stringify(c.EAR.flatMap(e=>e.pairs.map(p=>[e.ar,p.map(x=>x[1])]))))"
    rows = json.loads(subprocess.run(["node", "-e", js, os.path.join(ROOT, "js/content.js")], capture_output=True, text=True, check=True).stdout)
    return [(letters, [clip_key(x) for x in pair]) for letters, pair in rows]

def write_manifest(all_texts):
    sex = {t: v[1] for s in SETS.values() for t, v in s.items()}
    checked = {}
    if os.path.exists(os.path.join(ROOT, "audio/checked.json")):
        with open(os.path.join(ROOT, "audio/checked.json"), encoding="utf8") as f: checked = json.load(f)
    score = lambda f: checked.get(f, [0, "", 1])[2]
    have = {}
    for key in all_texts:
        clips = {}
        for tag in sex:
            if os.path.exists(os.path.join(ROOT, path_for(tag, key))):
                clips.setdefault(sex[tag], []).append(path_for(tag, key))
        # A clip that speech-to-text misheard is left out when another voice says the same text clearly.
        if any(score(f) >= 0.8 for v in clips.values() for f in v):
            clips = {s: ok for s, v in clips.items() if (ok := [f for f in v if score(f) >= 0.55 or re.search(r"\d", checked[f][1])])}
        if clips: have[key] = clips
    # Ear training plays only clips in which speech-to-text heard the right consonant (see check-audio.py).
    ear = {}
    for letters, pair in ear_pairs():
        for side, key in enumerate(pair):
            good, wrong = letters[side], letters[1 - side]
            files = [f for v in have.get(key, {}).values() for f in v if good in re.sub("[أإآ]", "أ", checked.get(f, [0, ""])[1]) and wrong not in checked[f][1]]
            if files: ear[key] = files
    with open(os.path.join(ROOT, "audio/clips.js"), "w", encoding="utf8") as f:
        f.write("// Generated by tools/make-audio.py. Arabic text -> clips by female (f) and male (m) voices.\nconst AUDIO = ")
        f.write(json.dumps(have, ensure_ascii=False, indent=0) + ";\n")
        f.write("const EAR_CLIPS = " + json.dumps(ear, ensure_ascii=False, indent=0) + ";\n")
    print("ear training:", sum(all(k in ear for k in p) for _, p in ear_pairs()), "of", len(ear_pairs()), "pairs clean")
    print("clips.js covers", len(have), "of", len(all_texts), "texts")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--set", choices=SETS, default="moroccan")
    ap.add_argument("--limit", type=int, default=10**9, help="stop after this many clips")
    ap.add_argument("--drop-others", action="store_true", help="delete clips made with the other set")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    voices, everything = SETS[a.set], texts()
    todo = [(tag, v, key, text) for key, (text, roles) in everything.items() for tag, v in voices.items()
            if roles & v[2] and not os.path.exists(os.path.join(ROOT, path_for(tag, key)))]
    print(len(todo), "clips missing,", sum(len(t[3]) for t in todo), "characters")
    if a.dry_run: return
    if todo:
        key = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("Set ELEVENLABS_API_KEY first.")
        def make(t):
            tag, v, k, text = t; data = tts(key, v[0], text, v[3])
            with open(os.path.join(ROOT, path_for(tag, k)), "wb") as f: f.write(data)
        with concurrent.futures.ThreadPoolExecutor(5) as ex:
            for n, _ in enumerate(ex.map(make, todo[:a.limit]), 1):
                if n % 100 == 0: print(n, "made", flush=True)
    if a.drop_others and len(todo) <= a.limit:
        keep = {os.path.basename(path_for(t, k)) for t in voices for k in everything}
        for f in os.listdir(os.path.join(ROOT, "audio")):
            if f.endswith(".mp3") and f not in keep: os.remove(os.path.join(ROOT, "audio", f))
    write_manifest(everything)

if __name__ == "__main__":
    main()
