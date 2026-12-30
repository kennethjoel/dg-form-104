// The random Agent generator. An existing character must never be at risk.
import { expect, openWindow, readAgent, settle, test, texts, updateAgent } from "./helpers.mjs";

const BUTTON = ".form104-open-random";
const USE = "[data-action=form104UseAgent]";

// What the window suggests, one text for each part.
async function readSuggestion(window) {
  const read = async (selector) => (await texts(window.locator(selector))).join(" | ");
  return {
    name: await read('.form104-editor-row:has([data-part="name"]) span:not(.form104-editor-name)'),
    profession: await read('.form104-editor-row:has([data-part="profession"]) span:not(.form104-editor-name)'),
    statistics: await read(".form104-random-value"),
    skills: await read(".form104-random-skills > div"),
    bonds: await read(".form104-editor-row small"),
  };
}

const readStored = (page) => page.evaluate(() => JSON.stringify([actor.name, actor._source.system, actor.items]));

test("the button only shows while nothing is filled in", async ({ openSheet }) => {
  const page = await openSheet({ blank: true });
  await expect(page.locator(BUTTON)).toHaveCount(1);
  for (const [path, filled, empty] of [
    ["system.statistics.str.value", 11, 10],
    ["system.skills.history.proficiency", 30, 10],
    ["system.biography.profession", "Cook", ""],
    ["system.typedSkills", { art: { group: "Art", label: "Painting", proficiency: 10 } }, {}],
  ]) {
    await updateAgent(page, { [path]: filled });
    await expect(page.locator(BUTTON), path).toHaveCount(0);
    await updateAgent(page, { [path]: empty });
    await expect(page.locator(BUTTON), path).toHaveCount(1);
  }
  for (const type of ["bond", "profession"]) {
    const id = await page.evaluate(async (type) => (await actor.createEmbeddedDocuments("Item", [{ type, name: "Test" }]))[0].id, type);
    await expect(page.locator(BUTTON), type).toHaveCount(0);
    await page.evaluate((id) => actor.items.get(id).delete(), id);
    await expect(page.locator(BUTTON), type).toHaveCount(1);
  }
  const filledIn = await openSheet();
  await expect(filledIn.locator(BUTTON)).toHaveCount(0);
  const viewer = await openSheet({ blank: true, editable: false });
  await expect(viewer.locator(BUTTON)).toHaveCount(0);
});

test("a reroll changes only its own part, and nothing is saved yet", async ({ openSheet }) => {
  const page = await openSheet({ blank: true });
  const stored = await readStored(page);
  const window = await openWindow(page, BUTTON);

  // Which parts have to stay the same. A new profession brings new skills and Bonds.
  const KEPT = {
    profession: ["name", "statistics"],
    statistics: ["name", "profession", "skills", "bonds"],
    name: ["profession", "statistics", "skills", "bonds"],
    skills: ["name", "profession", "statistics", "bonds"],
    bonds: ["name", "profession", "statistics", "skills"],
  };
  for (const [part, kept] of Object.entries(KEPT)) {
    const before = await readSuggestion(window);
    // By chance a reroll can give the same again, so it gets a few tries.
    await expect(async () => {
      await window.locator(`[data-part=${part}]`).click();
      await settle(page);
      expect((await readSuggestion(window))[part]).not.toBe(before[part]);
    }).toPass({ timeout: 5000 });
    const after = await readSuggestion(window);
    for (const other of kept) expect(after[other], `${other} after rerolling ${part}`).toBe(before[other]);
  }
  expect(await readStored(page)).toBe(stored);
});

test("an Agent that was filled in meanwhile is refused", async ({ openSheet }) => {
  const page = await openSheet({ blank: true });
  const window = await openWindow(page, BUTTON);
  // Changed without a redraw, so the window still shows its suggestion.
  await page.evaluate(() => { actor._source.system.statistics.str.value = 12; });
  await window.locator(USE).click();
  await expect(window).toContainText("already been filled in");
  await settle(page);
  expect(await page.evaluate(() => [actor.name, actor.items.length, actor.updates.length])).toEqual(["New Agent", 0, 0]);
});

test("what was suggested is what gets saved, once", async ({ openSheet }) => {
  const page = await openSheet({ blank: true });
  const window = await openWindow(page, BUTTON);
  const suggestion = await readSuggestion(window);
  await window.locator(USE).evaluate((button) => {
    button.click();
    button.click(); // A double click.
  });
  await expect(page.locator(".form104-editor")).toHaveCount(0);
  await settle(page);
  await expect(page.locator(BUTTON)).toHaveCount(0);

  const system = await readAgent(page, "_source.system");
  const statistics = Object.values(system.statistics).map(({ value }) => value);
  const [str, con, , , pow, cha] = statistics;
  const hp = Math.ceil((str + con) / 2);
  expect(suggestion.statistics).toBe([...statistics, hp, pow, pow * 5, pow * 4].join(" | "));
  expect(await readAgent(page, "name")).toBe(suggestion.name);
  expect(await readAgent(page, "prototypeToken.name")).toBe(suggestion.name);
  expect(system.biography.profession).toBe(suggestion.profession);
  expect(system.health).toMatchObject({ value: hp, max: hp });
  expect(system.wp.value).toBe(pow);
  expect(system.sanity).toMatchObject({ value: pow * 5, currentBreakingPoint: pow * 4 });

  const items = await page.evaluate(() => actor.items.map(({ type, system }) => ({ type, score: system.score, relationship: system.relationship })));
  const bonds = items.filter(({ type }) => type === "bond");
  expect(bonds.map(({ relationship }) => relationship).join(" | ")).toBe(suggestion.bonds);
  expect(bonds.every(({ score }) => score === cha)).toBe(true);
  expect(items.filter(({ type }) => type === "profession")).toHaveLength(1);
});

test("two thousand random Agents all follow the rules", async ({ openSheet }) => {
  const page = await openSheet({ blank: true });
  const { problems, professions } = await page.evaluate(async () => {
    const { rollAgent, listRaisedSkills } = await import("/modules/dg-form-104/scripts/random-agent.js");
    const problems = [];
    const professions = new Set();
    const hasRepeats = (list) => new Set(list).size !== list.length;
    for (let i = 0; i < 2000; i += 1) {
      const agent = await rollAgent();
      const { profession, skills, bonds, firstName } = agent;
      const relationships = bonds.map(({ relationship }) => relationship);
      const names = [firstName, ...bonds.map((bond) => bond.firstName)];
      professions.add(profession.name);
      // Delta Green checks the number of picks and the limit of 80% itself.
      problems.push(...skills.validationErrors, ...skills.capWarnings.map(String));
      if (hasRepeats(relationships) || hasRepeats(names)) problems.push(`Repeats: ${[...relationships, ...names]}`);
      if (relationships.includes("Spouse") && relationships.includes("Partner")) problems.push("A spouse and a partner");
      if (bonds.length !== profession.system.bonds) problems.push(`${profession.name} has ${bonds.length} Bonds`);
      for (const { label, value } of listRaisedSkills(agent)) {
        if (!(value > 0 && value <= 80) || /undefined|choose/i.test(label)) problems.push(`${label} ${value}`);
      }
    }
    return { problems: [...new Set(problems)].slice(0, 10), professions: professions.size };
  });
  expect(problems).toEqual([]);
  expect(professions).toBe(6);
});
