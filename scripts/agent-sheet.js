// The rearranged Agent sheet and its small windows.
//
// They build on Delta Green's own sheet. Rolling, resting, improving skills and
// saving are still Delta Green's code. This file changes which HTML is shown and adds
// the search boxes and the small windows. It applies two rules itself, because Delta Green
// does not offer them: projecting Sanity loss onto a Bond (Form104ProjectWindow) and
// First Aid (Form104FirstAidWindow).

// Delta Green does not offer its sheet class to modules, so it is imported by file
// path. If a Delta Green update moves one of these files, only this script stops working:
// Agents fall back to Delta Green's original sheet.
import DGAgentSheet from "../../../systems/deltagreen/module/sheets/agent-sheet.js";
import { applyStimulantEffect } from "../../../systems/deltagreen/module/active-effect/runtime/stimulant-effect.js";
import createAgentResourceChatMessage, {
  buildWillpowerChangeSpan,
} from "../../../systems/deltagreen/module/chat/resource-chat.js";
import { createDGRollChatMessage } from "../../../systems/deltagreen/module/chat/dg-chat-card.js";
import { createDGRollFromDataset } from "../../../systems/deltagreen/module/roll/roll.js";
import appendMeleeDamageBonus from "../../../systems/deltagreen/module/roll/melee-damage.js";
import DG from "../../../systems/deltagreen/module/config/index.js";
import { collectRollTargetContributions } from "../../../systems/deltagreen/module/utils/roll-target-tooltip.js";
import { DISORDER_OPTIONS, getDisorderLabel } from "../../../systems/deltagreen/module/profession/disorders.js";
import * as randomAgent from "./random-agent.js"; // Its functions are used as "randomAgent.rollName" and so on.
import {
  ATTRIBUTE_TEXT,
  BONDS_TAB_TEXT,
  COMBAT_TAB_TEXT,
  EQUIPMENT_TAB_TEXT,
  PERSONAL_TAB_TEXT,
  SKILLS_TAB_TEXT,
  STATISTIC_TEXT,
} from "./tooltip-text.js";

const MODULE_ID = "dg-form-104";
const TEMPLATES = `modules/${MODULE_ID}/templates`;
const DG_TEMPLATES = "systems/deltagreen/templates/actor"; // Two of Delta Green's own are still used.
const HIDE_ZERO_SKILLS = "hideZeroSkills"; // The name of a setting, registered at the end of this file.
// The tabs from left to right, by Delta Green's names. "motivations" is Bonds and "gear" is Equipment.
const TAB_ORDER = ["skills", "motivations", "combat", "gear", "personal", "effects"];
const { DocumentSheetV2, HandlebarsApplicationMixin } = foundry.applications.api;
const { renderTemplate } = foundry.applications.handlebars; // Fills in a template and returns its HTML.

// The kinds of items a pencil can open a window for. "list" is where Delta Green's sheet puts
// the sorted items on the Agent. "hasPack" means that Delta Green has a list to pick from.
const ITEM_KINDS = {
  weapon: { label: "Weapons", list: "weapons", hasPack: true },
  armor: { label: "Armor", list: "armor", hasPack: true },
  gear: { label: "Gear", list: "gear" },
  tome: { label: "Tomes", list: "tomes" },
  ritual: { label: "Rituals", list: "rituals" },
};

// One kind of item on an Agent, ready for a template. Until the Handler reveals a tome or
// ritual, players see "???" instead of its name and study time, as in Delta Green.
function readItems(actor, type) {
  const { label, list, hasPack } = ITEM_KINDS[type];
  const items = actor[list].map((item) => {
    const isSecret = item.system.revealed === false; // Other kinds do not have "revealed".
    const isMasked = isSecret && !game.user.isGM;
    return {
      id: item.id,
      img: item.img,
      name: isMasked ? "???" : item.name,
      studyTime: isMasked ? "???" : item.system.studyTime, // Only tomes and rituals have one.
      isSecret: isSecret && game.user.isGM,
    };
  });
  const isAlphabetical = actor.system.settings.sorting[`${type}SortAlphabetical`];
  return { type, label, hasPack, items, isAlphabetical };
}

// Used by the small windows: hands a click over to the same action on the Agent's sheet.
function runSheetAction(event, target) {
  const { sheet } = this.document;
  return sheet.options.actions[target.dataset.action].call(sheet, event, target);
}

// Splits an Agent's motivations and disorders into two lists. Delta Green stores both in the
// same item: a disorder is written on the motivation that it replaced, which is then crossed
// out. A disorder that replaced nothing carries our own mark ("flag"), so that it does not
// show up as a motivation too.
function readPsychology(actor) {
  const items = actor.itemTypes.motivation.map((item) => {
    const { crossedOut, disorder, acuteEpisode } = item.system;
    return {
      id: item.id,
      name: item.name,
      isLost: crossedOut,
      disorder: crossedOut ? getDisorderLabel(disorder) : "",
      isAcute: acuteEpisode,
      replacedNothing: Boolean(item.flags?.[MODULE_ID]?.replacedNothing),
    };
  });
  return {
    motivations: items.filter((item) => !(item.disorder && item.replacedNothing)),
    disorders: items
      .filter((item) => item.disorder)
      .map((item) => ({
        id: item.id,
        name: item.disorder,
        replaced: item.replacedNothing ? "" : item.name,
        isAcute: item.isAcute,
      })),
  };
}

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
    context.canRandomize = this.isEditable && randomAgent.isBlankAgent(this.actor);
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
    this.tooltips = await this.prepareTooltips(context);
    context.tooltips = this.tooltips;
    return context;
  }

  // The HTML of each formatted tooltip, by name, such as "str" or "health". Delta Green's own
  // tooltips are left as they are, because its original sheet still uses them.
  async prepareTooltips(context) {
    const { hideBreakingPoint: hideSanity, physicalUi } = context;
    const { statistics, health, wp, sanity } = this.actor.system;
    const step = { text: "Click number +1", effect: "Right-click \u22121" }; // See setUpStepping.
    const tooltips = {};
    const add = async (key, text, values) => {
      const data = { ...text, ...values };
      // Someone who can only look at the Agent does not need to know what a click changes.
      if (!this.isEditable) data.note = data.click = null;
      tooltips[key] = await renderTemplate(`${TEMPLATES}/tooltip.hbs`, data);
    };

    for (const [key, statistic] of Object.entries(statistics)) {
      const label = game.i18n.localize(`DG.Attributes.${key}`);
      await add(key, STATISTIC_TEXT[key], {
        value: statistic.effectiveValue,
        feature: statistic.distinguishing_feature?.trim(),
        cannotRoll: statistic.x5 <= 0,
        roll: this.describeRoll(`Click to roll ${label} \u00d75`, { rolltype: "stat", key }, statistic.x5),
      });
    }

    const { protection } = health;
    await add("health", ATTRIBUTE_TEXT.health, {
      value: `${health.value} / ${health.max}`,
      rows: protection ? [{ name: "Damage stopped by armor", value: protection }] : [],
      click: step,
    });
    await add("wp", ATTRIBUTE_TEXT.wp, { value: `${wp.value} / ${wp.max}`, click: step });

    // A Delta Green setting can hide Sanity from players, so no number may give it away.
    const sanityRoll = "Click SAN to roll";
    await add("sanity", ATTRIBUTE_TEXT.sanity, {
      value: hideSanity ? "???" : `${sanity.value} / ${sanity.max}`,
      roll: hideSanity
        ? { text: sanityRoll, chance: "???" }
        : this.describeRoll(sanityRoll, { rolltype: "sanity" }, sanity.value),
      click: hideSanity ? null : step,
    });
    await add("breakingPoint", ATTRIBUTE_TEXT.breakingPoint, {
      value: hideSanity ? "???" : sanity.currentBreakingPoint,
      ...(hideSanity && { note: "" }), // The arrows are hidden too.
    });

    for (const key of ["violence", "helplessness"]) {
      const { incident1, incident2, incident3, isAdapted } = sanity.adaptations[key];
      const checked = [incident1, incident2, incident3].filter(Boolean).length;
      await add(key, SKILLS_TAB_TEXT[key], { value: isAdapted ? "Adapted" : `${checked} / 3` });
    }
    await add("luck", SKILLS_TAB_TEXT.luck, { roll: { text: "Click to roll", chance: "50%" } });

    // Delta Green's sheet has already worked out "physicalUi".
    const { isExhausted, displayPenalty, suppressExhaustionChecked, suppressExhaustionInputDisabled } = physicalUi;
    await add("rest", SKILLS_TAB_TEXT.rest, { click: { text: "Click to choose" } });
    await add("exhausted", SKILLS_TAB_TEXT.exhausted, {
      value: isExhausted ? `\u2212${Math.abs(displayPenalty)}%` : "No",
      click: { text: "Click to exhaust", effect: "\u22121D6 WP" },
      ...(!isExhausted && { note: "" }),
    });
    let suppressedNote = "";
    if (!isExhausted) suppressedNote = "Only available while your Agent is exhausted.";
    else if (suppressExhaustionInputDisabled) suppressedNote = "Stimulants are keeping it on right now.";
    await add("suppressed", SKILLS_TAB_TEXT.suppressed, {
      value: suppressExhaustionChecked ? "Yes" : "No",
      note: suppressedNote,
      click: suppressExhaustionInputDisabled ? null : { text: "Click to switch on or off" },
    });

    const markedSkills = this.actor.system.sortedSkills.filter((skill) => skill.failure).length;
    await add("failedSkills", SKILLS_TAB_TEXT.failedSkills, { value: markedSkills });
    // A Delta Green setting decides how much a skill improves, such as "d4".
    const formula = game.settings.get("deltagreen", "skillImprovementFormula");
    const improvement = game.i18n.localize(DG.skillImprovementFormulas[formula] ?? "");
    await add("improvement", SKILLS_TAB_TEXT.improvement, {
      rows: [
        { name: "Marked skills", value: markedSkills },
        { name: "Each one improves by", value: improvement },
      ],
      click: { text: "Click to review and improve" },
    });

    const damagedBonds = context.bonds.filter(({ item }) => item.system.hasBeenDamagedSinceLastHomeScene);
    await add("damagedBonds", BONDS_TAB_TEXT.damagedBonds, { value: damagedBonds.length });
    await add("bondValue", BONDS_TAB_TEXT.bondValue, {
      rows: [{ name: "Maximum now", value: context.maxBondScore }],
      click: { text: "Click a number to type" },
    });
    await add("project", BONDS_TAB_TEXT.project, {
      rows: [{ name: "WP now", value: wp.value }],
      click: { text: "Click to choose a Bond" },
    });

    const keptMotivations = context.motivations.filter((motivation) => !motivation.isLost);
    await add("motivations", PERSONAL_TAB_TEXT.motivations, { value: keptMotivations.length });
    await add("disorders", PERSONAL_TAB_TEXT.disorders, { value: context.disorders.length });
    await add("acute", PERSONAL_TAB_TEXT.acute);
    await add("landscapes", PERSONAL_TAB_TEXT.landscapes, { click: { text: "Click to open" } });

    await add("equipped", EQUIPMENT_TAB_TEXT.equipped);
    await add("studyTime", EQUIPMENT_TAB_TEXT.studyTime);
    await add("hiddenItem", EQUIPMENT_TAB_TEXT.hiddenItem);
    const ritualRoll = "Click to roll";
    await add("ritual", EQUIPMENT_TAB_TEXT.ritual, {
      roll: hideSanity
        ? { text: ritualRoll, chance: "???" }
        : this.describeRoll(ritualRoll, { rolltype: "skill", key: "ritual" }, sanity.ritual),
    });

    for (const key of ["weaponSkill", "damage", "lethality", "armorPiercing", "ammo"]) {
      await add(key, COMBAT_TAB_TEXT[key]);
    }
    await add("rating", COMBAT_TAB_TEXT.rating, { rows: [{ name: "Equipped now", value: protection || 0 }] });
    await add("wounds", COMBAT_TAB_TEXT.wounds);
    const wasTreated = this.actor.system.physical.firstAidAttempted;
    await add("firstAid", COMBAT_TAB_TEXT.firstAid, {
      click: wasTreated ? null : { text: "Click to choose who helps" },
      ...(!wasTreated && { note: "" }),
    });
    for (const weapon of context.weapons) await add(weapon.item.id, this.describeWeapon(weapon));
    return tooltips;
  }

  // What a weapon's tooltip shows. "weapon" comes from prepareWeapon.
  describeWeapon({ item, skillName, baseChance, chance, damage, lethality, armorPiercing }) {
    const { range, killRadius, skillModifier } = item.system;
    const signed = (number) => `${number > 0 ? "+" : "\u2212"}${Math.abs(number)}%`;
    const rows = [{ name: skillName, value: `${baseChance ?? 0}%` }];
    if (skillModifier) rows.push({ name: "Weapon's modifier", value: signed(skillModifier) });
    for (const { name, modifier } of collectRollTargetContributions(this.actor, "system.rollTarget.allSkills")) {
      rows.push({ name, value: signed(modifier) });
    }
    if (range) rows.push({ name: "Range", value: range });
    if (armorPiercing) rows.push({ name: "Armor Piercing", value: armorPiercing });
    if (lethality && killRadius && killRadius !== "N/A") rows.push({ name: "Kill radius", value: killRadius });

    const moreRolls = [];
    if (damage) moreRolls.push({ text: "Click dice for damage", chance: damage });
    if (lethality) moreRolls.push({ text: "Click % for lethality", chance: `${lethality}%` });
    return { name: item.name, rows, roll: { text: "Click picture to attack", chance: `${chance ?? 0}%` }, moreRolls };
  }

  // The green bar of a tooltip, and the active effects that change the roll. The roll is set up
  // like a click would, without rolling, so the chance matches the one in chat.
  describeRoll(text, dataset, baseChance) {
    const field = { stat: "statistics", sanity: "sanity", skill: "allSkills" }[dataset.rolltype];
    const effects = collectRollTargetContributions(this.actor, `system.rollTarget.${field}`);
    const roll = createDGRollFromDataset(dataset, { actor: this.actor });
    const rows = effects.map(({ name, modifier }) => ({
      name,
      value: `${modifier > 0 ? "+" : "\u2212"}${Math.abs(modifier)}%`,
    }));
    if (rows.length > 0) rows.unshift({ name: "Without effects", value: `${baseChance}%` });
    return { text, chance: `${roll.effectiveTarget}%`, rows };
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

// What all the small windows share. Each one below "extends" this, so it only has to say what
// is different: its name ("TITLE"), its template and what it does. Foundry adds the options of
// both classes together. DocumentSheetV2 redraws the window when the Agent changes.
class Form104Window extends HandlebarsApplicationMixin(DocumentSheetV2) {
  static DEFAULT_OPTIONS = {
    // "form104" is our theme. The first two bring in Delta Green's own Agent sheet styles.
    classes: ["deltagreen", "agent-sheet", "form104", "form104-editor"],
    position: { width: 460, height: "auto" },
    sheetConfig: false,
  };

  get title() {
    return `${this.constructor.TITLE}: ${this.document.name}`;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.actor = this.document;
    return context;
  }

  // What is filled in right now in the fields with these names. A redraw would empty them,
  // so a window with fields that are not saved yet puts these values back.
  readFields(...names) {
    return Object.fromEntries(names.map((name) => [name, this.element?.querySelector(`[name=${name}]`)?.value]));
  }
}

// The window behind the pencil beside Attributes, for typing in HP, WP and SAN.
class Form104AttributeEditor extends Form104Window {
  static TITLE = "Attributes";

  static DEFAULT_OPTIONS = {
    position: { width: 320 },
    // Saves each value as soon as it is changed.
    form: { handler: Form104AttributeEditor.save, submitOnChange: true, closeOnSubmit: false },
  };

  static PARTS = {
    editor: { template: `${TEMPLATES}/value-editor.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.rows = this.getRows();
    context.note = this.note;
    return context;
  }

  get note() {
    return "On the sheet, left-click a value to raise it by 1 and right-click to lower it by 1.";
  }

  // One row for each value. "name" is also where the Agent stores it.
  getRows() {
    const { health, wp, sanity } = this.document.system;
    const rows = [
      { name: "system.health.value", label: "DG.Attributes.HP", value: health.value, max: health.max },
      { name: "system.wp.value", label: "DG.Attributes.WP", value: wp.value, max: wp.max },
    ];
    // Follow the system setting that hides Sanity from players.
    if (game.user.isGM || !game.settings.get("deltagreen", "keepSanityPrivate")) {
      rows.push({ name: "system.sanity.value", label: "DG.Attributes.SAN", value: sanity.value, max: sanity.max });
    }
    return rows;
  }

  // Keeps each value between 0 and its maximum, if it has one. An empty box changes nothing.
  static async save(event, form, formData) {
    const changes = {};
    for (const { name, value, max } of this.getRows()) {
      const typed = formData.object[name] ?? "";
      if (typed === "") continue;
      const newValue = Math.clamp(Math.round(Number(typed)), 0, max ?? Infinity);
      if (newValue !== value) changes[name] = newValue;
    }
    if (!foundry.utils.isEmpty(changes)) await this.document.update(changes);
    await this.render(); // Shows the saved value if the typed one was out of range.
  }
}

// The window behind the pencil beside Statistics. It works like the one for attributes,
// with other rows. Statistics have no maximum here, because inhuman ones can be very high.
class Form104StatisticEditor extends Form104AttributeEditor {
  static TITLE = "Statistics";

  get note() {
    return "These are the values before active effects. Changing CHA also shifts every Bond.";
  }

  getRows() {
    return Object.entries(this.document.system.statistics).map(([key, { value }]) => ({
      name: `system.statistics.${key}.value`,
      label: `DG.Attributes.${key}`,
      value,
    }));
  }
}

// The window behind the pencil beside Training.
class Form104SkillEditor extends Form104Window {
  static TITLE = "Training & Custom Skills";

  static DEFAULT_OPTIONS = {
    actions: {
      typedSkillAction: runSheetAction,
      specialTrainingAction: runSheetAction,
      openStatsEdit: runSheetAction,
    },
  };

  static PARTS = {
    editor: { template: `${TEMPLATES}/skill-editor.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;

    // Delta Green's sheet already knows how to name and sort these.
    actor.sheet._sortSkills();
    context.customSkills = actor.system.sortedSkills.filter((skill) => skill.skillKind === "typed");
    context.trainings = actor.sheet._prepareSpecialTrainingBlocks();
    return context;
  }
}

// The window behind the pencil icon on the Bonds tab.
class Form104BondEditor extends Form104Window {
  static TITLE = "Bonds";

  static DEFAULT_OPTIONS = {
    actions: {
      itemAction: runSheetAction,
      clearBondDamage: runSheetAction,
    },
  };

  static PARTS = {
    editor: { template: `${TEMPLATES}/bond-editor.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.bonds = this.document.itemTypes.bond;
    context.hasDamagedBond = context.bonds.some((bond) => bond.system.hasBeenDamagedSinceLastHomeScene);
    return context;
  }
}

// The windows behind the pencils on the Combat and Equipment tabs. "itemType" is one of
// ITEM_KINDS, or "unnatural" for tomes and rituals together.
class Form104ItemEditor extends Form104Window {
  static DEFAULT_OPTIONS = {
    actions: {
      itemAction: runSheetAction,
      browsePack: runSheetAction,
      toggleItemSortMode: runSheetAction,
    },
  };

  static PARTS = {
    editor: { template: `${TEMPLATES}/item-editor.hbs` },
  };

  get title() {
    const { itemType } = this.options;
    const label = itemType === "unnatural" ? "Tomes and Rituals" : ITEM_KINDS[itemType].label;
    return `${label}: ${this.document.name}`;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const { itemType } = this.options;
    const actor = this.document;

    // Delta Green's sheet sorts the items and puts them on the Agent.
    actor.sheet._prepareCharacterItems();
    const types = itemType === "unnatural" ? ["tome", "ritual"] : [itemType];
    context.groups = types.map((type) => readItems(actor, type));
    context.hasHeadings = types.length > 1;
    context.isGear = itemType === "gear"; // Offers to add the first tome or ritual.
    return context;
  }
}

// The window behind the dice on the Bonds tab: projects Sanity loss onto a Bond.
class Form104ProjectWindow extends Form104Window {
  static TITLE = "Project Sanity Loss";

  static DEFAULT_OPTIONS = {
    position: { width: 400 },
    // Foundry calls the handler when the button is pressed, after the browser has checked
    // that the fields are filled in. Without it, Foundry would save the fields to the Agent.
    form: { handler: Form104ProjectWindow.project, submitOnChange: false, closeOnSubmit: false },
  };

  static PARTS = {
    project: { template: `${TEMPLATES}/project-window.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;
    context.bonds = actor.itemTypes.bond.filter((bond) => bond.system.score > 0);
    context.willpower = Number(actor.system.wp.value) || 0;

    // The window redraws when the Agent changes. Keep what was already filled in.
    return Object.assign(context, this.readFields("bondId", "sanityLost"));
  }

  // The rule, from the Agent's Handbook: spend 1D4 WP. If at least 1 WP is left, reduce the
  // Sanity loss by the roll, but not below 0, and reduce the Bond by the full roll.
  static async project(event, form, formData) {
    const actor = this.document;
    const bond = actor.items.get(formData.object.bondId);
    const sanityLost = Math.floor(Number(formData.object.sanityLost));
    const willpower = Number(actor.system.wp.value) || 0;
    if (!bond || !(sanityLost > 0) || willpower <= 0) return;
    await this.close(); // First, so that a double click cannot project twice.

    const roll = await new Roll("1d4").evaluate();
    const willpowerLeft = Math.max(0, willpower - roll.total);
    const isProjected = willpowerLeft > 0;
    const changes = { "system.wp.value": willpowerLeft };
    let result = "Too little Willpower is left, so the Sanity loss and the Bond stay the same.";

    if (isProjected) {
      const { value: sanity, max: maxSanity } = actor.system.sanity;
      const regained = Math.min(roll.total, sanityLost);
      changes["system.sanity.value"] = Math.min(sanity + regained, maxSanity);
      result = `Sanity loss reduced by <b>${regained}</b>.<br>Bond reduced by <b>${roll.total}</b>.`;
    }

    await actor.update(changes);
    if (isProjected) {
      await bond.update({
        "system.score": Math.max(0, bond.system.score - roll.total),
        "system.hasBeenDamagedSinceLastHomeScene": true,
      });
    }

    const spent = buildWillpowerChangeSpan({
      amount: willpower - willpowerLeft,
      current: willpowerLeft,
      max: actor.system.wp.max,
    });
    // escapeHTML shows a name as plain text, even if it contains HTML.
    const name = foundry.utils.escapeHTML(bond.name);
    await createDGRollChatMessage({
      actor,
      token: actor.sheet.token,
      roll,
      rollLabel: `<b>${isProjected ? "Projected" : "Failed to project"} onto ${name}.</b><br>Spent ${spent}.<br>${result}`,
      content: "",
    });
  }
}

// The window behind the Apply First Aid button, on the sheet of the injured Agent.
class Form104FirstAidWindow extends Form104Window {
  static TITLE = "First Aid";

  static DEFAULT_OPTIONS = {
    position: { width: 400 },
    form: { handler: Form104FirstAidWindow.apply, submitOnChange: false, closeOnSubmit: false },
  };

  static PARTS = {
    firstAid: { template: `${TEMPLATES}/first-aid-window.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;
    const { health, physical } = actor.system;
    context.health = health;
    context.healers = this.getHealers();
    context.isDead = health.value <= 0;
    context.isUnhurt = health.value >= health.max;
    context.wasAttempted = physical.firstAidAttempted;

    // The window redraws when the Agent changes. Keep what was already filled in.
    return Object.assign(context, this.readFields("healerId", "otherSkill", "bonus"));
  }

  // The injured Agent, then every other Agent that belongs to a player.
  getHealers() {
    const patient = this.document;
    const others = game.actors.filter(
      (actor) => actor.type === "agent" && actor.hasPlayerOwner && actor.id !== patient.id,
    );
    return [patient, ...others];
  }

  // The rule: one First Aid roll for each injury. A success restores 1D4 HP. A critical or
  // a fumble has no extra effect here, but the chat message names it for the Handler.
  static async apply(event, form, formData) {
    const patient = this.document;
    const { health, physical } = patient.system;
    const { healerId, otherSkill, bonus } = formData.object;
    if (physical.firstAidAttempted || health.value <= 0 || health.value >= health.max) return;

    // Not found when "Someone else" was chosen.
    const healer = this.getHealers().find((actor) => actor.id === healerId);
    if (!healer && !(Number(otherSkill) > 0)) {
      ui.notifications.warn("Enter the First Aid skill of the person giving aid.");
      return;
    }
    await this.close(); // First, so that a double click cannot roll twice.

    // Someone without a sheet rolls against the typed number. A luck roll fits, because it
    // ignores the injured Agent's own skills and penalties. Only its name and target change.
    const roll = healer
      ? createDGRollFromDataset({ rolltype: "skill", key: "first_aid" }, { actor: healer })
      : createDGRollFromDataset({ rolltype: "luck", key: "luck" }, { actor: patient });
    if (!healer) roll.target = Math.floor(Number(otherSkill));
    // escapeHTML shows a name as plain text, even if it contains HTML.
    const name = foundry.utils.escapeHTML(patient.name);
    roll.localizedKey = `${game.i18n.localize("DG.Skills.first_aid")} on ${name}`;
    roll.modifier += Math.trunc(Number(bonus)) || 0;

    // A failed roll gives the healer's skill a red dot, but Foundry only lets players change
    // their own Agents. Without a path, Delta Green skips the dot instead of failing.
    const canMarkSkill = !healer || healer.isOwner;
    if (!canMarkSkill) roll.skillPath = null;

    await roll.evaluate();
    // Before the chat message, so that nobody can try again while the dice are still rolling.
    await patient.update({ "system.physical.firstAidAttempted": true });
    await roll.toChat();

    if (!roll.isSuccess) {
      if (!canMarkSkill && game.settings.get("deltagreen", "skillFailure")) {
        ui.notifications.info(`${healer.name}'s player can mark First Aid as failed on their own sheet.`);
      }
      return;
    }

    const healing = await new Roll("1d4").evaluate();
    const { value, max } = patient.system.health; // Read again, in case it changed meanwhile.
    const newValue = Math.min(max, value + healing.total);
    await patient.update({ "system.health.value": newValue });
    await createDGRollChatMessage({
      actor: patient,
      token: patient.sheet.token,
      roll: healing,
      rollLabel: `<b>${name} received First Aid.</b><br>Regained <b>${newValue - value}</b> HP, now ${newValue} of ${max}.`,
      content: "",
    });
  }
}

// The window behind the Rest button: a normal rest, or one of two kinds of stimulants.
class Form104RestWindow extends Form104Window {
  static TITLE = "Rest";

  static DEFAULT_OPTIONS = {
    actions: {
      form104Rest: Form104RestWindow.rest,
      form104Stimulants: Form104RestWindow.takeStimulants,
    },
  };

  static PARTS = {
    rest: { template: `${TEMPLATES}/rest-window.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.isExhausted = this.document.system.physical.exhausted;
    return context;
  }

  // A normal rest is entirely Delta Green's: the roll, the changes and the chat message.
  static async rest(event, target) {
    const { sheet } = this.document;
    await this.close(); // First, so that a double click cannot rest twice.
    return sheet.options.actions.restAgent.call(sheet, event, target);
  }

  // Delta Green's version opens its own window to ask which kind. That was just answered
  // here, so this repeats only what it does afterwards, using Delta Green's functions.
  static async takeStimulants(event, target) {
    const actor = this.document;
    if (!actor.system.physical.exhausted) return;
    const { formula, message } = target.dataset;
    await this.close();

    const roll = await new Roll(formula).evaluate();
    const hours = await applyStimulantEffect(actor, roll.total);
    await createAgentResourceChatMessage({
      actor,
      token: actor.sheet.token,
      roll,
      rollLabelKey: message,
      i18nData: { hours },
    });
  }
}

// The window behind the Random Agent button, which only blank Agents have.
class Form104RandomAgentWindow extends Form104Window {
  static TITLE = "Random Agent";

  static DEFAULT_OPTIONS = {
    position: { width: 520 },
    actions: {
      form104Reroll: Form104RandomAgentWindow.reroll,
      form104UseAgent: Form104RandomAgentWindow.useAgent,
    },
  };

  static PARTS = {
    random: { template: `${TEMPLATES}/random-agent-window.hbs` },
  };

  // The suggestion on show. It exists only in this window until it is saved.
  agent = null;

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.isBlank = randomAgent.isBlankAgent(this.document);
    if (!context.isBlank) return context;

    this.agent ??= await randomAgent.rollAgent();
    const { statistics, profession } = this.agent;
    const { hp, wp, san, breakingPoint } = randomAgent.getAttributes(this.agent);
    context.name = randomAgent.getName(this.agent);
    context.profession = profession.name;
    context.valueRows = [
      Object.entries(statistics).map(([key, value]) => ({ label: `DG.Attributes.${key}`, value })),
      [
        { label: "DG.Attributes.HP", value: hp },
        { label: "DG.Attributes.WP", value: wp },
        { label: "DG.Attributes.SAN", value: san },
        { label: "Breaking Point", value: breakingPoint },
      ],
    ];
    context.skills = randomAgent.listRaisedSkills(this.agent);
    context.bonds = randomAgent.listBonds(this.agent);
    context.bondScore = statistics.cha; // Every Bond starts at CHA.
    return context;
  }

  static async reroll(event, target) {
    const { part } = target.dataset;
    if (part === "all") this.agent = await randomAgent.rollAgent();
    if (part === "name") randomAgent.rollName(this.agent);
    if (part === "profession") await randomAgent.rollProfession(this.agent);
    if (part === "statistics") await randomAgent.rollStatistics(this.agent);
    if (part === "skills") randomAgent.rollSkills(this.agent);
    if (part === "bonds") randomAgent.rollBonds(this.agent);
    return this.render();
  }

  static async useAgent() {
    const { agent } = this;
    if (!agent) return; // Already used by the first click of a double click.
    // Someone may have filled in the Agent since this window was drawn. Redrawing explains it.
    if (!randomAgent.isBlankAgent(this.document)) return this.render();
    this.agent = null;
    await this.close();
    await randomAgent.saveAgent(this.document, agent);
  }
}

// The window behind the pencil beside Psychology, for motivations and disorders.
class Form104PsychologyWindow extends Form104Window {
  static TITLE = "Psychology";

  static DEFAULT_OPTIONS = {
    actions: {
      itemAction: runSheetAction,
      form104RemoveDisorder: Form104PsychologyWindow.removeDisorder,
    },
    form: { handler: Form104PsychologyWindow.addDisorder, submitOnChange: false, closeOnSubmit: false },
  };

  static PARTS = {
    psychology: { template: `${TEMPLATES}/psychology-window.hbs` },
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    Object.assign(context, readPsychology(this.document));
    context.suggestions = DISORDER_OPTIONS.map(({ labelKey }) => game.i18n.localize(labelKey));
    context.listId = `${this.id}-disorders`;

    // The window redraws when the Agent changes. Keep what was already filled in.
    return Object.assign(context, this.readFields("disorder", "replaces"));
  }

  static async addDisorder(event, form, formData) {
    const actor = this.document;
    const disorder = formData.object.disorder.trim();
    const { replaces } = formData.object;
    const motivation = actor.items.get(replaces);
    if (!disorder || !(motivation || replaces === "none")) return;
    form.querySelector("[name=disorder]").value = ""; // Ready for the next one.
    form.querySelector("[name=replaces]").value = "";

    if (motivation) {
      await motivation.update({ "system.crossedOut": true, "system.disorder": disorder });
      return;
    }
    await actor.createEmbeddedDocuments("Item", [
      {
        name: disorder,
        type: "motivation",
        system: { crossedOut: true, disorder },
        flags: { [MODULE_ID]: { replacedNothing: true } },
      },
    ]);
  }

  // Brings back the motivation that the disorder replaced, if there was one.
  static async removeDisorder(event, target) {
    const item = this.document.items.get(target.closest("[data-item-id]").dataset.itemId);
    if (item.flags?.[MODULE_ID]?.replacedNothing) await item.delete();
    else await item.update({ "system.crossedOut": false, "system.disorder": "", "system.acuteEpisode": false });
  }
}

// The window for Delta Green's Impossible Landscapes fields. Without a "handler", Foundry
// saves the fields to the Agent itself.
class Form104LandscapesWindow extends Form104Window {
  static TITLE = "Impossible Landscapes";

  static DEFAULT_OPTIONS = {
    position: { width: 400 },
    form: { submitOnChange: true, closeOnSubmit: false },
  };

  static PARTS = {
    landscapes: { template: `${TEMPLATES}/landscapes-window.hbs` },
  };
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
