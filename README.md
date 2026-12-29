# DG Form 104

A Foundry VTT module for the Delta Green system. It adds a
rearranged Agent sheet with dark and light themes that match [Carolingian UI](https://github.com/crlngn/crlngn-ui).
The sun or moon icon in the sheet's title bar switches between them.
Carolingian UI is optional. When it is active, the sheet uses its font.

| File | Purpose |
| --- | --- |
| `module.json` | The manifest. Tells Foundry the module's id, compatibility and which files to load. |
| `styles/agent-sheet.css` | The look. Both sets of colors are at the top. |
| `styles/layout.css` | Where things sit on the rearranged sheet and in its small windows. |
| `scripts/main.js` | The title bar icon, and remembering which theme each player chose. |
| `scripts/agent-sheet.js` | The rearranged sheet, its lists, such as skills, Bonds and gear, and the small windows. |
| `scripts/statistic-text.js` | The wording of the statistics' tooltips. Edit the text here. |
| `styles/tooltips.css` | The look of our formatted tooltips. |
| `templates/` | The HTML that the sheet and its windows are filled in from. |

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

## Switching back to the original sheet

The rearranged sheet is the default for Agents. To use Delta Green's own for one Agent,
open the three-dot menu in the sheet's title bar, choose the sheet configuration and
pick the Delta Green sheet. It looks exactly as it does without this module. To come back,
pick **Form 104 Agent Sheet** in the same place.

## Scope

- Agent sheet only. NPC, vehicle and item sheets and dialogs keep their usual look.
- Rolls, rules and saved character data are still Delta Green's. The module only shows them differently,
  with two exceptions that Delta Green's system does not include: projecting Sanity loss onto a Bond, and First Aid.
- The sheet builds on Delta Green's own sheet code (tested against version 2.0.1), so check it
  after each Delta Green update.
- No build step.
