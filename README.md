# Darija

A personal app for learning Moroccan Darija. It is an installable web app (PWA) that works offline on iPhone and Windows.

Open it at https://almeidasvasco-stack.github.io/darija/

- `data.js` holds the word list and the hard-sounds drill.
- `audio/` holds one voice clip per word (made with `tools/make-audio.py`, ElevenLabs voice "Sarah", checked by a Darija speaker). New words: run the script again; it only makes clips that are missing.
- `CLAUDE-PROJECT-INSTRUCTIONS.md` holds the text to paste into the "Darija Tutor" Claude project.
- When you release a change, bump `VERSION` in `sw.js` so installed copies update.
