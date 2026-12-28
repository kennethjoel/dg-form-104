# DG Form 104

A Foundry VTT module for the Delta Green system. It gives the
Agent sheet a dark theme that matches [Carolingian UI](https://github.com/crlngn/crlngn-ui).
Carolingian UI is optional. When it is active, the sheet uses its accent color and font.

| File | Purpose |
| --- | --- |
| `module.json` | The manifest. Tells Foundry the module's id, compatibility and which files to load. |
| `styles/agent-sheet.css` | The theme. The colors are at the top. |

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
3. After the reload, open an Agent. The sheet should be dark.

## Making changes

- After editing `styles/agent-sheet.css`, press F5 in the world.
- After editing `module.json`, return to setup and relaunch the world. Restart Foundry if the change does not show.

## Version 1 scope

- Agent sheet only. NPC, vehicle and item sheets and dialogs keep their usual look.
- Dark mode only.
- CSS only: no scripts, no build step, and no changes to layout, rules or saved data.
