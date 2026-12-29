// The wording of the formatted tooltips. This is the file to edit to change what they say.
// templates/tooltip.hbs decides where each piece goes.
//
//   name         The heading.
//   description  What it measures.
//   linesTitle   The heading above "lines".
//   lines        One line for each rule or number. "what" is bold, "how" follows it.
//                Leave the list empty to hide this part.
//   note         Optional. A gray line for players who can change the Agent.
//   book, page   Where to read more. Shown in the yellow bar.
//
// The descriptions are our own words. Do not paste text from the rulebook here.

const HANDBOOK = "Agent's Handbook";
const STARTER_BOOK = "Need to Know"; // Delta Green's free starter book.
const AFFECTS = "What it affects";
const NUMBERS = "Key numbers";

export const STATISTIC_TEXT = {
  str: {
    name: "Strength",
    description: "Muscle. How much your Agent can lift, drag, break or hold on to.",
    linesTitle: AFFECTS,
    lines: [
      { what: "Maximum HP", how: "the average of STR and CON" },
      { what: "Melee and unarmed damage", how: "a bonus from 13 up, a penalty below 9" },
    ],
    book: HANDBOOK,
    page: 19,
  },
  con: {
    name: "Constitution",
    description: "Toughness. How well your Agent's body holds up against injury, illness and strain.",
    linesTitle: AFFECTS,
    lines: [{ what: "Maximum HP", how: "the average of STR and CON" }],
    book: HANDBOOK,
    page: 19,
  },
  dex: {
    name: "Dexterity",
    description: "Coordination. How quickly and precisely your Agent moves.",
    linesTitle: AFFECTS,
    lines: [{ what: "Turn order in combat", how: "the highest DEX acts first" }],
    book: HANDBOOK,
    page: 19,
  },
  int: {
    name: "Intelligence",
    description: "Sharpness. How well your Agent reasons, plans and follows a hunch.",
    linesTitle: AFFECTS,
    lines: [],
    book: HANDBOOK,
    page: 19,
  },
  pow: {
    name: "Power",
    description: "Force of will. How steady your Agent's mind stays under pressure.",
    linesTitle: AFFECTS,
    lines: [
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
    linesTitle: AFFECTS,
    lines: [{ what: "Bonds", how: "none can be higher than CHA, and all of them drop when it does" }],
    book: HANDBOOK,
    page: 19,
  },
};

// The boxes for HP, WP, SAN and the Breaking Point.
export const ATTRIBUTE_TEXT = {
  health: {
    name: "Hit Points",
    description: "Health. How much injury your Agent can take before going down.",
    linesTitle: NUMBERS,
    lines: [
      { what: "Maximum", how: "the average of STR and CON, rounded up" },
      { what: "2 or less", how: "your Agent passes out" },
      { what: "0", how: "your Agent dies" },
    ],
    book: STARTER_BOOK,
    page: 35,
  },
  wp: {
    name: "Willpower Points",
    description: "Drive. What keeps your Agent going when tired or under strain.",
    linesTitle: NUMBERS,
    lines: [
      { what: "Maximum", how: "equal to POW" },
      { what: "1 or 2", how: "a breakdown, with \u221220% on every roll" },
      { what: "0", how: "your Agent collapses and cannot act" },
      { what: "A full night's sleep", how: "regains 1D6" },
    ],
    book: HANDBOOK,
    page: 47,
  },
  sanity: {
    name: "Sanity Points",
    description: "Stability. How firm a grip your Agent has on what is real.",
    linesTitle: NUMBERS,
    lines: [
      { what: "Maximum", how: "99 minus the Unnatural skill" },
      { what: "5 or more lost at once", how: "temporary insanity" },
      { what: "At the Breaking Point", how: "a new disorder" },
      { what: "0", how: "permanent insanity" },
    ],
    book: STARTER_BOOK,
    page: 36,
  },
  breakingPoint: {
    name: "Breaking Point",
    description: "The next crack. When SAN falls to this number or below, your Agent gains a lasting disorder.",
    linesTitle: "When it is reached",
    lines: [
      { what: "The disorder", how: "takes the place of a motivation" },
      { what: "New Breaking Point", how: "current SAN minus POW" },
    ],
    note: "The arrows set the new number. They also clear Violence and Helplessness, unless your Agent is already adapted.",
    book: STARTER_BOOK,
    page: 37,
  },
};
