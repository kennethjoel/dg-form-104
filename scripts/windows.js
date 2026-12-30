// The small windows that open from the Agent sheet, such as Rest or the ones behind a pencil.
//
// Two of them apply a rule themselves, because Delta Green does not offer it: projecting
// Sanity loss onto a Bond (Form104ProjectWindow) and First Aid (Form104FirstAidWindow).
//
// To add a window: extend Form104Window, set TITLE and PARTS, import the class in
// scripts/agent-sheet.js and add an action there that calls openWindow.

import { ITEM_KINDS, MODULE_ID, readItems, readPsychology, TEMPLATES } from "./agent-data.js";
import {
  applyStimulantEffect,
  buildWillpowerChangeSpan,
  createAgentResourceChatMessage,
  createDGRollChatMessage,
  createDGRollFromDataset,
  DISORDER_OPTIONS,
} from "./delta-green.js";
import * as randomAgent from "./random-agent.js"; // Its functions are used as "randomAgent.rollName" and so on.

const { DocumentSheetV2, HandlebarsApplicationMixin } = foundry.applications.api;

// Hands a click over to the same action on the Agent's sheet.
function runSheetAction(event, target) {
  const { sheet } = this.document;
  return sheet.options.actions[target.dataset.action].call(sheet, event, target);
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
export class Form104AttributeEditor extends Form104Window {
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
export class Form104StatisticEditor extends Form104AttributeEditor {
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
export class Form104SkillEditor extends Form104Window {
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
export class Form104BondEditor extends Form104Window {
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
export class Form104ItemEditor extends Form104Window {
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
export class Form104ProjectWindow extends Form104Window {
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
export class Form104FirstAidWindow extends Form104Window {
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
export class Form104RestWindow extends Form104Window {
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
export class Form104RandomAgentWindow extends Form104Window {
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
export class Form104PsychologyWindow extends Form104Window {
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
export class Form104LandscapesWindow extends Form104Window {
  static TITLE = "Impossible Landscapes";

  static DEFAULT_OPTIONS = {
    position: { width: 400 },
    form: { submitOnChange: true, closeOnSubmit: false },
  };

  static PARTS = {
    landscapes: { template: `${TEMPLATES}/landscapes-window.hbs` },
  };
}
