# Vremå Yok

A dark cassette deck for jumping among projects and coding agents. A worn, animated panorama runs across the top and speeds up while agents work. Below it, a cassette names the project you are in, your projects sit in a numbered setlist, and an icon beside each one says whether an agent there needs you. One click takes you to it.

![Vremå Yok](preview.png)

## What you see

Near-black `#0c0c0c` chrome with warm off-white `#ece8df` text. One accent runs through everything and comes from the chosen scene:

| Scene | Accent | Light | Tint (active row) |
|---|---|---|---|
| Start Oye | `#ff784d` | `#ffc492` | `#351b14` |
| Time2yok | `#88cee6` | `#d3f5ff` | `#102a33` |
| Last Rave | `#d6e458` | `#f8fabc` | `#282c13` |

**Header**, full width, 164px (42 compact, 342 expanded). Layered artwork: textured sky, a mechanical iris with rotating tick marks in the center, waveforms and chevrons drifting on two layers. The distressed VREMÅ YOK wordmark is on the left with the scene name under it. On the right are an 18-bar level meter, a headline such as `1 BLOCKED`, and a control strip: three scene dots, pause, compact, expand.

**Sidebar**, 340px, top to bottom:

- Herdr's own 46px top strip with search and the sidebar button.
- The cassette, 316 by 152 at full width. The project name is on its label and two reels turn. On macOS, while Spotify has a track, the label shows its title at 14px bold over the artist at 11px, with a play icon when paused.
- `S E T L I S T` in 11px Menlo, with help, edit and add-folder buttons. Rows are 32px: a two-digit number, a 24px square cover, the name at 13px, a 14px status icon, and a play triangle on the active project, which also gets the tint background.
- `E L S E W H E R E`, only when some space belongs to no area: the space name, then 26px rows. Agents show a status icon, plain shells a prompt icon.
- `NEW SESSION` and the destination area, a row of small folder chips when the area has several, then one row of five equal outlined icon buttons: Claude, Codex, agy, Grok, Shell. No labels: the tooltip names each one. Claude, Codex and agy carry two 2px usage meters (Grok only the weekly one) along the bottom inside edge, 5-hour over weekly, in the muted color, turning to the blocked color from 80%. No numbers on the button: percentages and reset times are in its tooltip.
- A Git line: branch, `2 changed` or `Clean`, and a worktree button.
- Herdr's own 34px foot.

Below 290px the sidebar becomes a rail with numbers and icons only.

**Work area**: Herdr's tabs at 46px, then panes with a 32px header, 1px border, 4px radius and 6px gaps. A Files and Changes panel, 368px, starts hidden.

## How it behaves

- On macOS the Dock badge shows how many agents are blocked, checked every second even in the background. It clears when none are, or when the layout is left.

Every status has its own shape, so color is never the only cue:

| Status | Icon | Color |
|---|---|---|
| blocked, needs your input | warning triangle | `#ff9b66` |
| done, not looked at yet | check in a disc | `#91c4d0` |
| working | cassette reel, turning | `#cfda82` |
| idle, ready for a prompt | crescent moon | `#aca9a1` |

- A setlist row shows the most urgent status in that project: blocked, done, working, idle. No icon means no agent. When clicks have more than one session to cycle through, `×2` sits before the icon.
- **A setlist row is an area**: a name, one or more folders, and the local Herdr spaces that carry its name or start inside one of its folders. The name wins over the folder. A linked worktree counts as its main checkout. Where a chat has moved since does not matter.
- **Click an area** to focus its most urgent agent, the longest-waiting first. Click again for the next. With only shells it cycles through those. With nothing open it creates a space there.
- **Click the header headline** to jump to the agent that has been in that status longest, then the next. It counts the most urgent status present. All idle reads `ONLINE`, no agents reads `STANDBY`.
- **Drag a setlist row** onto another to move it. An accent line shows where it lands. Edit mode adds rename, move-up and remove buttons. Rename edits the name in its row, and renames the spaces that had the old name: Enter or the check saves, Esc cancels, blank restores the folder name. The folder itself is untouched. Removing a shortcut touches no files or sessions.
- **Add a folder** and it gets its own cover: words in the folder name pick a subject (camera, board, synth, game, cli, web, brain), anything else is abstract. The same folder always gets the same cover.
- **Click the cassette** while it shows a Spotify track to play or pause. The reels stop while paused. Edit mode has a button to always show the project name.
- **Right-click a setlist row** for Herdr's space menu. `SHARED` appears on it when two or more agents in that checkout are working or blocked.
- **Click an Elsewhere row** to focus that terminal. Renaming a local space to an area's name moves it there.
- **In edit mode**, folder-plus on a row adds a folder. A folder that is already an area merges it in, and minus on the folder splits it out under its old name. `Area without a project` adds one that claims spaces by name only.
- **New session** opens a new tab in the named folder. It never types into a terminal or submits a prompt.
- **Click the Git line** for the latest commit and up to eight changed files.
- A status legend shows until `Got it` is pressed. The ? beside Setlist brings it back.
- Buttons look the same at rest. Hover brings the accent border, press the tint.
- Reels, iris, drift and meter move faster while agents work. Pause stops all of them.

## Built from

**Layout** `layouts/vrema-yok.json`, on the `graphite` theme with its own colors, `titlebar: none`:

```
root column
├─ stage          164px   vrema-yok { part: "stage" }
└─ desk row
   ├─ sidebar column  340px (76 to 460)
   │  ├─ top      46px    sheet-side { part: "top" }
   │  ├─ deck             vrema-yok
   │  └─ foot     34px    sheet-side { part: "foot" }
   └─ work column
      ├─ tabs     46px    sheet-tabs
      └─ work-body row
         ├─ main          active tab, sheet-pane headers
         └─ panel 368px, hidden: files / changes
```

**Mod** `mods/vrema-yok/`:

- `main.js`: the sidebar and its events.
- `stage.js`: scenes, header, cassette.
- `areas.js`: which area a space belongs to, merging and splitting, where a new session starts. Pure.
- `route.js`: ordering, urgency, grouping, starting sessions. Pure.
- `model.js`: which checkout a folder belongs to, Git status, refresh timing. Pure.
- `cover.js`: generated covers. Pure.
- `spotify.js`: the AppleScript for the current track and play/pause, and its parser. Pure.
- `usage.js`: the command and parser for each agent's limits, and when a reading expires. Pure.

**Shipped with Herdr:** the `sheet-side`, `sheet-tabs`, `sheet-pane`, `files`, `changes`, `menu` and `worktree` mods, icons from `workspace-chrome`, and program icons from `icons/`.

**From `herdr`:** `spaces`, `panes`, `agents`, `focused`, `knownAgents`, `exec`, `watchFolder`, `readTextFile`, `writeTextFile`, `pickFolder`, `openOverlay`, `shared`, `setShared`, `settings`, `window`, `theme`, `run`, `props`, `home`, `appHome`, `checking`, `setBadge`.

**Commands:** `agent.focus`, `pane.focus`, `space.new`, `space.select`, `tab.new`, `layout.resize`, `layout.switch`.

**Programs it runs:** `/bin/pwd`, `/bin/mkdir`, and read-only `git` (`rev-parse`, `status`, `symbolic-ref`, `log`) with optional locks and fsmonitor off. Claude, Codex, agy and Grok start sessions only from their buttons. Grok also runs `grok --help` when Herdr reports it missing, and `~/.local/bin/grok --help` if that fails. For usage, `claude -p /usage`, `codex app-server` (one `account/rateLimits/read`), `agy usage --json` and `grok usage --json` run every 5 minutes while the window is active, with a 20 second timeout and never overlapping. They contact their own services. On macOS `/bin/sh` runs `pgrep` and, only if Spotify is open, `osascript` to read its track every 5 seconds while the window is visible, or to play or pause on click. The mod itself makes no network requests.

**Files outside its folder:** it writes one SVG per project to `data/vrema-yok/` in the Herdr home, and watches the active checkout, plus its Git folder for a linked worktree.

**Saved state:** `dubplate.setlist.v1` (the setlist, `[{path, name, folders?: [{path, name}], id?}]`), `vrema.yok.mix`, `vrema.yok.still`, `vrema.yok.legend`, `vrema.yok.spotify` (false keeps the project name on the cassette).

**Art:** three 2700px sky PNGs from `material.mjs`, everything else SVG from `art.mjs`. Both are plain Node scripts, and the results are checked in.

## Watch out

- Check that Spotify is running before naming it in AppleScript, or macOS may start it or ask where it is.
- Animate with `spin` and `loop`. A JavaScript frame timer redraws the whole window.
- Match spaces to areas by name and starting folder, not by where a chat is now, or the setlist and the tabs disagree. Compare real paths (`pwd -P`). Unnamed spaces are called after their terminal's current folder, so ignore that name. Never merge a remote machine with a local folder.
- A linked worktree keeps its HEAD and index outside the checkout, so watch that folder too.
- On macOS `watchFolder` reports ignored folders as well. Skip `node_modules`, `.git/objects` and lock files, and read Git at most every 3 seconds. Keep a 30 second poll, since a watch can be lost.
- After `await`, check again that the project has not changed before opening a tab in it.
- Herdr caches images, so new cover art needs a new file name.
- Built and tested on macOS with Herdr Desktop 0.1.21. New sessions, projects and Git are local only. Remote terminals appear in Elsewhere.
- An agent that is not installed still has its button. Clicking it shows a message. Herdr may cache Grok as missing after it is installed; the Grok button still starts it when `grok` or `~/.local/bin/grok` runs.

## Done when

- `herdr-app check mods/vrema-yok` passes and `herdr-app status` lists no errors.
- With an empty setlist, `Add your first project folder` opens the folder picker, and the added project gets a cover.
- An agent that becomes blocked puts a triangle on its project and changes the headline to `1 BLOCKED`. Clicking either one focuses it.
- Two agents in one project: clicking its row twice visits both, blocked first.
- Creating a file in the active project changes the Git count within about 5 seconds while the window is active.
- Shell opens a new tab in the named folder with nothing typed into it.
- With Spotify playing, the cassette follows a track change within about 5 seconds, and a click pauses it. Closing Spotify brings back the project name and does not reopen it.
- All three scenes recolor the header, cassette, headings and active row. Pause stops the motion.
- A renamed area shows its new name in the setlist, on the cassette (when no track is showing) and by New session.
- Dragging the sidebar edge resizes it between 76 and 460px. Below 290px names, buttons and the cassette disappear and numbers and icons remain.
