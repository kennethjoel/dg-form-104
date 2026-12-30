// The rearranged Agent sheet.
//
// It builds on Delta Green's own sheet. Rolling, resting, improving skills and saving are
// still Delta Green's code. This file changes which HTML is shown and adds the search boxes.
// The small windows are in scripts/windows.js and the tooltips in scripts/tooltips.js.

import { MODULE_ID, readItems, readPsychology, TEMPLATES } from "./agent-data.js";
import { appendMeleeDamageBonus, createDGRollFromDataset, DG_TEMPLATES, DGAgentSheet } from "./delta-green.js";
import { isBlankAgent } from "./random-agent.js";
import { prepareTooltips } from "./tooltips.js";
import {
  Form104AttributeEditor,
  Form104BondEditor,
  Form104FirstAidWindow,
  Form104ItemEditor,
  Form104LandscapesWindow,
  Form104ProjectWindow,
  Form104PsychologyWindow,
  Form104RandomAgentWindow,
  Form104RestWindow,
  Form104SkillEditor,
  Form104StatisticEditor,
} from "./windows.js";

const HIDE_ZERO_SKILLS = "hideZeroSkills"; // The name of a setting, registered at the end of this file.
// The tabs from left to right, by Delta Green's names. "motivations" is Bonds and "gear" is Equipment.
const TAB_ORDER = ["skills", "motivations", "combat", "gear", "personal", "effects"];

// "extends" means: everything DGAgentSheet does, except what is changed below.
class Form104AgentSheet extends DGAgentSheet {
  // Foundry merges these with Delta Green's options.
  static DEFAULT_OPTIONS = {
    // Added to Delta Green's own classes. "form104" turns on the theme in styles/agent-sheet.css.
    classes: ["form104", "form104-sheet"],
    // The width is locked to this. See --form104-width in styles/layout.css.
    position: { width: 920, height: 410 },
    actions: {
      // Each of these opens a small window. Foundry calls actions with "this" set to the sheet.
      form104EditAttributes() { this.openWindow(Form104AttributeEditor); },
      form104EditStatistics() { this.openWindow(Form104StatisticEditor); },
      form104EditSkills() { this.openWindow(Form104SkillEditor); },
      form104EditBonds() { this.openWindow(Form104BondEditor); },
      form104EditItems: Form104AgentSheet.openItemEditor,
      form104EditPsychology() { this.openWindow(Form104PsychologyWindow); },
      form104OpenProject() { this.openWindow(Form104ProjectWindow); },
      form104OpenFirstAid() { this.openWindow(Form104FirstAidWindow); },
      form104OpenLandscapes() { this.openWindow(Form104LandscapesWindow); },
      form104OpenRest() { this.openWindow(Form104RestWindow); },
      form104OpenRandomAgent() { this.openWindow(Form104RandomAgentWindow); },
      // These change something on the sheet itself.
      form104EditNotes: Form104AgentSheet.toggleNotes,
      form104EditBackground: Form104AgentSheet.toggleBackground,
      form104ToggleFailed: Form104AgentSheet.toggleFailed,
      form104ToggleZeroSkills: Form104AgentSheet.toggleZeroSkills,
    },
  };

  // The sheet is drawn in three parts. The names must stay the same as Delta
  // Green's, because its code looks them up. Here "leftBar" is the row with the
  // portrait and name, and "rightBar" is everything below it.
  static PARTS = {
    tabs: DGAgentSheet.PARTS.tabs,
    leftBar: {
      template: `${TEMPLATES}/header.hbs`,
      // Templates used inside this one. Foundry needs them listed to load them.
      templates: [`${DG_TEMPLATES}/partials/profession-subname.html`],
    },
    rightBar: {
      template: `${TEMPLATES}/body.hbs`,
      templates: [
        `${TEMPLATES}/main-area.hbs`,
        `${TEMPLATES}/skills-tab.hbs`,
        `${TEMPLATES}/skill-row.hbs`,
        `${TEMPLATES}/bonds-tab.hbs`,
        `${TEMPLATES}/combat-tab.hbs`,
        `${TEMPLATES}/gear-tab.hbs`,
        `${TEMPLATES}/personal-tab.hbs`,
        `${DG_TEMPLATES}/parts/effects-tab.html`,
      ],
      // Keeps the scroll position when the sheet redraws after a change.
      scrollable: [
        ".tab.skills .form104-skill-list",
        ".form104-bond-list",
        ".form104-weapon-list",
        ".form104-armor-list",
        ".form104-gear-list",
        ".form104-tome-list",
        ".form104-ritual-list",
        ".form104-notes .editor-content",
        ".form104-motivation-list",
        ".form104-disorder-list",
      ],
    },
  };

  // What was typed in the search box of each tab. Kept here because the boxes themselves
  // are replaced each time the sheet redraws.
  searchText = { skills: "", motivations: "", gear: "" };

  // Whether the pencils beside Background and Notes are switched on. Off when the sheet opens.
  isEditingBackground = false;
  isEditingNotes = false;

  // The small windows that were opened from this sheet, by name. See openWindow.
  smallWindows = {};

  // Collects the values that the templates can use.
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.canEdit = this.isEditable;
    // The Random Agent button disappears as soon as anything is filled in.
    context.canRandomize = this.isEditable && isBlankAgent(this.actor);
    // Follow the system setting that hides Sanity from players.
    context.hideBreakingPoint = context.keepSanityPrivate && !game.user.isGM;
    // Makes the dice glow. True while at least one skill has a red dot.
    context.hasFailedSkill = this.actor.system.sortedSkills.some((skill) => skill.failure);
    context.isEditingBackground = this.isEditingBackground;
    context.isEditingNotes = this.isEditingNotes;
    Object.assign(context, readPsychology(this.actor)); // Adds "motivations" and "disorders".
    // Delta Green's sheet has already sorted "actor.weapons".
    context.weapons = this.actor.weapons.map((item) => this.prepareWeapon(item));
    context.unnatural = [readItems(this.actor, "tome"), readItems(this.actor, "ritual")];
    context.hasUnnatural = context.unnatural.some((group) => group.items.length > 0);
    // Last, because the tooltips use some of the values above.
    this.tooltips = await prepareTooltips(this, context);
    context.tooltips = this.tooltips;
    return context;
  }

  // The values for one row of the weapon list. The same roll that a click makes is set up
  // here, without rolling it, so the chance shown always matches the one in chat.
  prepareWeapon(item) {
    const { skill, damage, lethality, armorPiercing } = item.system;
    const roll = createDGRollFromDataset({ rolltype: "weapon", key: skill }, { actor: this.actor, item });
    const hasDamage = !["", "0"].includes(String(damage ?? "").trim());
    return {
      item,
      skillName: this.getWeaponSkillName(skill),
      baseChance: roll.target, // Before any modifiers.
      chance: roll.effectiveTarget,
      // Melee weapons include the bonus or penalty from Strength.
      damage: hasDamage ? appendMeleeDamageBonus(damage, this.actor, skill).toUpperCase() : "",
      lethality: lethality > 0 ? lethality : null,
      armorPiercing: armorPiercing > 0 ? armorPiercing : null,
    };
  }

  // A weapon can use a skill, DEX, or a chance of its own ("custom").
  getWeaponSkillName(skill) {
    if (skill === "custom") return "Custom chance";
    const key = skill === "dex" ? "DG.Attributes.dex" : `DG.Skills.${skill}`;
    const name = game.i18n.localize(key);
    return name === key ? "Skill" : name; // No translation, such as when no skill is chosen.
  }

  // Puts the tabs in our order. Names one differently from the original sheet, because only
  // Bonds are left in it.
  _prepareTabs(group) {
    const tabs = super._prepareTabs(group);
    if (tabs.motivations) tabs.motivations.label = "Bonds";
    // Foundry also asks for groups without these tabs, and players with limited access only
    // get one. A tab that is not in the list goes first instead of disappearing.
    return Object.fromEntries(
      Object.entries(tabs).sort(([a], [b]) => TAB_ORDER.indexOf(a) - TAB_ORDER.indexOf(b)),
    );
  }

  // Runs each time the sheet is drawn.
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.fitHeight();
    this.setUpNotes();

    // Delta Green can remove tooltips, depending on a system setting. These
    // explain symbols without a label, so they are added afterwards.
    this.addTooltip(".form104-failed-header", this.tooltips.failedSkills);
    this.addTooltip(".form104-improve", this.tooltips.improvement);
    this.addTooltip(
      ".form104-hide-zero",
      "<strong>Hide skills at 0</strong><br>Click to hide or show them. Searching still finds " +
        "them, and a skill with a red dot always stays in the list.",
    );

    this.addTooltip(
      ".form104-open-random",
      "<strong>Random Agent</strong><br>Suggests an Agent and asks before it saves. This button " +
        "disappears once anything is filled in.",
    );
    this.addTooltip(".form104-damaged-header", this.tooltips.damagedBonds);
    this.addTooltip(".form104-project", this.tooltips.project);
    // A weapon's name is only in its tooltip, because the list shows a picture instead.
    for (const { id } of this.actor.itemTypes.weapon) {
      this.addTooltip(`.form104-weapon-row[data-item-id="${id}"]`, this.tooltips[id]);
    }

    for (const input of this.element.querySelectorAll(".form104-search input")) this.setUpSearch(input);
    for (const input of this.element.querySelectorAll(".form104-bond-score")) {
      input.addEventListener("change", (event) => this.saveBondScore(event));
    }
    for (const input of this.element.querySelectorAll(".form104-ammo")) {
      input.addEventListener("change", (event) => this.saveAmmo(event));
    }
    if (this.isEditable) {
      for (const value of this.element.querySelectorAll("[data-attribute]")) this.setUpStepping(value);
    }
  }

  // ---- Background and Notes ----

  // Unlocks the boxes, or locks them again.
  static toggleBackground(event, target) {
    this.isEditingBackground = !this.isEditingBackground;
    const section = target.closest("section");
    // Leaving the box that is being typed in is what saves it.
    if (section.contains(document.activeElement)) document.activeElement.blur();
    section.classList.toggle("form104-editing", this.isEditingBackground);
    for (const input of section.querySelectorAll("input")) input.readOnly = !this.isEditingBackground;
  }

  // The notes are Foundry's own text editor element. It shows the text until it is opened.
  get notesEditor() {
    return this.element?.querySelector(".form104-notes prose-mirror");
  }

  static toggleNotes(event, target) {
    this.isEditingNotes = !this.isEditingNotes;
    this.isTypingNotes = this.isEditingNotes;
    target.closest("section").classList.toggle("form104-editing", this.isEditingNotes);
    if (this.isEditingNotes) this.notesEditor.open = true;
    else this.notesEditor.save(); // Also closes it. The sheet then saves it like any other field.
  }

  // Runs after every redraw, which always brings a new, closed editor.
  setUpNotes() {
    const editor = this.notesEditor;
    if (!editor) return;
    // Foundry sends these events once the editor has opened or closed.
    editor.addEventListener("open", () => {
      if (this.isTypingNotes) editor.focus();
    });
    editor.addEventListener("close", () => {
      // "setTimeout" waits until the editor has finished closing.
      setTimeout(() => {
        if (!editor.isConnected) return; // A redraw has already replaced it.
        // The editor's own save button closes it, but only the pencil should.
        if (this.isEditingNotes) editor.open = true;
        else if (this.missedRedraw) this.render();
      });
    });
    if (this.isEditingNotes && this.isEditable) editor.open = true;
  }

  // A redraw replaces the editor, which would interrupt someone who is typing and lose text
  // that is not saved yet. So redraws wait until the next click elsewhere on the sheet.
  _canRender(options) {
    this.missedRedraw = Boolean(this.rendered && this.isTypingNotes && this.notesEditor?.open);
    return this.missedRedraw ? false : super._canRender(options);
  }

  // Runs once, when the sheet opens. "capture" makes these run before the clicked element
  // does its own work.
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    // A sheet that is closed and opened again gets a new window, which needs the limit again.
    if (this.minHeight) this.setMinHeight(this.minHeight);
    const listen = (type, listener) => this.element.addEventListener(type, listener, { capture: true });
    listen("focusin", (event) => {
      if (this.isEditingNotes && event.target.closest(".form104-notes")) this.isTypingNotes = true;
    });
    // Pressing the button on a pencil would leave the box that is being typed in. That saves it
    // and redraws the sheet, and the pencil could be replaced before the click is complete.
    listen("mousedown", (event) => {
      const pencils = "[data-action=form104EditBackground], [data-action=form104EditNotes]";
      if (event.target.closest(pencils)) event.preventDefault();
    });
    listen("click", (event) => {
      const isNotes = event.target.closest(".form104-notes, [data-action=form104EditNotes]");
      if (this.isTypingNotes && !isNotes) this.pauseTyping();
    });
  }

  // Saves the notes so far and catches up on redraws. The editor stays open.
  async pauseTyping() {
    this.isTypingNotes = false;
    const editor = this.notesEditor;
    if (editor?.open && editor.isDirty()) {
      await this.actor.update({ "system.physical.description": editor.value });
    }
    if (this.missedRedraw && this.rendered) this.render();
  }

  // Closing the sheet saves the notes and switches both pencils off.
  async _preClose(options) {
    await super._preClose(options);
    this.isEditingBackground = this.isEditingNotes = this.isTypingNotes = false;
    if (this.notesEditor?.open) this.notesEditor.save();
  }

  setUpSearch(search) {
    const tab = search.closest(".tab");
    const { tab: tabName } = tab.dataset;
    search.disabled = false; // Players who can only view the sheet can still search.
    search.value = this.searchText[tabName];
    search.addEventListener("input", () => {
      this.searchText[tabName] = search.value;
      this.filterRows(tab, search.value);
    });
    // The sheet saves on every "change" and on Enter. Searching changes nothing.
    search.addEventListener("change", (event) => event.stopPropagation());
    search.addEventListener("keydown", (event) => {
      if (event.key === "Enter") event.preventDefault();
    });
    this.filterRows(tab, search.value);
  }

  // A Bond is an item that belongs to the Agent, so the sheet does not save it by itself.
  // Like Delta Green's own buttons, this keeps the score between 0 and the Agent's CHA.
  async saveBondScore(event) {
    event.stopPropagation(); // Nothing on the Agent itself changed.
    const input = event.currentTarget;
    const bond = this.actor.items.get(input.closest("[data-item-id]").dataset.itemId);
    const typed = Math.round(input.valueAsNumber); // Not a number when the box is empty.
    const score = Number.isNaN(typed) ? bond.system.score : Math.clamp(typed, 0, Number(input.max));
    input.value = score;
    if (score !== bond.system.score) await bond.update({ "system.score": score });
  }

  // Left-click raises HP, WP or SAN by 1 and right-click lowers it. "pointerdown" is when the
  // button goes down. A "click" also needs it to come up on the same element, and would get
  // lost while clicking fast, because the sheet redraws after each change.
  setUpStepping(value) {
    value.addEventListener("pointerdown", (event) => {
      const step = { 0: 1, 2: -1 }[event.button]; // 0 is the left button, 2 the right one.
      if (step) this.stepAttribute(value.dataset.attribute, step);
    });
  }

  // Each step waits for the one before it. Otherwise two fast clicks could both start from
  // the same old value, and one of them would be lost.
  stepAttribute(attribute, step) {
    const takeStep = () => {
      const { value, max } = this.actor.system[attribute];
      const newValue = value + step;
      if (newValue < 0 || (step > 0 && newValue > max)) return;
      return this.actor.update({ [`system.${attribute}.value`]: newValue });
    };
    // The second "takeStep" runs if the step before it failed, so one error does not block the rest.
    this.lastStep = Promise.resolve(this.lastStep).then(takeStep, takeStep);
    return this.lastStep;
  }

  // Saved like a Bond's score, because a weapon is an item too. Delta Green stores ammo as
  // text, so a note such as "2x15" also works.
  async saveAmmo(event) {
    event.stopPropagation();
    const input = event.currentTarget;
    const weapon = this.actor.items.get(input.closest("[data-item-id]").dataset.itemId);
    await weapon.update({ "system.ammo": input.value.trim() });
  }

  // Makes the window exactly as tall as the tabs with attributes need, so the list ends level
  // with the boxes beside it. Another font changes the height a little, so it is
  // measured, and measured again over the next few frames while the window settles. After
  // that it stops, so it never undoes a player's own resizing.
  fitHeight(checksLeft = 5) {
    const columns = this.element?.querySelector(".form104-columns");
    // "offsetParent" is empty while the columns are hidden because another tab is open.
    if (this.isFitted || !columns?.offsetParent) return;
    this.setMinHeight(0); // An earlier limit must not get in the way of the new height.
    const needed = parseFloat(getComputedStyle(columns).minHeight);
    const area = columns.parentElement;
    const available = area.clientHeight - parseFloat(getComputedStyle(area).paddingBottom);
    if (Math.abs(needed - available) >= 1) {
      this.setPosition({ height: this.element.offsetHeight + needed - available });
    }
    if (checksLeft > 0) requestAnimationFrame(() => this.fitHeight(checksLeft - 1));
    else {
      this.isFitted = true;
      this.setMinHeight(this.element.offsetHeight);
    }
  }

  // The fitted height is also the lowest the window can be dragged. It is measured, so CSS
  // can't know it in advance: this hands it to the "min-height" rule in styles/layout.css.
  setMinHeight(pixels) {
    this.minHeight = pixels;
    this.element.style.setProperty("--form104-min-height", `${pixels}px`);
  }

  // Delta Green calls this when the window's resize corner is double-clicked.
  resetPosition() {
    super.resetPosition();
    this.isFitted = false;
    this.fitHeight();
  }

  // Does nothing when the element is not on the sheet, such as for players who can only view it.
  addTooltip(selector, text) {
    const element = this.element.querySelector(selector);
    if (element) element.dataset.tooltip = text;
  }

  // Hides rows that do not match. The sheet is not redrawn, so typing stays fast. Without a
  // search, it also hides the skills at 0 if the player chose that.
  filterRows(tab, searchText) {
    const text = searchText.trim().toLowerCase();
    const hidesZero = game.settings.get(MODULE_ID, HIDE_ZERO_SKILLS);
    for (const row of tab.querySelectorAll(".form104-skill, li.form104-gear-row")) {
      const name = row.querySelector(".form104-skill-name, .form104-item-name").textContent;
      const isZero = row.matches(".form104-untrained:not(:has(.form104-failed))");
      row.hidden = text ? !name.toLowerCase().includes(text) : hidesZero && isZero;
    }
    tab.querySelector(".form104-hide-zero")?.classList.toggle("form104-on", hidesZero);
  }

  static toggleZeroSkills() {
    game.settings.set(MODULE_ID, HIDE_ZERO_SKILLS, !game.settings.get(MODULE_ID, HIDE_ZERO_SKILLS));
  }

  // Adds or removes a red dot. "path" is where the Agent stores the mark for that skill.
  static toggleFailed(event, target) {
    const { path } = target.dataset;
    return this.actor.update({ [path]: !foundry.utils.getProperty(this.actor, path) });
  }

  // Delta Green calls this to add an item. New tomes and rituals start hidden from players,
  // so a player could not even name the one they just added. Theirs are revealed right away.
  async _onItemCreate(type) {
    const [item] = await super._onItemCreate(type);
    if (item.system.revealed === false && !game.user.isGM) await item.update({ "system.revealed": true });
  }

  // Opens a small window, or brings it to the front if it is already open. Each window is made
  // once and then kept, so that a second click does not open a copy. "name" is what it is kept under.
  openWindow(WindowClass, name = WindowClass.name, options = {}) {
    this.smallWindows[name] ??= new WindowClass({ document: this.actor, ...options });
    this.smallWindows[name].render({ force: true });
  }

  // One class serves every kind of item. "itemType" is the kind that the clicked pencil belongs to.
  static openItemEditor(event, target) {
    const { itemType } = target.dataset;
    // Foundry fills in {id}. Two open windows cannot share one.
    this.openWindow(Form104ItemEditor, `items-${itemType}`, { itemType, id: `{id}-${itemType}` });
  }
}

// Offer the sheet to Foundry and use it by default for Agents. The original stays
// available from the sheet's three-dot menu, under the sheet configuration.
Hooks.once("init", () => {
  game.settings.register(MODULE_ID, HIDE_ZERO_SKILLS, {
    name: "Hide skills at 0",
    scope: "client", // Saved in this player's browser, for every Agent they open.
    config: false, // Hidden from the settings window. The button on the Skills tab changes it.
    type: Boolean,
    default: false,
    onChange: () => {
      for (const app of foundry.applications.instances.values()) {
        const tab = app instanceof Form104AgentSheet && app.element?.querySelector(".tab.skills");
        if (tab) app.filterRows(tab, app.searchText.skills);
      }
    },
  });

  foundry.documents.collections.Actors.registerSheet(MODULE_ID, Form104AgentSheet, {
    types: ["agent"],
    makeDefault: true,
    themes: null,
    label: "Form 104 Agent Sheet",
  });
});
