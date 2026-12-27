# Design notes

Vremå Yok is one studio for jumping among projects and running Claude Code, Codex, agy, Grok and shells, with very little administration.

## Look

Industrial, worn hardware and cyberpunk. Keep the dark cassette, distressed lettering, mechanical iris and activity-driven motion. Text must stay readable on it, and test.mjs enforces contrast in all three scenes. Accent color marks hover, press and the active project, never a resting button.

## Decisions

- The setlist is the starting point, and its rows are areas of work, not folders. An area holds Herdr spaces, matched by name and then starting folder, so it always agrees with the tabs. Matching by each chat's current folder was tried and confused people when a chat moved. A separate Live list repeated the setlist and was removed. Never merge a remote machine with a local area.
- New session opens a fresh tab inside the selected local area. Keep the destination visible. Never send text into the focused shell. An earlier clipboard workflow left prompts in zsh.
- Cue forms, copy prompts, automatic handoffs and a commit histogram were tried and removed. They took up space without helping.
- Agent status uses shapes, explained once in a legend, not words.
- No project is built in. The setlist starts empty.
- Usage comes only from each CLI's own report. Never read credentials or call provider endpoints. Unknown is hidden, never an old or guessed number.
