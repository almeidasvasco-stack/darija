#!/usr/bin/env python3
"""Listen to every clip with ElevenLabs speech-to-text and compare it with the intended text.

  ELEVENLABS_API_KEY=... python3 tools/check-audio.py            transcribe new or changed clips
  ELEVENLABS_API_KEY=... python3 tools/check-audio.py --retake 2 also remake the clips that came out wrong, keep the best take

Results go to audio/checked.json: {file: [size, transcript, similarity 0-1]}. This catches broken
clips and wrong consonants. It can't judge accent: that needs a Darija speaker.
make-audio.py reads the file and lets only clean clips into ear training.
"""
import argparse, concurrent.futures, difflib, importlib.util, json, os, re, sys, time, urllib.error, urllib.request, uuid
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("make_audio", os.path.join(ROOT, "tools/make-audio.py"))
ma = importlib.util.module_from_spec(spec); spec.loader.exec_module(ma)
OUT = os.path.join(ROOT, "audio/checked.json")

def norm(t):
    t = re.sub("[\u064b-\u0652]", "", t)
    t = re.sub("[أإآ]", "ا", t).replace("ى", "ا").replace("ة", "ه")
    return re.sub(r"(.)\1+", r"\1", re.sub(r"[^\u0621-\u06ff]", "", t))
def similarity(want, heard): return round(difflib.SequenceMatcher(None, norm(want), norm(heard)).ratio(), 2)

def hear(key, data):
    b = uuid.uuid4().hex
    body = b"".join(('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n' % (b, n, v)).encode() for n, v in (("model_id", "scribe_v2"), ("language_code", "ar")))
    body += ('--%s\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n' % b).encode() + data + ("\r\n--%s--\r\n" % b).encode()
    for attempt in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body, headers={"xi-api-key": key, "Content-Type": "multipart/form-data; boundary=" + b}), timeout=90) as r:
                return json.load(r)["text"]
        except urllib.error.HTTPError as e:
            if e.code == 400: return ""            # too short to contain speech
            time.sleep(3 * (attempt + 1))
        except (urllib.error.URLError, TimeoutError): time.sleep(3 * (attempt + 1))
    sys.exit("Speech-to-text didn't answer")

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--retake", type=int, default=0); ap.add_argument("--below", type=float, default=0.55); a = ap.parse_args()
    key = os.environ.get("ELEVENLABS_API_KEY") or sys.exit("Set ELEVENLABS_API_KEY first.")
    done = json.load(open(OUT, encoding="utf8")) if os.path.exists(OUT) else {}
    voices = {t: v for s in ma.SETS.values() for t, v in s.items()}
    clips = [(t, k, text, ma.path_for(t, k)) for k, (text, _) in ma.texts().items() for t in voices if os.path.exists(os.path.join(ROOT, ma.path_for(t, k)))]
    done = {f: done[f] for *_, f in clips if f in done}
    def one(c):
        tag, k, text, f = c; full = os.path.join(ROOT, f); data = open(full, "rb").read(); old = done.get(f)
        best = old if old and old[0] == len(data) else None
        if not best: t = hear(key, data); best = [len(data), t, similarity(k, t)]
        for _ in range(a.retake):
            if best[2] >= a.below or re.search(r"\d", best[1]): break    # digits mean it understood a number
            data = ma.tts(key, voices[tag][0], text, voices[tag][3]); t = hear(key, data); s = similarity(k, t)
            if s > best[2]: open(full, "wb").write(data); best = [len(data), t, s]
        return f, best
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for f, r in ex.map(one, clips): done[f] = r
    json.dump(done, open(OUT, "w", encoding="utf8"), ensure_ascii=False, indent=0)
    low = sorted((r[2], f, r[1]) for f, r in done.items() if r[2] < a.below and not re.search(r"\d", r[1]))
    print(len(done), "clips checked,", len(low), "to review"); names = {f: k for _, k, _, f in clips}
    for s, f, t in low: print(s, f, "|", names[f], "| heard:", t)
    ma.write_manifest(ma.texts())
if __name__ == "__main__":
    main()
