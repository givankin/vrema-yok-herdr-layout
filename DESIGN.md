# Design notes

Vremå Yok is one studio for jumping among projects and running Claude Code, Codex, agy, Grok and shells, with very little administration.

## Look

Industrial, worn hardware and cyberpunk. Keep the dark cassette, distressed lettering, mechanical iris and activity-driven motion. Text must stay readable on it, and test.mjs enforces contrast in all three scenes. Accent color marks hover, press and the active project, never a resting button.

## Decisions

- The setlist is the starting point. Sessions are matched to it by physical checkout across spaces. A separate Live list repeated it and was removed. Only sessions outside the setlist are listed, under Elsewhere. Separate worktrees stay distinct. Never merge a remote machine with the local checkout.
- New session opens a fresh tab inside the selected local project. Keep the destination visible. Never send text into the focused shell. An earlier clipboard workflow left prompts in zsh.
- Cue forms, copy prompts, automatic handoffs and a commit histogram were tried and removed. They took up space without helping.
- Agent status uses shapes, explained once in a legend, not words.
- No project is built in. The setlist starts empty.
- Usage comes only from each CLI's own report. Never read credentials or call provider endpoints. Unknown is hidden, never an old or guessed number.
