# Vremå Yok development

Read DESIGN.md and README.md. This repository contains the source of the running Herdr Desktop layout. Keep unrelated tabs, processes and project folders untouched. Preserve existing changes and shared settings.

- mods/vrema-yok/main.js builds the sidebar and dispatches GPUI events. stage.js builds the animated header and cassette. model.js handles project identity and read-only Git. cover.js draws a cover for each setlist folder. spotify.js reads the current track from the Mac app. next.js parses the notes for the next panel, which main.js draws when props.part is "next". setlist.js matches saved rows to Herdr spaces. route.js contains ordering, urgency and session launch logic. layouts/vrema-yok.json wires the native blocks together.
- Herdr Desktop 0.1.21 uses native GPUI JavaScript. Consult ~/.config/herdr-app/AGENTS.md, herdr.d.ts and gpui-kit.d.ts for the installed API. No DOM, Node APIs or JS frame timers in mods.
- Preserve the dubplate.setlist.v1 key, named after an earlier prototype. It holds people's saved setlists. Never hand-edit shared.json. Saved covers in data/vrema-yok are never overwritten. Keep personal project names and paths out of the repository.
- Run node test.mjs. Tests mock launches. Do not start agents or submit prompts for testing.
- For artwork changes, edit art.mjs for SVGs or material.mjs for textures and regenerate only the relevant assets with Node. The runtime consumes the checked-in results.
- Preview node install.mjs. When applying a requested change, run node install.mjs --apply, check for Herdr .error files and inspect the running layout. Use herdr-app check ./mods/vrema-yok in a graphical session when available. Never replace the whole Herdr config.
- RECIPE.md and preview.png feed the Herdr gallery. Update the recipe when behavior changes. Take the preview from an isolated HERDR_APP_HOME with demo projects, never from a real setlist.
