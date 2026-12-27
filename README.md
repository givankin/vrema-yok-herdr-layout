# Vremå Yok

A dark cassette-deck layout for [Herdr Desktop](https://herdr.dev) on macOS. Your projects are the setlist, each row shows what its agents are doing, and the header moves when agents work.

![Vremå Yok with a demo setlist](preview.png)

## Install

You need Herdr Desktop (built against 0.1.21), Git and Node 25. Then:

```sh
git clone https://github.com/givankin/vrema-yok-herdr-layout
cd vrema-yok-herdr-layout
node install.mjs          # preview what would change
node install.mjs --apply  # copy into ~/.config/herdr-app
```

Then open **View → Layout → vrema-yok** and add a project with the folder-plus button. Replaced files are backed up under Herdr's `backups` directory. No npm install is needed.

## Using it

The tape names the active project, or the song when Spotify is playing.

- **Setlist** lives under the cassette. The icon on the right is its most urgent agent status. A triangle is **blocked** and needs your input, a check is **done** and not looked at yet, a reel is **working**, a moon is **idle** and ready for a prompt. No icon means no agent. ×2 means the project has two agents (or two shells, if it has no agents), and clicking again goes to the next one. A legend explains them until dismissed. The ? next to Setlist brings it back. Click a project to focus that agent (blocked, done, working, then idle), click again for the next one, or open a shell in a new space if nothing is running. Right-click for the menu of its Herdr space. **SHARED** marks a project where two or more agents are working or blocked. Drag a row onto another row to move it. Folder-plus pins another local folder and draws it a cover, chosen from words in the folder name such as camera, board, brain or synth, otherwise abstract. Covers are saved in data/vrema-yok under the Herdr config folder. Edit the SVG there to use your own. Pencil reveals rename, move-up and remove controls. Renaming changes only the name shown here, Enter saves, Esc cancels and a blank name restores the folder name. Removing a shortcut leaves files and sessions intact.
- **Spotify** (macOS) puts the current track of the Spotify app on this Mac on the cassette label. Click the cassette to play or pause. The reels stop while it is paused, and the project name returns when Spotify is closed. The pencil beside Setlist reveals a button to always show the project name. macOS may ask once to let Herdr control Spotify. Music playing on another device may not appear.
- **Elsewhere** appears only when a session belongs to no setlist project, such as your home folder or another machine. Click to focus it.
- **New session** always shows the destination. Choose Claude, Codex, agy (Antigravity), Grok or Shell to open a blank tab in that project. There is no automatically submitted task. A CLI may ask for trust or login. Launches are local only.
- **Dock badge** (macOS) counts the agents that are blocked and need your input. It updates while Herdr is in the background, and clears when none are waiting.
- **Usage** is the thin lines in the Claude, Codex, agy and Grok buttons: the 5-hour limit on top, the weekly limit below. A line fills as the limit is used and turns orange from 80%. Hover for percentages, reset times and narrower limits. agy shows its Gemini limits, with the other model group in the tooltip. Grok only reports a weekly limit. A missing line means that limit is unknown.
- **Git** shows the branch and changes. Expand it for the latest commit and up to eight status entries. The branch button opens Herdr’s worktree dialog. Status refreshes on focus, agent activity and file changes (at most every 3 seconds), with a 30 second fallback, while visible and active.
- The three dots switch between Start Oye, Time2yok and Last Rave. Other controls pause motion, collapse the header and expand the panorama. The iris markings and reels react to agent activity. Click the headline, such as 2 BLOCKED, to jump to the agent waiting longest.

## What it touches

The mod does not read terminal contents or credentials, and makes no network requests of its own. For usage it runs `claude -p /usage`, `codex app-server`, `agy usage` and `grok usage` about every 5 minutes while the window is active. Those tools contact their own services with your existing login. No prompt is sent and no session is saved. While Spotify is open and its track display is on, it asks that app for the current track through `osascript` every 5 seconds while the window is visible. It never starts Spotify. It also runs `pwd`, `mkdir` and read-only `git` commands, watches the active checkout for changes, and writes only cover SVGs in Herdr's `data/vrema-yok` folder plus its own settings through Herdr. Agents start only when you click.

## Developing

Read [DESIGN.md](DESIGN.md) for design context and [AGENTS.md](AGENTS.md) for the development loop. Run the tests with `node test.mjs`. This repository is the source of truth. Herdr watches the installed copy, so changes appear after `node install.mjs --apply`. Set `HERDR_APP_HOME` to test an isolated installation.

## License

[MIT](LICENSE)
