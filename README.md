# DG Form 104

A Foundry VTT module for the Delta Green system. It adds a
rearranged Agent sheet with dark and light themes, and a compendium of professions.
The sun or moon icon in the sheet's title bar switches between them.

| File | Purpose |
| --- | --- |
| `module.json` | The manifest. Tells Foundry the module's id, compatibility and which files to load. |
| `styles/agent-sheet.css` | The look. Both sets of colors are at the top. |
| `styles/layout.css` | Where things sit on the rearranged sheet and in its small windows. |
| `scripts/main.js` | The title bar icon, and remembering which theme each player chose. |
| `scripts/agent-sheet.js` | The rearranged sheet and its lists, such as skills, Bonds and gear. |
| `scripts/windows.js` | The small windows that open from the sheet, such as Rest and First Aid. |
| `scripts/tooltips.js` | Which numbers and bars each formatted tooltip shows. |
| `scripts/agent-data.js` | Small helpers that the sheet and its windows share. |
| `scripts/delta-green.js` | Everything borrowed from Delta Green's own code. Look here first when an update breaks the sheet. |
| `scripts/random-agent.js` | Rolls a random Agent and saves it to a blank character. |
| `scripts/random-lists.js` | The names, relationships and other lists for random Agents. Edit them here. |
| `scripts/tooltip-text.js` | The wording of the formatted tooltips. Edit the text here. |
| `styles/tooltips.css` | The look of our formatted tooltips. |
| `templates/` | The HTML that the sheet and its windows are filled in from. |
| `packs-source/` | The professions as readable files. Edit these. |
| `packs/` | The same professions as the database that Foundry opens. Made from `packs-source/`, never edited by hand. |
| `tools/build-packs.mjs` | Makes `packs/` from `packs-source/`. |
| `tests/` | The automatic tests, and the small imitation of Foundry that they run in. See Tests. |
| `playwright.config.mjs` | Settings for the tests. |
| `.github/workflows/tests.yml` | Tells GitHub to run the tests on every pull request. |
| `CLAUDE.md` | Working rules that Claude Code reads at the start of every session. |
| `docs/decisions.md` | Choices already made, and why. |
| `package.json`, `package-lock.json` | List the tools for the tests and the build. Foundry does not use them. |

## Install for development (Windows)

Foundry's default data folder is `%LOCALAPPDATA%\FoundryVTT`. If yours differs, use
the User Data Path shown in Foundry's configuration settings. In PowerShell:

```powershell
cd "$env:LOCALAPPDATA\FoundryVTT\Data\modules"
git clone https://github.com/kennethjoel/dg-form-104.git
```

The folder must be named `dg-form-104`, the same as the `id` in `module.json`.

1. Restart Foundry, then launch a Delta Green test world as Gamemaster.
2. Open **Manage Modules** from the game settings sidebar, tick **DG Form 104** and save.
3. After the reload, open an Agent. The sheet should be dark, with a sun icon in its title bar.

## Making changes

- After editing the CSS or JavaScript, press F5 in the world.
- After editing `module.json`, return to setup and relaunch the world. Restart Foundry if the change does not show.

## Tests

GitHub runs the tests on every pull request and on `main`. The pull request shows a green check when everything
passed, or a red cross. Click **Details** beside a red cross to see which test failed and what it expected.

To run them on your own computer, install [Node.js](https://nodejs.org) and do this once:

```powershell
npm install
npx playwright install chromium
```

From then on, `npm test` runs them all, and `npm test -- combat` only the ones for the Combat tab. The first run
also downloads Delta Green's system into `tests/.cache/`.

- Each file in `tests/` that ends in `.spec.mjs` covers one part of the module. `tests/helpers.mjs` holds what they share.
- The tests use our real code and Delta Green's, but an **imitation of Foundry** (`tests/fake-foundry/`). They can
  miss a problem that only happens in the real one, so still try a change in Foundry before merging it.
- To check a new version of Delta Green, change the number at the top of `tests/server.mjs` and run the tests.

## Professions

The **Professions** compendium, in the **Form 104** folder, holds six professions made for this module. They are not from any Delta Green book.
Drag one onto an Agent's sheet to start Delta Green's character creation. An Agent can have only one profession.

Each has about ten skills and a choice of two more. Points are counted above a skill's normal starting value:
360 points with 4 Bonds, 400 with 3 and 440 with 2, so fewer Bonds means better skills.

To add your own, create a Profession in the world's Items tab, because updates replace the compendium.
To change the compendium itself, close Foundry, edit `packs-source/professions/`, then run this with
[Node.js](https://nodejs.org) installed:

```powershell
npm install
npm run build:packs
```

Foundry can change the files in `packs/` just by opening them, which may stop `git pull` from working.
Close Foundry and run `git restore packs` and then `git clean -fd packs` to put the originals back.

## Random Agents

A blank Agent has a **Random Agent** button beside its name. It suggests statistics, a profession, skills, Bonds and a
name, and nothing is saved until you press **Use This Agent**. The button is gone once the Agent has a profession, a
Bond, or any changed statistic or skill, so it can't replace an existing character.

The profession comes from the Professions compendium.

## Switching back to the original sheet

The rearranged sheet is the default for Agents. To use Delta Green's own for one Agent,
open the three-dot menu in the sheet's title bar, choose the sheet configuration and
pick the Delta Green sheet. It looks exactly as it does without this module. To come back,
pick **Form 104 Agent Sheet** in the same place.

## Scope

- Agent sheet, professions and random Agents only. NPC, vehicle and item sheets and dialogs keep their usual look.
- Rolls, rules and saved character data are still Delta Green's. The module only shows them differently,
  with three exceptions that Delta Green's system does not include: projecting Sanity loss onto a Bond, First Aid and
  random Agents.
- The sheet builds on Delta Green's own sheet code (tested against version 2.0.1), so check it
  after each Delta Green update. If the original sheet appears instead, start with `scripts/delta-green.js`.
- No build step, except for the compendium. See Professions.
