# Darija

A personal course in Moroccan Darija, built on spaced recall and speaking. It is an installable web app (PWA) that works offline on iPhone and Windows, with no build step.

Open it at https://almeidasvasco-stack.github.io/darija/

## How it teaches

A daily session of 10 to 45 minutes: recall what is about to be forgotten, meet new items, drill one grammar pattern, train the ear, then a dialogue or a timed talk. Each item has two separate memories, hearing it and saying it, scheduled with FSRS-6. The studies behind each part are in the app under Progress > Why it works this way.

## Files

- `js/content.js`: the course. 28 units with words, a pattern, a dialogue and a speaking task, plus the ear-training pairs.
- `js/srs.js` scheduling, `js/store.js` saved progress and session data, `js/session.js` the study screens, `js/views.js` the five tabs, `js/audio.js` playback and recording, `js/ui.js` shared pieces.
- `audio/`: one clip per text and voice. `clips.js` is generated.
- `CLAUDE-PROJECT-INSTRUCTIONS.md`: text to paste into the "Darija Tutor" Claude project.

## Changing things

1. Edit `js/content.js`, then run `python3 tools/check-content.py [DODa folder]`. It compares the Latin and Arabic spelling and lists words that are rare in the dataset.
2. Run `python3 tools/make-audio.py` for the missing clips, then `python3 tools/check-audio.py --retake 2`. Ear training only uses clips that pass this check.
3. Run `node tests/app.test.js` (needs Playwright).
4. Bump `VERSION` in `sw.js` so installed copies update.

The clips use three Moroccan voices from the ElevenLabs library, which need a paid plan (Starter is enough). The clips keep working after the plan ends, and only new text needs it again. On the free plan, `--set free` makes new clips with the built-in voices.

Fonts: Hanken Grotesk and IBM Plex Sans Arabic, both under the SIL Open Font License (see `fonts/`).
