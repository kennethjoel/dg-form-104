// The Agent that every test starts with. A test can change it with openSheet's options or
// with updateAgent, so avoid changing the numbers here: many tests count on them.

const SKILLS = {
  accounting: 10, alertness: 20, anthropology: 0, archeology: 0, artillery: 0, athletics: 30,
  bureaucracy: 10, computer_science: 0, criminology: 10, demolitions: 0, disguise: 10, dodge: 30,
  drive: 20, firearms: 20, first_aid: 10, forensics: 0, heavy_machiner: 10, heavy_weapons: 0,
  history: 10, humint: 10, law: 0, medicine: 0, melee_weapons: 30, navigate: 10, occult: 10,
  persuade: 20, pharmacy: 0, psychotherapy: 10, ride: 10, search: 20, sigint: 0, stealth: 10,
  surgery: 0, survival: 10, swim: 20, unarmed_combat: 40, unnatural: 0,
};

const ICONS = "systems/deltagreen/assets/icons";
const DAMAGED = "hasBeenDamagedSinceLastHomeScene";
const weapon = (id, name, icon, system) => ({ id, type: "weapon", name, img: `${ICONS}/${icon}.svg`, system: { skillModifier: 0, customSkillTarget: 50, equipped: true, lethality: 0, armorPiercing: 0, ...system } });
const gear = (id, name, icon, equipped = true) => ({ id, type: "gear", name, img: `${ICONS}/${icon}.svg`, system: { equipped } });

const ITEMS = [
  { id: "greg", type: "bond", name: "Greg", system: { score: 10, relationship: "Brother", [DAMAGED]: false } },
  { id: "samantha", type: "bond", name: "Samantha", system: { score: 8, relationship: "Spouse", [DAMAGED]: false } },
  { id: "teddy", type: "bond", name: "Teddy", system: { score: 10, relationship: "Old partner", [DAMAGED]: true } },
  { id: "frank", type: "bond", name: "Frank", system: { score: 4, relationship: "Handler", [DAMAGED]: false } },
  { id: "marlie", type: "bond", name: "Marlie", system: { score: 2, relationship: "Daughter", [DAMAGED]: false } },
  { id: "aunt", type: "bond", name: "Estranged Aunt", system: { score: 0, relationship: "", [DAMAGED]: false } },

  weapon("pistol", "Medium Pistol", "glock", { skill: "firearms", damage: "1D10", ammo: "20" }),
  weapon("rifle", "Rifle (Light)", "ak47", { skill: "firearms", damage: "1D12", lethality: 10, armorPiercing: 3, ammo: "30" }),
  weapon("unarmed", "Unarmed Attack", "punch", { skill: "unarmed_combat", damage: "1D4-1", ammo: "" }),
  weapon("grenade", "Grenade <b>", "grenade", { skill: "custom", damage: "", lethality: 15, ammo: "" }),

  { id: "vest", type: "armor", name: "Kevlar Vest", img: `${ICONS}/kevlar.svg`, system: { protection: 3, equipped: true } },
  { id: "heavy-vest", type: "armor", name: "Reinforced Kevlar Vest", img: `${ICONS}/kevlar-vest.svg`, system: { protection: 4, equipped: false } },

  gear("flashlight", "Flashlight", "flashlight"),
  gear("phone", "Burner Phone", "phone"),
  gear("lockpicks", "Lockpick Set", "lockpick-kit"),
  gear("medkit", "First Aid Kit", "first-aid-kit"),
  gear("goggles", "Night Vision Goggles", "goggles", false),

  { id: "family", type: "motivation", name: "Protect my family", system: {} },
  { id: "cars", type: "motivation", name: "Restoring old cars", system: {} },
  { id: "church", type: "motivation", name: "Church on Sundays", system: { crossedOut: true, disorder: "paranoia", acuteEpisode: true } },
];

// Only with the option "unnatural". The secret ones are not revealed to players yet.
const UNNATURAL_ITEMS = [
  { id: "secret-tome", type: "tome", name: "Secret Tome", img: `${ICONS}/book-cover.svg`, system: { revealed: false, studyTime: "Forty nights" } },
  { id: "known-tome", type: "tome", name: "The Call of Cthulhu", img: `${ICONS}/book-cover.svg`, system: { revealed: true, studyTime: "3 weeks" } },
  { id: "secret-rite", type: "ritual", name: "Secret Rite", img: `${ICONS}/magic-palm.svg`, system: { revealed: false, studyTime: "2D6 days" } },
];

function createStatistic(value) {
  return {
    value,
    get effectiveValue() { return this.value; },
    get x5() { return this.value * 5; },
    valueDisplayClass: "",
    rollTargetDisplayClass: "",
  };
}

function createSystemData({ exhausted, blank }) {
  const isImprovable = (key) => key !== "unnatural";
  const marked = blank ? [] : ["alertness", "drive"];
  return {
    skills: Object.fromEntries(
      Object.entries(SKILLS).map(([key, proficiency]) => [
        key,
        { label: key, proficiency, failure: marked.includes(key), cannotBeImprovedByFailure: !isImprovable(key) },
      ]),
    ),
    typedSkills: blank ? {} : { russian: { group: "ForeignLanguage", label: "Russian", proficiency: 30, failure: false } },
    specialTraining: blank ? [] : [{ id: "lockpicking", name: "Lockpicking", attribute: "dex" }],
    statistics: Object.fromEntries(
      ["str", "con", "dex", "int", "pow", "cha"].map((key) => [key, createStatistic(key === "pow" && !blank ? 13 : 10)]),
    ),
    rollTarget: {},
    health: { value: 10, max: 11, protection: 3 },
    wp: { value: 10, max: 13 },
    sanity: {
      value: 38,
      max: 99,
      currentBreakingPoint: 52,
      ritual: 61,
      adaptations: {
        violence: { incident1: true, incident2: true, incident3: true, isAdapted: true },
        helplessness: { incident1: true },
      },
    },
    physical: {
      wounds: "Graze on the left arm.",
      firstAidAttempted: false,
      exhausted: Boolean(exhausted),
      exhaustedPenalty: -20,
      description: "<p>Tall, with tired eyes.</p>",
    },
    corruption: { value: 0, gift: "", insight: "", haveSeenTheYellowSign: false },
    biography: {
      profession: blank ? "" : "Federal Agent",
      employer: "FBI",
      age: "34",
      sex: "Male",
      nationality: "American",
      education: "BA, Criminology",
    },
    settings: { sorting: {} },
    schema: { getField: () => new foundry.data.fields.HTMLField() },
  };
}

window.createSampleAgent = (options) => {
  const system = createSystemData(options);
  const name = options.blank ? "New Agent" : "Scoot";
  const redraw = async () => {
    for (const sheet of agent.apps) if (sheet.element) await sheet.render();
  };

  const items = [];
  items.get = (id) => items.find((item) => item.id === id);
  const addItem = (data) => {
    const item = {
      id: `new-${items.length}`,
      img: "",
      system: {},
      sort: items.length,
      ...structuredClone(data),
      sheet: { render: () => log.push(`opened ${data.name}`) },
      delete: () => agent.deleteEmbeddedDocuments("Item", [item.id]),
      update: (changes) =>
        whileBusy(async () => {
          for (const [path, value] of Object.entries(changes)) setProperty(item, path, value);
          await redraw();
        }),
    };
    items.push(item);
    return item;
  };

  const agent = {
    id: "scoot",
    uuid: "Actor.scoot",
    documentName: "Actor",
    type: "agent",
    name,
    img: `${ICONS}/goggles.svg`,
    prototypeToken: { name },
    system,
    _source: { system: JSON.parse(JSON.stringify(system)) }, // The values as they are stored.
    items,
    itemTypes: new Proxy({}, { get: (target, type) => items.filter((item) => item.type === type) }),
    effects: [],
    appliedEffects: [],
    allApplicableEffects: () => [],
    isOwner: true,
    hasPlayerOwner: true,
    limited: Boolean(options.limited),
    testUserPermission: () => true,
    getRollData: () => ({}),
    apps: [], // The open windows of this Agent.
    updates: [], // Every change that was saved, for tests to look at.

    update: (changes) =>
      whileBusy(async () => {
        agent.updates.push(changes);
        for (const [path, value] of Object.entries(changes)) {
          setProperty(agent, path, value);
          if (path.startsWith("system.")) setProperty(agent._source, path, value);
        }
        await redraw();
      }),

    createEmbeddedDocuments: (type, list) =>
      whileBusy(async () => {
        const hidden = { tome: { revealed: false }, ritual: { revealed: false } }; // As Delta Green does.
        const added = list.map((data) => addItem({ ...data, system: { ...hidden[data.type], ...data.system } }));
        await redraw();
        return added;
      }),

    deleteEmbeddedDocuments: (type, ids) =>
      whileBusy(async () => {
        for (const id of ids) items.splice(items.findIndex((item) => item.id === id), 1);
        await redraw();
      }),
  };

  if (!options.blank && !options.noItems) ITEMS.forEach(addItem);
  if (options.unnatural) UNNATURAL_ITEMS.forEach(addItem);
  return agent;
};
