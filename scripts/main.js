// Foundry loads this file in the browser because module.json lists it under "esmodules".

// Must match both the "id" in module.json and the name of the module's folder.
const MODULE_ID = "dg-form-104";

// A hook is an event that Foundry announces. Hooks.once(name, fn) runs fn the first
// time that event happens. Hooks.on(name, fn) would run it every time.

// "init" fires early, before the world's data is loaded. Modules register settings
// and sheets here. There are no actors or logged-in user to read yet.
Hooks.once("init", () => {
  console.log(`${MODULE_ID} | init: module code is running`);
});

// "ready" fires last, when the world is loaded and safe to read.
Hooks.once("ready", () => {
  // "game" is Foundry's global object for the running world: game.user, game.actors,
  // game.system and so on. Type "game" in the F12 console to explore it.
  const message = `Hello, ${game.user.name}! Running ${game.system.title} ${game.system.version}.`;

  console.log(`${MODULE_ID} | ready: ${message}`);

  // Shows the same message as a banner on screen.
  ui.notifications.info(message);
});
