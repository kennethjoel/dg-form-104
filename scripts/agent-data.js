// Names and small helpers that both the Agent sheet and its small windows use.

import { getDisorderLabel } from "./delta-green.js";

export const MODULE_ID = "dg-form-104";
export const TEMPLATES = `modules/${MODULE_ID}/templates`;

// The kinds of items a pencil can open a window for. "list" is where Delta Green's sheet puts
// the sorted items on the Agent. "hasPack" means that Delta Green has a list to pick from.
export const ITEM_KINDS = {
  weapon: { label: "Weapons", list: "weapons", hasPack: true },
  armor: { label: "Armor", list: "armor", hasPack: true },
  gear: { label: "Gear", list: "gear" },
  tome: { label: "Tomes", list: "tomes" },
  ritual: { label: "Rituals", list: "rituals" },
};

// One kind of item on an Agent, ready for a template. Until the Handler reveals a tome or
// ritual, players see "???" instead of its name and study time, as in Delta Green.
export function readItems(actor, type) {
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

// Splits an Agent's motivations and disorders into two lists. Delta Green stores both in the
// same item: a disorder is written on the motivation that it replaced, which is then crossed
// out. A disorder that replaced nothing carries our own mark ("flag"), so that it does not
// show up as a motivation too.
export function readPsychology(actor) {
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
