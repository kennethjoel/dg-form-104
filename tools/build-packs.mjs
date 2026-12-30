// Turns the readable files in packs-source/ into the database that Foundry opens as a compendium.
// Run "npm install" once, then "npm run build:packs" after changing a file in packs-source/.
// Foundry must be closed, or at least be in no world that uses this module.

import { rm } from "node:fs/promises";
import { compilePack } from "@foundryvtt/foundryvtt-cli";

// Start from nothing, so that no leftovers of an earlier build stay behind.
await rm("packs/professions", { recursive: true, force: true });
await compilePack("packs-source/professions", "packs/professions", { log: true });
