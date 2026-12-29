// Adds a light/dark button to the title bar of the Form 104 Agent sheet.
//
// This file only decides which theme is on. The colors for each theme are in
// styles/agent-sheet.css.

const MODULE_ID = "dg-form-104";
const SETTING = "agentSheetTheme";

// "init" runs once, early, as the world loads. Settings are registered here.
Hooks.once("init", () => {
  game.settings.register(MODULE_ID, SETTING, {
    name: "Agent sheet theme",
    scope: "client", // Saved in this player's browser, not in the world.
    config: false, // Hidden from the settings window. The button changes it.
    type: String,
    default: "dark",
    onChange: updateOpenSheets,
  });
});

// Foundry names render hooks after the window's class. These are our own classes,
// from scripts/agent-sheet.js, so Delta Green's original sheet is left alone. They run
// when a window opens and each time it updates.
Hooks.on("renderForm104AgentSheet", addTheme);
Hooks.on("renderForm104AttributeEditor", addTheme); // The window for typing in HP, WP and SAN.
Hooks.on("renderForm104StatisticEditor", addTheme); // The window for editing statistics.
Hooks.on("renderForm104SkillEditor", addTheme); // The skill editing window.
Hooks.on("renderForm104BondEditor", addTheme); // The Bond editing window.
Hooks.on("renderForm104ItemEditor", addTheme); // The weapon and armor editing windows.
Hooks.on("renderForm104ProjectWindow", addTheme); // The window for projecting Sanity loss.
Hooks.on("renderForm104FirstAidWindow", addTheme); // The First Aid window.
Hooks.on("renderForm104PsychologyWindow", addTheme); // The window for motivations and disorders.
Hooks.on("renderForm104LandscapesWindow", addTheme); // The Impossible Landscapes window.
Hooks.on("renderForm104RestWindow", addTheme); // The rest window.

function addTheme(sheet) {
  addToggleButton(sheet);
  applyTheme(sheet);
}

function addToggleButton(sheet) {
  // The title bar stays in place when a sheet updates, so add the button once.
  if (sheet.element.querySelector(".form104-toggle")) return;

  const button = document.createElement("button");
  button.type = "button";
  button.className = "form104-toggle";
  button.addEventListener("click", toggleTheme);

  // Double-clicking a title bar minimizes the window. Ignore that on the button.
  button.addEventListener("dblclick", (event) => event.stopPropagation());

  // window.controls is the three-dot menu button.
  sheet.window.controls.before(button);
}

function applyTheme(sheet) {
  const isDark = game.settings.get(MODULE_ID, SETTING) === "dark";

  // These are Foundry's own theme classes, so its checkboxes and buttons follow too.
  sheet.element.classList.add("themed");
  sheet.element.classList.toggle("theme-dark", isDark);
  sheet.element.classList.toggle("theme-light", !isDark);

  // Tooltips are drawn outside the sheet, so they need to be told which theme is on.
  for (const element of sheet.element.querySelectorAll("[data-tooltip-class^=form104-tooltip]")) {
    element.dataset.tooltipClass = isDark ? "form104-tooltip" : "form104-tooltip form104-light";
  }

  // The icon shows the theme that a click switches to.
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";
  const button = sheet.element.querySelector(".form104-toggle");
  button.className = `form104-toggle header-control icon fa-solid ${isDark ? "fa-sun" : "fa-moon"}`;
  button.dataset.tooltip = label;
  button.ariaLabel = label;
}

function toggleTheme() {
  const isDark = game.settings.get(MODULE_ID, SETTING) === "dark";
  game.settings.set(MODULE_ID, SETTING, isDark ? "light" : "dark");
}

// Foundry calls this after the setting changes.
function updateOpenSheets() {
  for (const app of foundry.applications.instances.values()) {
    if (app.element?.querySelector(".form104-toggle")) applyTheme(app);
  }
}
