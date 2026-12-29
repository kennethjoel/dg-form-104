// The rearranged Agent sheet, and its windows for editing skills and for resting.
//
// Both build on Delta Green's own sheet. Rolling, resting, improving skills and
// saving are still Delta Green's code. This file only changes which HTML is shown
// and adds the search box and the edit window.

// Delta Green does not offer its sheet class to modules, so it is imported by file
// path. If a Delta Green update moves one of these files, only this script stops working:
// Agents fall back to Delta Green's original sheet.
import DGAgentSheet from "../../../systems/deltagreen/module/sheets/agent-sheet.js";
import { applyStimulantEffect } from "../../../systems/deltagreen/module/active-effect/runtime/stimulant-effect.js";
import createAgentResourceChatMessage from "../../../systems/deltagreen/module/chat/resource-chat.js";

const TEMPLATES = "modules/dg-form-104/templates";
const { DocumentSheetV2, HandlebarsApplicationMixin } = foundry.applications.api;

// "extends" means: everything DGAgentSheet does, except what is changed below.
class Form104AgentSheet extends DGAgentSheet {
  // Foundry merges these with Delta Green's options.
  static DEFAULT_OPTIONS = {
    // Added to Delta Green's own classes. "form104" turns on the theme in styles/agent-sheet.css.
    classes: ["form104", "form104-sheet"],
    position: { width: 920, height: 410 },
    actions: {
      form104EditSkills: Form104AgentSheet.openSkillEditor,
      form104OpenRest: Form104AgentSheet.openRestWindow,
      form104ToggleFailed: Form104AgentSheet.toggleFailed,
    },
  };

  // The sheet is drawn in three parts. The names must stay the same as Delta
  // Green's, because its code looks them up. Here "leftBar" is the row with the
  // portrait and name, and "rightBar" is everything below it.
  static PARTS = {
    tabs: DGAgentSheet.PARTS.tabs,
    leftBar: {
      template: `${TEMPLATES}/header.hbs`,
      templates: DGAgentSheet.PARTS.leftBar.templates,
    },
    rightBar: {
      template: `${TEMPLATES}/body.hbs`,
      // Templates used inside this one. Foundry needs them listed to load them.
      templates: [...DGAgentSheet.PARTS.rightBar.templates, `${TEMPLATES}/skills-tab.hbs`, `${TEMPLATES}/skill-row.hbs`],
      // Keeps the scroll position when the sheet redraws after a change.
      scrollable: [".form104-skill-list"],
    },
  };

  // Kept here because the search box itself is replaced each time the sheet redraws.
  searchText = "";

  // Collects the values that the templates can use.
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.canEdit = this.isEditable;
    // Follow the system setting that hides Sanity from players.
    context.hideBreakingPoint = context.keepSanityPrivate && !game.user.isGM;
    // Makes the dice glow. True while at least one skill has a red dot.
    context.hasFailedSkill = this.actor.system.sortedSkills.some((skill) => skill.failure);
    return context;
  }

  // Names one tab differently from the original sheet. What is in it stays the same.
  _prepareTabs(group) {
    const tabs = super._prepareTabs(group);
    if (tabs.motivations) tabs.motivations.label = "Bonds";
    return tabs;
  }

  // Runs each time the sheet is drawn.
  async _onRender(context, options) {
    await super._onRender(context, options);
    this.fitHeight();

    // Delta Green can remove tooltips, depending on a system setting. These two
    // explain symbols without a label, so they are added afterwards.
    this.addTooltip(
      ".form104-failed-header",
      "<strong>Failed skill checks</strong><br>A red dot means this skill was failed during " +
        "the session, so it can improve. At the end of the session, click the dice below the " +
        "list to raise every marked skill. Click the space beside a skill to add or remove its dot.",
    );
    this.addTooltip(
      ".form104-improve",
      "<strong>Apply Skill Improvements</strong><br>Use at the end of a session. " +
        "Raises every skill with a red dot, then clears the dots. " +
        "You can review the list before anything changes.",
    );

    const search = this.element.querySelector(".form104-search input");
    if (!search) return;
    search.disabled = false; // Players who can only view the sheet can still search.
    search.value = this.searchText;
    search.addEventListener("input", () => {
      this.searchText = search.value;
      this.filterSkills();
    });
    // The sheet saves on every "change" and on Enter. Searching changes nothing.
    search.addEventListener("change", (event) => event.stopPropagation());
    search.addEventListener("keydown", (event) => {
      if (event.key === "Enter") event.preventDefault();
    });
    this.filterSkills();
  }

  // Makes the window exactly as tall as the Skills tab needs, so the skill list ends level
  // with the boxes beside it. Fonts and other modules change the height a little, so it is
  // measured, and measured again over the next few frames while the window settles. After
  // that it stops, so it never undoes a player's own resizing.
  fitHeight(checksLeft = 5) {
    const columns = this.element?.querySelector(".tab.skills.active .form104-columns");
    if (this.isFitted || !columns) return;
    const needed = parseFloat(getComputedStyle(columns).minHeight);
    const tab = columns.parentElement;
    const available = tab.clientHeight - parseFloat(getComputedStyle(tab).paddingBottom);
    if (Math.abs(needed - available) >= 1) {
      this.setPosition({ height: this.element.offsetHeight + needed - available });
    }
    if (checksLeft > 0) requestAnimationFrame(() => this.fitHeight(checksLeft - 1));
    else this.isFitted = true;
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

  // Hides rows that do not match. The sheet is not redrawn, so typing stays fast.
  filterSkills() {
    const text = this.searchText.trim().toLowerCase();
    for (const row of this.element.querySelectorAll(".form104-skill")) {
      const name = row.querySelector(".form104-skill-name").textContent;
      row.hidden = !name.toLowerCase().includes(text);
    }
  }

  // Adds or removes a red dot. "path" is where the Agent stores the mark for that skill.
  static toggleFailed(event, target) {
    const { path } = target.dataset;
    return this.actor.update({ [path]: !foundry.utils.getProperty(this.actor, path) });
  }

  // Foundry calls actions with "this" set to the sheet, even though they are static.
  static openSkillEditor() {
    this.skillEditor ??= new Form104SkillEditor({ document: this.actor });
    this.skillEditor.render({ force: true });
  }

  static openRestWindow() {
    this.restWindow ??= new Form104RestWindow({ document: this.actor });
    this.restWindow.render({ force: true });
  }
}

// The window behind the pencil icon. DocumentSheetV2 redraws it when the Agent changes.
class Form104SkillEditor extends HandlebarsApplicationMixin(DocumentSheetV2) {
  static DEFAULT_OPTIONS = {
    // "form104" is our theme. The first two bring in Delta Green's own Agent sheet styles.
    classes: ["deltagreen", "agent-sheet", "form104", "form104-editor"],
    position: { width: 460, height: "auto" },
    sheetConfig: false,
    actions: {
      typedSkillAction: Form104SkillEditor.runSheetAction,
      specialTrainingAction: Form104SkillEditor.runSheetAction,
      openStatsEdit: Form104SkillEditor.runSheetAction,
    },
  };

  static PARTS = {
    editor: { template: `${TEMPLATES}/skill-editor.hbs` },
  };

  get title() {
    return `Training & Custom Skills: ${this.document.name}`;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.document;

    // Delta Green's sheet already knows how to name and sort these.
    actor.sheet._sortSkills();
    context.customSkills = actor.system.sortedSkills.filter((skill) => skill.skillKind === "typed");
    context.trainings = actor.sheet._prepareSpecialTrainingBlocks();
    return context;
  }

  // Hands a click over to the same action on Delta Green's sheet.
  static runSheetAction(event, target) {
    const { sheet } = this.document;
    return sheet.options.actions[target.dataset.action].call(sheet, event, target);
  }
}

// The window behind the Rest button: a normal rest, or one of two kinds of stimulants.
class Form104RestWindow extends HandlebarsApplicationMixin(DocumentSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["deltagreen", "agent-sheet", "form104", "form104-editor"],
    position: { width: 460, height: "auto" },
    sheetConfig: false,
    actions: {
      form104Rest: Form104RestWindow.rest,
      form104Stimulants: Form104RestWindow.takeStimulants,
    },
  };

  static PARTS = {
    rest: { template: `${TEMPLATES}/rest-window.hbs` },
  };

  get title() {
    return `Rest: ${this.document.name}`;
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.actor = this.document;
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

// Offer the sheet to Foundry and use it by default for Agents. The original stays
// available from the sheet's three-dot menu, under the sheet configuration.
Hooks.once("init", () => {
  foundry.documents.collections.Actors.registerSheet("dg-form-104", Form104AgentSheet, {
    types: ["agent"],
    makeDefault: true,
    themes: null,
    label: "Form 104 Agent Sheet",
  });
});
