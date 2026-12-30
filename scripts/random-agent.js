// Makes a random Agent: statistics, a profession, skills, Bonds and a name.
//
// Nothing here changes a character until "saveAgent" runs. The words come from
// scripts/random-lists.js, and the professions from this module's compendium. How skills add
// up and how the result is stored is Delta Green's own character creation code.
import {
  buildCharacterCreationPayload,
  buildSortedFixedSkillRows,
  buildSortedTypedSkillRows,
  commitProfessionSetup,
  computeSkillValues,
  getAgentSkillDefaults,
  parseProfessionSkillKey,
  splitProfessionSkillMap,
  BONUS_SKILL_COUNT,
} from "../../../systems/deltagreen/module/profession/index.js";
import {
  EVERYDAY_SKILLS,
  FIRST_NAMES,
  LAST_NAMES,
  RELATIONSHIPS,
  SPECIALTIES,
  WORK_RELATIONSHIPS,
} from "./random-lists.js";

const STARTING_STATISTIC = 10; // What Delta Green gives every statistic of a new Agent.
const PROFESSION_BONUS_PICKS = 5; // How many of the eight bonus skills suit the profession.

// ---- Picking ----

const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

// Takes up to "count" different entries from a list, in a random order.
function pickSome(list, count) {
  const left = [...list];
  const picked = [];
  while (picked.length < count && left.length > 0) {
    const index = Math.floor(Math.random() * left.length);
    picked.push(...left.splice(index, 1)); // "splice" also removes it, so it can't be picked twice.
  }
  return picked;
}

// ---- Safety ----

// Whether nothing has been filled in yet. "_source" holds the values as they are stored,
// without the effects of items or conditions.
export function isBlankAgent(actor) {
  const { statistics, skills, typedSkills, biography } = actor._source.system;
  const defaults = getAgentSkillDefaults();
  return (
    actor.itemTypes.profession.length === 0 &&
    actor.itemTypes.bond.length === 0 &&
    !biography.profession &&
    foundry.utils.isEmpty(typedSkills ?? {}) &&
    Object.values(statistics).every(({ value }) => value === STARTING_STATISTIC) &&
    Object.entries(skills).every(([key, { proficiency }]) => proficiency === (defaults[key] ?? 0))
  );
}

// ---- The parts of an Agent. Each function rolls one, so each can be rerolled alone. ----

// "agent" is a plain object that only the window knows about. It becomes a character in saveAgent.
export async function rollAgent() {
  const agent = {};
  rollName(agent);
  await rollStatistics(agent);
  await rollProfession(agent);
  return agent;
}

export function rollName(agent) {
  agent.firstName = pickOne(FIRST_NAMES);
  agent.lastName = pickOne(LAST_NAMES);
}

export const getName = (agent) => `${agent.firstName} ${agent.lastName}`;

// Roll four dice for each statistic and drop the lowest, as in Delta Green's own window.
export async function rollStatistics(agent) {
  agent.statistics = {};
  for (const key of ["str", "con", "dex", "int", "pow", "cha"]) {
    const roll = await new Roll("4d6dl").evaluate();
    agent.statistics[key] = roll.total;
  }
}

// What follows from the statistics. Delta Green works these out again when the Agent is saved.
export function getAttributes({ statistics }) {
  const { str, con, pow } = statistics;
  return { hp: Math.ceil((str + con) / 2), wp: pow, san: pow * 5, breakingPoint: pow * 4 };
}

// Skills and the number of Bonds depend on the profession, so they are rolled again too.
export async function rollProfession(agent) {
  const professions = await game.packs.get("dg-form-104.professions").getDocuments();
  // A reroll should always bring a different one.
  const others = professions.filter((profession) => profession.id !== agent.profession?.id);
  agent.profession = pickOne(others.length > 0 ? others : professions);
  rollSkills(agent);
  rollBonds(agent);
}

// Makes every choice that Delta Green's character creation window would ask for, then lets
// Delta Green add it all up.
export function rollSkills(agent) {
  const { automaticSkills, automaticSkillMeta, optionSkills, optionSkillMeta } = agent.profession.system;
  const { optionPicks, skills: options } = splitProfessionSkillMap(optionSkills);
  const optionKeys = pickSome(Object.keys(options), optionPicks);

  // All of the profession's skills. "chooseOne" means that the exact skill was left open.
  const meta = { ...automaticSkillMeta, ...optionSkillMeta };
  const skills = [...Object.keys(automaticSkills), ...optionKeys].map((key) => {
    return { key, ...parseProfessionSkillKey(key), chooseOne: meta[key]?.chooseOne };
  });

  const chosenLabels = {};
  for (const skill of skills.filter(({ chooseOne }) => chooseOne)) {
    // Not one the Agent already has. Two of the same would be refused.
    const taken = skills.filter(({ group }) => group === skill.group).map(({ label }) => label);
    skill.label = pickOne(SPECIALTIES[skill.group].filter((label) => !taken.includes(label)));
    chosenLabels[skill.key] = skill.label;
  }

  // The eight bonus skills: some that suit the profession, and the rest from daily life.
  // All are different, because 20% twice could go over the limit of 80%.
  const suited = pickSome(skills, PROFESSION_BONUS_PICKS);
  const everyday = EVERYDAY_SKILLS.filter((key) => !suited.some((skill) => skill.key === key));
  const bonuses = [
    ...suited.map((skill) =>
      skill.kind === "fixed" ? { id: `fixed:${skill.key}` } : { id: `typed:${skill.group}`, label: skill.label },
    ),
    ...pickSome(everyday, BONUS_SKILL_COUNT - suited.length).map((key) => ({ id: `fixed:${key}` })),
  ];

  agent.skills = computeSkillValues(
    automaticSkills,
    options,
    optionPicks,
    {
      checkedOptionKeys: new Set(optionKeys),
      chooseOneLabels: chosenLabels,
      bonusCatalogIds: bonuses.map(({ id }) => id),
      bonusTypedLabels: bonuses.map(({ label }) => label ?? ""),
    },
    { automaticMeta: automaticSkillMeta, optionMeta: optionSkillMeta },
  );
}

// The skills above their starting value, for the window.
export function listRaisedSkills({ skills }) {
  const defaults = getAgentSkillDefaults();
  const fixed = buildSortedFixedSkillRows(skills.fixedValues).filter(({ key, value }) => value > defaults[key]);
  return [...fixed, ...buildSortedTypedSkillRows(skills.typedValues)].sort((a, b) =>
    a.label.localeCompare(b.label),
  );
}

export function rollBonds(agent) {
  const { name, system } = agent.profession;
  let relationships = [...RELATIONSHIPS, ...(WORK_RELATIONSHIPS[name] ?? [])];
  let firstNames = FIRST_NAMES.filter((firstName) => firstName !== agent.firstName);
  agent.bonds = [];
  while (agent.bonds.length < system.bonds) {
    const { label, sameLastName, only } = pickOne(relationships);
    const firstName = pickOne(firstNames);
    agent.bonds.push({ firstName, lastName: pickOne(LAST_NAMES), sameLastName, relationship: label });
    // Leave out what can't be picked again.
    relationships = relationships.filter((other) => other.label !== label && !(only && other.only === only));
    firstNames = firstNames.filter((other) => other !== firstName);
  }
}

// Worked out when needed, so that relatives follow when only the Agent's name is rerolled.
export function listBonds(agent) {
  return agent.bonds.map(({ firstName, lastName, sameLastName, relationship }) => ({
    name: `${firstName} ${sameLastName ? agent.lastName : lastName}`,
    relationship,
  }));
}

// ---- Saving ----

// Writes the random Agent to a blank character.
export async function saveAgent(actor, agent) {
  const name = getName(agent);
  const changes = { name, "system.sanity.value": getAttributes(agent).san };
  // Tokens have a name of their own. Change it too, unless someone already picked another.
  if (actor.prototypeToken.name === actor.name) changes["prototypeToken.name"] = name;
  for (const [key, value] of Object.entries(agent.statistics)) {
    changes[`system.statistics.${key}.value`] = value;
  }
  await actor.update(changes);

  // From here on it is the last step of Delta Green's own character creation. It stores the
  // skills, Bonds and profession, and sets HP, WP and the Breaking Point.
  const bonds = listBonds(agent);
  const payload = buildCharacterCreationPayload(agent.skills, agent.profession, {
    bondNames: bonds.map((bond) => bond.name),
    bondRelationships: bonds.map((bond) => bond.relationship),
  });
  await commitProfessionSetup(actor, agent.profession, payload, { path: "freshRecruit" });
}
