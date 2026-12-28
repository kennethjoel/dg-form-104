# DG Form 104

A Foundry VTT module for the Delta Green system. It gives the
Agent sheet dark and light themes that match [Carolingian UI](https://github.com/crlngn/crlngn-ui).
The sun or moon icon in the sheet's title bar switches between them.
Carolingian UI is optional. When it is active, the sheet uses its accent color and font.

| File | Purpose |
| --- | --- |
| `module.json` | The manifest. Tells Foundry the module's id, compatibility and which files to load. |
| `styles/agent-sheet.css` | The look. Both sets of colors are at the top. |
| `scripts/main.js` | The title bar icon, and remembering which theme each player chose. |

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

## Version 1 scope

- Agent sheet only. NPC, vehicle and item sheets and dialogs keep their usual look.
- Dark and light modes. Each player's choice is saved in their own browser.
- One CSS file and one small script, with no build step.
- No changes to layout, rules or character data.
