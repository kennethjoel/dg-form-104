// The wording of the formatted tooltips. This is the file to edit to change what they say.
// templates/tooltip.hbs decides where each piece goes.
//
//   name         The heading.
//   aboutTitle   Optional. The heading above "description". Without it, "What it is".
//   description  What it measures or does.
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
const DOES = "What it does";
const WORKS = "How it works";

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

// The rest of the Skills tab. Some of these also show on other tabs.
export const SKILLS_TAB_TEXT = {
  violence: {
    name: "Violence",
    description: "Hardening. How used your Agent is to bloodshed.",
    linesTitle: WORKS,
    lines: [
      { what: "Check a box", how: "after losing SAN to violence without going insane" },
      { what: "Insanity or the Breaking Point", how: "clears the boxes" },
      { what: "Three boxes", how: "your Agent is adapted, and SAN rolls against violence always succeed" },
      { what: "The price", how: "1D6 CHA for good, and as much from every Bond" },
    ],
    book: HANDBOOK,
    page: 73,
  },
  helplessness: {
    name: "Helplessness",
    description: "Numbness. How used your Agent is to having no control.",
    linesTitle: WORKS,
    lines: [
      { what: "Check a box", how: "after losing SAN to helplessness without going insane" },
      { what: "Insanity or the Breaking Point", how: "clears the boxes" },
      { what: "Three boxes", how: "your Agent is adapted, and SAN rolls against helplessness always succeed" },
      { what: "The price", how: "1D6 POW for good" },
    ],
    book: HANDBOOK,
    page: 73,
  },
  luck: {
    name: "Luck",
    description: "Pure chance. For when nothing your Agent knows or does can change the outcome.",
    linesTitle: WORKS,
    lines: [{ what: "Always 50%", how: "no skill, statistic or effect changes it" }],
    book: STARTER_BOOK,
    page: 33,
  },
  rest: {
    name: "Rest",
    aboutTitle: DOES,
    description: "Opens a window where you choose how your Agent recovers.",
    linesTitle: "Choices",
    lines: [
      { what: "Normal rest", how: "regains 1D6 WP and ends exhaustion" },
      { what: "Regular stimulants", how: "hold exhaustion off for 1D6 hours" },
      { what: "Hard drugs", how: "hold it off for 2D6 hours" },
    ],
    book: STARTER_BOOK,
    page: 39,
  },
  exhausted: {
    name: "Exhausted",
    description: "Running on empty. Your Agent has gone too long without proper rest.",
    linesTitle: WORKS,
    lines: [
      { what: "Causes", how: "a night without good sleep, or too many hours of work without a break" },
      { what: "Penalty", how: "normally \u221220% on skill, statistic and SAN rolls" },
      { what: "Ends", how: "with a full night's sleep" },
    ],
    // Shown only while the Agent is exhausted.
    note: "Type in the number beside it to change the penalty. Clicking Exhausted again costs more WP.",
    book: STARTER_BOOK,
    page: 39,
  },
  suppressed: {
    name: "Suppressed",
    description: "A second wind. While this is checked, exhaustion does not lower any rolls.",
    linesTitle: WORKS,
    lines: [
      { what: "Stimulants", how: "check it for you until they wear off" },
      { what: "Normal rest", how: "clears it" },
    ],
    book: STARTER_BOOK,
    page: 39,
  },
  failedSkills: {
    name: "Failed Skills",
    description: "Lessons learned. A red dot marks a skill that failed this session, so it can improve.",
    linesTitle: WORKS,
    lines: [
      { what: "Add or remove a dot", how: "click the space beside the skill" },
      { what: "End of the session", how: "click the dice below the list" },
      { what: "Never marked", how: "Unnatural, which does not improve this way" },
    ],
    book: HANDBOOK,
    page: 29,
  },
  improvement: {
    name: "Skill Improvement",
    aboutTitle: DOES,
    description: "Raises every skill with a red dot, then clears the dots. Use it at the end of a session.",
    linesTitle: WORKS,
    lines: [{ what: "Before anything changes", how: "you can review the list" }],
    book: HANDBOOK,
    page: 29,
  },
};
