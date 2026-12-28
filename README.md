# DG Form 104

A Foundry VTT module for the Delta Green system. For now it is a hello world:
it greets you with a banner and two console messages when a world loads.

| File | Purpose |
| --- | --- |
| `module.json` | The manifest. Tells Foundry the module's id, compatibility and which files to load. |
| `scripts/main.js` | The code. |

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
3. After the reload, look for the banner. Press F12 and filter the Console by `dg-form-104`.

## Making changes

- After editing `scripts/main.js`, press F5 in the world.
- After editing `module.json`, return to setup and relaunch the world. Restart Foundry if the change does not show.
