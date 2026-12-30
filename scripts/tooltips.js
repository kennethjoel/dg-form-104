// Builds the formatted tooltips of the Agent sheet: which numbers and bars each one shows.
//
// The wording is in scripts/tooltip-text.js, the layout in templates/tooltip.hbs and the look
// in styles/tooltips.css.

import { TEMPLATES } from "./agent-data.js";
import { collectRollTargetContributions, createDGRollFromDataset, DG } from "./delta-green.js";
import {
  ATTRIBUTE_TEXT,
  BONDS_TAB_TEXT,
  COMBAT_TAB_TEXT,
  EQUIPMENT_TAB_TEXT,
  PERSONAL_TAB_TEXT,
  SKILLS_TAB_TEXT,
  STATISTIC_TEXT,
} from "./tooltip-text.js";

const { renderTemplate } = foundry.applications.handlebars; // Fills in a template and returns its HTML.

// The HTML of each formatted tooltip, by name, such as "str" or "health". Delta Green's own
// tooltips are left as they are, because its original sheet still uses them.
export async function prepareTooltips(sheet, context) {
  const { actor } = sheet;
  const { hideBreakingPoint: hideSanity, physicalUi } = context;
  const { statistics, health, wp, sanity } = actor.system;
  const step = { text: "Click number +1", effect: "Right-click \u22121" }; // See setUpStepping in agent-sheet.js.
  const tooltips = {};
  const add = async (key, text, values) => {
    const data = { ...text, ...values };
    // Someone who can only look at the Agent does not need to know what a click changes.
    if (!sheet.isEditable) data.note = data.click = null;
    tooltips[key] = await renderTemplate(`${TEMPLATES}/tooltip.hbs`, data);
  };

  for (const [key, statistic] of Object.entries(statistics)) {
    const label = game.i18n.localize(`DG.Attributes.${key}`);
    await add(key, STATISTIC_TEXT[key], {
      value: statistic.effectiveValue,
      feature: statistic.distinguishing_feature?.trim(),
      cannotRoll: statistic.x5 <= 0,
      roll: describeRoll(actor, `Click to roll ${label} \u00d75`, { rolltype: "stat", key }, statistic.x5),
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
      : describeRoll(actor, sanityRoll, { rolltype: "sanity" }, sanity.value),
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

  const markedSkills = actor.system.sortedSkills.filter((skill) => skill.failure).length;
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
      : describeRoll(actor, ritualRoll, { rolltype: "skill", key: "ritual" }, sanity.ritual),
  });

  for (const key of ["weaponSkill", "damage", "lethality", "armorPiercing", "ammo"]) {
    await add(key, COMBAT_TAB_TEXT[key]);
  }
  await add("rating", COMBAT_TAB_TEXT.rating, { rows: [{ name: "Equipped now", value: protection || 0 }] });
  await add("wounds", COMBAT_TAB_TEXT.wounds);
  const wasTreated = actor.system.physical.firstAidAttempted;
  await add("firstAid", COMBAT_TAB_TEXT.firstAid, {
    click: wasTreated ? null : { text: "Click to choose who helps" },
    ...(!wasTreated && { note: "" }),
  });
  for (const weapon of context.weapons) await add(weapon.item.id, describeWeapon(actor, weapon));
  return tooltips;
}

// What a weapon's tooltip shows. The values come from prepareWeapon in
// scripts/agent-sheet.js.
function describeWeapon(actor, { item, skillName, baseChance, chance, damage, lethality, armorPiercing }) {
  const { range, killRadius, skillModifier } = item.system;
  const signed = (number) => `${number > 0 ? "+" : "\u2212"}${Math.abs(number)}%`;
  const rows = [{ name: skillName, value: `${baseChance ?? 0}%` }];
  if (skillModifier) rows.push({ name: "Weapon's modifier", value: signed(skillModifier) });
  for (const { name, modifier } of collectRollTargetContributions(actor, "system.rollTarget.allSkills")) {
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
function describeRoll(actor, text, dataset, baseChance) {
  const field = { stat: "statistics", sanity: "sanity", skill: "allSkills" }[dataset.rolltype];
  const effects = collectRollTargetContributions(actor, `system.rollTarget.${field}`);
  const roll = createDGRollFromDataset(dataset, { actor });
  const rows = effects.map(({ name, modifier }) => ({
    name,
    value: `${modifier > 0 ? "+" : "\u2212"}${Math.abs(modifier)}%`,
  }));
  if (rows.length > 0) rows.unshift({ name: "Without effects", value: `${baseChance}%` });
  return { text, chance: `${roll.effectiveTarget}%`, rows };
}
