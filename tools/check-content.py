#!/usr/bin/env python3
"""Check js/content.js.

1. Every Latin spelling must match its Arabic script, consonant by consonant.
2. Every Arabic word is looked up in the Darija Open Dataset (DODa, CC BY-NC 4.0,
   https://github.com/darija-open-dataset/dataset); words it rarely contains are listed for review.

  pip download pydoda --no-deps && unzip pydoda-*.whl
  python3 tools/check-content.py path/to/pydoda/dataset
"""
import collections, csv, glob, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def content():
    js = ("const c=require(process.argv[1]);const o=[];c.UNITS.forEach(u=>{"
          "u.items.forEach(i=>o.push([u.id+' item',i[0],i[1],i[2]]));"
          "u.pattern.drills.forEach(d=>o.push([u.id+' drill',d[1],d[2],d[0]]));"
          "u.dialogue.lines.forEach(l=>o.push([u.id+' line',l[1],l[2],l[3]]))});"
          "c.EAR.forEach(e=>e.pairs.flat().forEach(p=>o.push(['ear '+e.id,...p])));console.log(JSON.stringify(o))")
    return json.loads(subprocess.run(["node", "-e", js, os.path.join(ROOT, "js/content.js")], capture_output=True, text=True, check=True).stdout)

MARKS = re.compile("[\u064b-\u0652\u0640]")
AR = {"ص": "s", "س": "s", "ط": "t", "ت": "t", "ض": "d", "ظ": "d", "د": "d", "ذ": "d", "ث": "t", "ز": "z", "ب": "b", "ف": "f", "ك": "k",
      "ق": "9", "گ": "g", "ع": "3", "ح": "7", "خ": "K", "غ": "G", "ش": "S", "ج": "j", "ر": "r", "ل": "l", "م": "m", "ن": "n", "ه": "h"}
def skel_ar(t):
    t = MARKS.sub("", t).replace("شكرا", "شكران").replace("طاكسي", "تاسي")
    t = re.sub(r"(^|\s)الما(?=\W|$)", r"\1لما", t)
    t = re.sub(r"(^|\s)(و|ف|ب|)لل", r"\1\2ل", t)
    t = re.sub(r"(^|\s)(ف|ب)?ال(?=\S\S)", r"\1\2", t)      # the article: compared without it
    return re.sub(r"(.)\1+", r"\1", "".join(AR.get(c, "") for c in t))
def skel_la(t):
    t = t.lower()
    t = re.sub(r"(^|\s)(sh|kh|gh|[ac-z0-9])-(?=\S)", r"\1", t)  # l-, s-, sh- ...
    t = t.replace("kh", "K").replace("gh", "G").replace("sh", "S").replace("p", "b").replace("v", "f").replace("q", "9")
    return re.sub(r"(.)\1+", r"\1", "".join(c for c in t if c in "stdzbfk9g37KGSjrlmnh"))
def norm(t):
    t = MARKS.sub("", t)
    t = re.sub("[أإآ]", "ا", t).replace("ى", "ا").replace("ة", "ا").replace("ڭ", "گ")
    t = re.sub(r"(.)\1+", r"\1", t)
    t = re.sub(r"(?<=\S\S)ه$", "ا", t)
    t = re.sub(r"^ما(?=..+ش$)", "", t)                       # ma...sh is often written as one word
    return t[:1] + re.sub("[اوي]", "", t[1:])

def main():
    rows, bad = content(), 0
    for where, la, ar, en in rows:
        a, b = skel_ar(ar), skel_la(la)
        fold = lambda x: re.sub("(.)\\1+", r"\1", re.sub("[jGg]", "g", x.replace("h", "")))
        if fold(a) != fold(b):
            bad += 1; print("MISMATCH %-9s %-34s %s   [%s / %s]" % (where, la, ar, b, a))
    print(len(rows), "entries,", bad, "spelling mismatches")
    if len(sys.argv) < 2: return
    freq = collections.Counter()
    for f in glob.glob(os.path.join(glob.escape(sys.argv[1]), "**", "*.csv"), recursive=True):
        for r in csv.DictReader(open(f, encoding="utf8", errors="replace")):
            for col in ("darija_ar",):
                for w in re.findall(r"[\u0600-\u06ff]+", r.get(col) or ""): freq[norm(w)] += 1
    print(sum(freq.values()), "dataset words")
    seen = {}
    for where, la, ar, en in rows:
        for w in re.findall(r"[\u0621-\u06ff]+", ar):
            v = norm(w); forms = {v}
            for p in ("ال", "ل", "و", "ف", "ب", "فال", "بال", "لل"):
                if v.startswith(p) and len(v) - len(p) >= 2: forms |= {v[len(p):], "ل" + v[len(p):], "ال" + v[len(p):]}
            n = sum(freq[x] for x in forms)
            if n < 4 and v not in seen: seen[v] = 1; print("RARE %d  %-12s in %-9s %s = %s" % (n, w, where, la, en))
    print(len(seen), "rare words to review")
main()
