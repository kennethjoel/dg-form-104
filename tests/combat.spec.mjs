// The Combat tab, and First Aid.
import { catchRolls, expect, openTab, openWindow, readAgent, readItem, setDice, settle, takeLog, test, texts, updateAgent } from "./helpers.mjs";

const weaponRow = (page, id) => page.locator(`li.form104-weapon-row[data-item-id="${id}"]`);

test("shows weapons, armor and wounds in place of statistics and adaptations", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "combat");
  await expect(page.locator("li.form104-weapon-row")).toHaveCount(4);
  await expect(page.locator("li.form104-armor-row")).toHaveCount(2);
  await expect(page.locator(".form104-wounds")).toBeVisible();
  await expect(page.locator(".form104-statistics")).toBeHidden();
  await expect(page.locator(".form104-adaptations")).toBeHidden();

  for (const tab of ["skills", "motivations", "gear"]) {
    await openTab(page, tab);
    await expect(page.locator(".form104-wounds")).toBeHidden();
    await expect(page.locator(".form104-weapons")).toBeHidden();
  }
});

test("a weapon rolls its attack, damage or lethality", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "combat");
  await expect(weaponRow(page, "rifle")).toContainText("1D12");
  await expect(weaponRow(page, "rifle")).toContainText("10%");
  await catchRolls(page);
  const links = weaponRow(page, "rifle").locator("a[data-action=roll]");
  await expect(links).toHaveCount(3);
  for (const [index, roll] of ["weapon", "damage", "lethality"].entries()) {
    await links.nth(index).click();
    expect((await takeLog(page)).join()).toMatch(new RegExp(`would roll ${roll}.* rifle`));
  }
});

test("ammo, wounds and equipped armor are saved", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "combat");
  await weaponRow(page, "pistol").locator("input").fill("19");
  await page.keyboard.press("Tab");
  await settle(page);
  expect((await readItem(page, "pistol")).ammo).toBe("19");

  await page.locator("li.form104-armor-row").nth(1).locator(".form104-equipped").click();
  await expect(page.locator(".form104-armor .form104-unequipped")).toHaveCount(0);

  await page.fill(".form104-wounds textarea", "Broken leg");
  await page.keyboard.press("Tab");
  await settle(page);
  expect(await readAgent(page, "system.physical.wounds")).toBe("Broken leg");
});

test("the pencils open a window for weapons and one for armor", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "combat");
  const weapons = await openWindow(page, "[data-item-type=weapon][data-action=form104EditItems]");
  await weapons.locator("[data-action-type=delete]").last().click();
  await expect(page.locator("li.form104-weapon-row")).toHaveCount(3);
  await expect(weapons.locator(".form104-editor-row")).toHaveCount(3);
  await weapons.locator(".fa-xmark").click();
  const armor = await openWindow(page, "[data-item-type=armor][data-action=form104EditItems]");
  await expect(armor.locator(".form104-editor-row")).toHaveCount(2);
});

test("shows a message without weapons, and nothing to click for someone who can only look", async ({ openSheet }) => {
  const empty = await openSheet({ noItems: true });
  await openTab(empty, "combat");
  await expect(empty.getByText("No weapons yet.")).toBeVisible();

  const page = await openSheet({ editable: false });
  await openTab(page, "combat");
  await expect(page.locator(".form104-equipped[data-action], [data-action=form104EditItems]")).toHaveCount(0);
  await expect(page.locator(".form104-ammo").first()).toBeDisabled();
});

// ---- First Aid ----

// Opens the window for an Agent with First Aid at 40%. Dr. Ames, another player's Agent, has
// 70% and a penalty of 20%.
async function openFirstAid(page, { hp = 5, isAmesOurs = false } = {}) {
  await page.evaluate((isOwner) => {
    const ames = {
      id: "ames",
      type: "agent",
      name: "Dr. <i>Ames</i>",
      hasPlayerOwner: true,
      isOwner,
      system: { ...actor.system, rollTarget: { allSkills: -20 }, skills: { first_aid: { proficiency: 70, failure: false } } },
      async update(changes) {
        if (!isOwner) throw new Error("A player can't change someone else's Agent.");
        log.push(`Ames saved ${JSON.stringify(changes)}`);
      },
    };
    game.actors.push(ames, { id: "npc", type: "npc", name: "NPC", hasPlayerOwner: false });
  }, isAmesOurs);
  await updateAgent(page, { "system.health.value": hp, "system.skills.first_aid.proficiency": 40 });
  await openTab(page, "combat");
  return openWindow(page, "[data-action=form104OpenFirstAid]");
}

async function applyFirstAid(page, window) {
  await takeLog(page);
  await window.locator("button[type=submit]").click();
  await expect(page.locator(".form104-editor")).toHaveCount(0);
  const lines = await takeLog(page);
  expect(await readAgent(page, "system.physical.firstAidAttempted")).toBe(true);
  return { hp: await readAgent(page, "system.health.value"), lines: lines.join("\n") };
}

test("First Aid: a success heals the roll, once for each injury", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openFirstAid(page);
  expect(await texts(window.locator("[name=healerId] option"))).toEqual(["Scoot", "Dr. <i>Ames</i>", "Someone else"]);
  await setDice(page, 35, 3);
  const { hp, lines } = await applyFirstAid(page, window);
  expect(hp).toBe(8);
  expect(lines).toContain("rolled 1D4");

  // It can't be tried again until the checkbox is cleared.
  await expect(page.locator("[data-action=form104OpenFirstAid]")).toHaveCount(0);
  await page.uncheck(".form104-first-aid input");
  await expect(page.locator("[data-action=form104OpenFirstAid]")).toHaveCount(1);
});

test("First Aid: a failure heals nothing", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openFirstAid(page);
  await setDice(page, 90);
  expect((await applyFirstAid(page, window)).hp).toBe(5);
});

test("First Aid: never heals above the maximum", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openFirstAid(page, { hp: 10 });
  await setDice(page, 21, 4);
  expect((await applyFirstAid(page, window)).hp).toBe(11);
});

test("First Aid: another Agent's skill, penalty and bonus count", async ({ openSheet }) => {
  // 70 - 20 + 20 = 70, so a 69 only succeeds if all three are used.
  const page = await openSheet();
  const window = await openFirstAid(page);
  await window.locator("[name=healerId]").selectOption("ames");
  await window.locator("[name=bonus]").fill("20");
  await updateAgent(page, {}); // A redraw keeps what was filled in.
  await expect(window.locator("[name=healerId]")).toHaveValue("ames");
  await expect(window.locator("[name=bonus]")).toHaveValue("20");
  await setDice(page, 69, 2);
  expect((await applyFirstAid(page, window)).hp).toBe(7);
});

test("First Aid: a failed roll marks the healer's skill only if we may change that Agent", async ({ openSheet }) => {
  const theirs = await openSheet();
  let window = await openFirstAid(theirs);
  await window.locator("[name=healerId]").selectOption("ames");
  await setDice(theirs, 51); // Just above 70 - 20.
  let result = await applyFirstAid(theirs, window);
  expect(result.hp).toBe(5);
  expect(result.lines).not.toContain("Ames saved");
  expect(result.lines).toContain("info: Dr. <i>Ames</i>'s player can mark First Aid");

  const ours = await openSheet();
  window = await openFirstAid(ours, { isAmesOurs: true });
  await window.locator("[name=healerId]").selectOption("ames");
  await setDice(ours, 100);
  result = await applyFirstAid(ours, window);
  expect(result.lines).toMatch(/Ames saved .*failure":true/);
});

test("First Aid: someone without a sheet needs a typed skill", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openFirstAid(page);
  await expect(window.locator("[name=otherSkill]")).toBeHidden();
  await window.locator("[name=healerId]").selectOption("other");
  await window.locator("button[type=submit]").click();
  expect((await takeLog(page)).join()).toContain("warning: Enter the First Aid skill");
  await window.locator("[name=otherSkill]").fill("60");
  await setDice(page, 60, 1);
  expect((await applyFirstAid(page, window)).hp).toBe(6);
});

for (const [hp, message] of [[0, "has 0 HP"], [11, "already has full HP"]]) {
  test(`First Aid: not possible at ${hp} HP`, async ({ openSheet }) => {
    const page = await openSheet();
    const window = await openFirstAid(page, { hp });
    await expect(window).toContainText(message);
    await expect(window.locator("button[type=submit]")).toHaveCount(0);
  });
}
