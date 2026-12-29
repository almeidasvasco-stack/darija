# Darija

A personal course in Moroccan Darija, built on spaced recall and speaking. It is an installable web app (PWA) that works offline on iPhone and Windows, with no build step.

Open it at https://almeidasvasco-stack.github.io/darija/

## How it teaches

A daily session of 10 to 45 minutes: recall what is about to be forgotten, meet new items, drill one grammar pattern, train the ear, then a dialogue or a timed talk. Each item has two separate memories, hearing it and saying it, scheduled with FSRS-6. The studies behind each part are in the app under Progress > Why it works this way.

## Files

- `js/content.js`: the course. 14 units with words, a pattern, a dialogue and a speaking task, plus the ear-training pairs.
- `js/srs.js` scheduling, `js/store.js` saved progress and session data, `js/session.js` the study screens, `js/views.js` the five tabs, `js/audio.js` playback and recording, `js/ui.js` shared pieces.
- `js/talk.js`: spoken conversations. The browser connects straight to Google's Gemini Live with a key the learner pastes in; the key is kept in that browser's `localStorage` under `darija.google` and is never in the code or the backup. The learner taps to start and stop each turn, so pauses don't cut them off. Afterwards a text model listens to the recorded turns and returns corrections, which feed the next conversation.
- `audio/`: one clip per text and voice. `clips.js` is generated.
- `CLAUDE-PROJECT-INSTRUCTIONS.md`: text to paste into the "Darija Tutor" Claude project.

## Changing things

1. Edit `js/content.js`, then run `python3 tools/check-content.py [DODa folder]`. It compares the Latin and Arabic spelling and lists words that are rare in the dataset.
2. Run `python3 tools/make-audio.py` for the missing clips, then `python3 tools/check-audio.py --retake 2`. Ear training only uses clips that pass this check.
3. Run `node tests/app.test.js` (needs Playwright).
4. Bump `VERSION` in `sw.js` so installed copies update.

For native Moroccan voices (needs the ElevenLabs Starter plan): `python3 tools/make-audio.py --set moroccan --drop-others`, then step 2's check.

Fonts: Hanken Grotesk and IBM Plex Sans Arabic, both under the SIL Open Font License (see `fonts/`).
