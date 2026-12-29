// The wording of the tooltips for the six statistics. This is the file to edit to change
// what they say. templates/statistic-tooltip.hbs decides where each piece goes.
//
//   name         The heading.
//   description  What the statistic measures.
//   affects      One line for each number that depends on it. "what" is bold, "how" follows it.
//                Leave the list empty to hide this part.
//   book, page   Where to read more. Shown in the yellow bar.
//
// The descriptions are our own words. Do not paste text from the rulebook here.

const HANDBOOK = "Agent's Handbook";

export default {
  str: {
    name: "Strength",
    description: "Muscle. How much your Agent can lift, drag, break or hold on to.",
    affects: [
      { what: "Maximum HP", how: "the average of STR and CON" },
      { what: "Melee and unarmed damage", how: "a bonus from 13 up, a penalty below 9" },
    ],
    book: HANDBOOK,
    page: 19,
  },
  con: {
    name: "Constitution",
    description: "Toughness. How well your Agent's body holds up against injury, illness and strain.",
    affects: [{ what: "Maximum HP", how: "the average of STR and CON" }],
    book: HANDBOOK,
    page: 19,
  },
  dex: {
    name: "Dexterity",
    description: "Coordination. How quickly and precisely your Agent moves.",
    affects: [{ what: "Turn order in combat", how: "the highest DEX acts first" }],
    book: HANDBOOK,
    page: 19,
  },
  int: {
    name: "Intelligence",
    description: "Sharpness. How well your Agent reasons, plans and follows a hunch.",
    affects: [],
    book: HANDBOOK,
    page: 19,
  },
  pow: {
    name: "Power",
    description: "Force of will. How steady your Agent's mind stays under pressure.",
    affects: [
      { what: "Maximum WP", how: "equal to POW" },
      { what: "Starting SAN", how: "POW \u00d7 5" },
      { what: "Breaking Point", how: "set to SAN minus POW" },
    ],
    book: HANDBOOK,
    page: 19,
  },
  cha: {
    name: "Charisma",
    description: "Presence. How strongly your Agent's looks and manner win people over.",
    affects: [{ what: "Bonds", how: "none can be higher than CHA, and all of them drop when it does" }],
    book: HANDBOOK,
    page: 19,
  },
};
