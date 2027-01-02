# Design notes

Vremå Yok is one studio for jumping among projects and running Claude Code, Codex, agy, Grok and shells, with very little administration.

## Look

Industrial, worn hardware and cyberpunk. Keep the dark cassette, distressed lettering, mechanical iris and activity-driven motion. Text must stay readable on it, and test.mjs enforces contrast in all three scenes. Accent color marks hover, press and the active project, never a resting button.

## Decisions

- The setlist is the starting point, and it is simply Herdr's spaces, so it always agrees with the tabs. It also remembers closed ones, because Herdr drops a space with its last tab. Rows tied to folders were tried and confused people when a chat moved. Areas with several folders were tried and were one idea too many. A separate Live list repeated the setlist.
- New session opens a fresh tab inside the selected local space. Keep the destination visible. Never send text into the focused shell. An earlier clipboard workflow left prompts in zsh.
- Cue forms, copy prompts, automatic handoffs and a commit histogram were tried and removed. They took up space without helping.
- Agent status uses shapes, explained once in a legend, not words.
- No project is built in. The setlist starts empty.
- Usage comes only from each CLI's own report. Never read credentials or call provider endpoints. Unknown is hidden, never an old or guessed number.
- The next panel shows only the selected project, with one next step. Ideas sit below it without dates, counts or checkboxes: an invitation, not a backlog. One card for every project at once was tried for an evening; what was wanted was context for the work in front of you. The layout only reads the notes, so whatever writes them can change. Notes on private projects can sit in separate files. They show only while that project is selected, like everything in the panel.
