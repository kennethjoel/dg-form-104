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
//   book, page   Where to read more. Shown in the yellow bar. Leave both out to hide it.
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

export const BONDS_TAB_TEXT = {
  damagedBonds: {
    name: "Damaged Bonds",
    description: "Strained ties. A red dot marks a Bond that was damaged since the last Home scene.",
    linesTitle: WORKS,
    lines: [
      { what: "Add or remove a dot", how: "click the space beside the Bond" },
      { what: "After a Home scene", how: "clear every dot with the pencil beside Bonds" },
    ],
    book: STARTER_BOOK,
    page: 39,
  },
  bondValue: {
    name: "Bond Value",
    description: "Closeness. How strong the relationship is.",
    linesTitle: NUMBERS,
    lines: [
      { what: "Start and maximum", how: "your Agent's CHA" },
      { what: "When CHA drops", how: "every Bond drops by as much" },
      { what: "0", how: "losing the Bond can cost SAN" },
    ],
    book: STARTER_BOOK,
    page: 12,
  },
  project: {
    name: "Project Sanity Loss",
    aboutTitle: DOES,
    description: "Takes some of a Sanity loss out on someone your Agent cares about.",
    linesTitle: WORKS,
    lines: [
      { what: "When", how: "right after losing SAN" },
      { what: "The price", how: "1D4 WP. At least 1 WP must be left, or it fails" },
      { what: "The result", how: "the loss shrinks by the WP spent, and the Bond drops by as much" },
    ],
    book: STARTER_BOOK,
    page: 38,
  },
};

export const PERSONAL_TAB_TEXT = {
  motivations: {
    name: "Motivations",
    description: "Reasons to go on. The people, ideals and habits that drive your Agent.",
    linesTitle: WORKS,
    lines: [
      { what: "At the start", how: "an Agent has five" },
      { what: "Living up to one", how: "can regain 1 WP, if the Handler agrees" },
      { what: "Crossed out", how: "a disorder has taken its place" },
    ],
    book: STARTER_BOOK,
    page: 12,
  },
  disorders: {
    name: "Disorders",
    description: "Scars. Lasting harm to your Agent's mind.",
    linesTitle: WORKS,
    lines: [
      { what: "Gained", how: "when SAN reaches the Breaking Point, in place of a motivation" },
      { what: "Flares up", how: "when a SAN roll fails after losing SAN or facing a trigger" },
    ],
    book: STARTER_BOOK,
    page: 37,
  },
  acute: {
    name: "Acute Episode",
    description: "A disorder taking hold. It lasts until the source of the stress is gone.",
    linesTitle: WORKS,
    lines: [
      { what: "Check the box", how: "while the episode lasts" },
      { what: "Active effects", how: "the ones on the disorder only apply while it is checked" },
      { what: "Fighting it", how: "costs 1D4 WP and as much from a Bond, then takes a SAN roll" },
    ],
    book: STARTER_BOOK,
    page: 38,
  },
  landscapes: {
    name: "Impossible Landscapes",
    aboutTitle: DOES,
    description: "Opens the extra fields for this campaign: Gift, Insight, Corruption and the Yellow Sign.",
    linesTitle: WORKS,
    lines: [{ what: "Who sees it", how: "only the Handler" }],
  },
};

export const EQUIPMENT_TAB_TEXT = {
  equipped: {
    name: "Equipped",
    description: "Ready to use. What your Agent is wearing or has at hand.",
    linesTitle: WORKS,
    lines: [
      { what: "Change it", how: "click the checkmark" },
      { what: "Active effects", how: "the ones on an item only apply while it is equipped" },
    ],
  },
  studyTime: {
    name: "Study Time",
    description: "How long your Agent needs to learn what the tome or ritual holds.",
    linesTitle: WORKS,
    lines: [
      { what: "???", how: "the Handler has not revealed the item yet" },
      { what: "Read or change it", how: "click the item's name" },
    ],
  },
  ritual: {
    name: "Activate Ritual",
    aboutTitle: DOES,
    description: "Rolls to see whether your Agent can make a ritual work.",
    linesTitle: WORKS,
    lines: [
      { what: "The chance", how: "99 minus current SAN, so it grows as SAN falls" },
      { what: "The price", how: "is not taken automatically. Open the ritual to read it" },
    ],
  },
  hiddenItem: {
    name: "Hidden Item",
    description: "A secret. Players see ??? instead of its name and study time.",
    linesTitle: WORKS,
    lines: [
      { what: "Players still see", how: "its picture" },
      { what: "Reveal it", how: "open the item and click the eye" },
    ],
  },
};

// A weapon's own tooltip has no text here. It is made from the weapon by prepareWeaponTooltip
// in scripts/agent-sheet.js.
export const COMBAT_TAB_TEXT = {
  weaponSkill: {
    name: "Skill",
    description: "Aim. The chance to hit with the weapon.",
    linesTitle: WORKS,
    lines: [
      { what: "Comes from", how: "the skill the weapon uses, plus any modifiers" },
      { what: "Attack", how: "click the weapon's picture" },
    ],
    book: STARTER_BOOK,
    page: 33,
  },
  damage: {
    name: "Damage",
    description: "Harm. The dice to roll for how many HP a hit takes.",
    linesTitle: WORKS,
    lines: [
      { what: "Roll it", how: "click the dice in this column" },
      { what: "Melee and unarmed", how: "any bonus or penalty from STR is already included" },
      { what: "Armor", how: "lowers the damage by its rating" },
    ],
    book: STARTER_BOOK,
    page: 34,
  },
  lethality: {
    name: "Lethality",
    description: "Overkill. The chance that a hit takes the target straight to 0 HP.",
    linesTitle: WORKS,
    lines: [
      { what: "Roll it", how: "click the percentage in this column" },
      { what: "Success", how: "0 HP, and armor does not help" },
      { what: "Failure", how: "add the two dice of the roll together as damage, counting 0 as 10" },
      { what: "Cover", how: "makes the roll fail" },
    ],
    book: STARTER_BOOK,
    page: 35,
  },
  armorPiercing: {
    name: "Armor Piercing",
    description: "Punch. How well the weapon gets through armor.",
    linesTitle: WORKS,
    lines: [{ what: "Against armor", how: "lowers the armor's rating by this much for the attack" }],
    book: STARTER_BOOK,
    page: 35,
  },
  ammo: {
    name: "Ammo",
    description: "What is left to fire. Type a number or a note, such as 2x15.",
    linesTitle: WORKS,
    lines: [{ what: "After an attack", how: "lower it yourself. Rolling does not change it" }],
  },
  rating: {
    name: "Armor Rating",
    description: "Protection. How much damage the armor takes off each hit.",
    linesTitle: WORKS,
    lines: [
      { what: "Counts", how: "only while the armor is equipped" },
      { what: "Does not stop", how: "a called shot or a successful Lethality roll" },
    ],
    book: STARTER_BOOK,
    page: 35,
  },
  wounds: {
    name: "Wounds",
    description: "Injuries worth remembering. Write what happened to your Agent and where.",
    linesTitle: WORKS,
    lines: [
      { what: "At 2 HP or less", how: "a failed CON roll means lasting harm to a statistic" },
      { what: "After First Aid", how: "only Medicine, Surgery or long rest can heal more" },
    ],
    book: STARTER_BOOK,
    page: 35,
  },
  firstAid: {
    name: "First Aid",
    aboutTitle: DOES,
    description: "Patches up a fresh injury. Anyone with the skill can give it.",
    linesTitle: WORKS,
    lines: [
      { what: "Success", how: "restores 1D4 HP" },
      { what: "One attempt", how: "whether it works or not, until your Agent takes new damage" },
    ],
    // Shown only after an attempt.
    note: "Already attempted. After a new injury, clear the checkbox to allow another.",
    book: STARTER_BOOK,
    page: 35,
  },
};
