// Everything this module borrows from Delta Green's own code, in one place.
//
// Delta Green does not offer these to modules, so they are imported by file path. If a Delta
// Green update moves or renames one, the Agent sheet stops loading and Agents fall back to
// Delta Green's original sheet. The browser's console (F12) then names the file or function
// that is missing, and this is the only file to correct. Our other scripts import from here.

// Where its templates are. Two are still shown on our sheet. Their full paths are also in
// templates/header.hbs and templates/body.hbs, because a template can't read this file.
export const DG_TEMPLATES = "systems/deltagreen/templates/actor";

// The Agent sheet that ours builds on.
export { default as DGAgentSheet } from "../../../systems/deltagreen/module/sheets/agent-sheet.js";

// Settings and labels.
export { default as DG } from "../../../systems/deltagreen/module/config/index.js";
export { DISORDER_OPTIONS, getDisorderLabel } from "../../../systems/deltagreen/module/profession/disorders.js";

// Rolls and what changes them.
export { createDGRollFromDataset } from "../../../systems/deltagreen/module/roll/roll.js";
export { default as appendMeleeDamageBonus } from "../../../systems/deltagreen/module/roll/melee-damage.js";
export { collectRollTargetContributions } from "../../../systems/deltagreen/module/utils/roll-target-tooltip.js";
export { applyStimulantEffect } from "../../../systems/deltagreen/module/active-effect/runtime/stimulant-effect.js";

// Chat messages.
export { createDGRollChatMessage } from "../../../systems/deltagreen/module/chat/dg-chat-card.js";
export {
  default as createAgentResourceChatMessage,
  buildWillpowerChangeSpan,
} from "../../../systems/deltagreen/module/chat/resource-chat.js";

// Character creation, for the random Agents.
export {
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
