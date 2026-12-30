// The Skills tab: the list, the search box, the red dots and hiding skills at 0.
import { catchRolls, expect, openTab, openWindow, readAgent, settle, takeLog, test, texts, updateAgent } from "./helpers.mjs";

const SEARCH = ".tab.skills .form104-search input";
const HIDE_ZERO = ".form104-hide-zero";
const visibleRows = (page) => page.locator(".tab.skills .form104-skill:visible");
const visibleNames = (page) => texts(visibleRows(page).locator(".form104-skill-name"));
const row = (page, name) => page.locator(".tab.skills .form104-skill", { hasText: name });

test("searching shows only the matching skills and saves nothing", async ({ openSheet }) => {
  const page = await openSheet();
  await page.fill(SEARCH, "medi");
  expect(await visibleNames(page)).toEqual(["Medicine"]);

  await page.press(SEARCH, "Enter");
  await page.press(SEARCH, "Tab");
  expect(await takeLog(page)).toEqual([]);
  expect(await page.evaluate(() => actor.updates)).toEqual([]);

  await page.fill(SEARCH, "zzz");
  await expect(page.getByText("No matching skills.")).toBeVisible();
});

test("a redraw keeps the search text and the scroll position", async ({ openSheet }) => {
  const page = await openSheet();
  const list = page.locator(".form104-skill-list").first();
  await list.evaluate((element) => { element.scrollTop = 300; });
  await updateAgent(page, {});
  expect(await list.evaluate((element) => element.scrollTop)).toBe(300);

  await page.fill(SEARCH, "medi");
  await updateAgent(page, {});
  await expect(page.locator(SEARCH)).toHaveValue("medi");
  expect(await visibleNames(page)).toEqual(["Medicine"]);
});

test("each tab remembers its own search", async ({ openSheet }) => {
  const page = await openSheet();
  await page.fill(SEARCH, "medi");
  await openTab(page, "motivations");
  await expect(page.locator(".tab.motivations .form104-search input")).toHaveValue("");
  await openTab(page, "skills");
  await expect(page.locator(SEARCH)).toHaveValue("medi");
});

test("clicking a name rolls, and typing in a value saves it", async ({ openSheet }) => {
  const page = await openSheet();
  await catchRolls(page);
  await row(page, "Accounting").locator(".form104-skill-name").click();
  expect(await takeLog(page)).toContain("would roll skill accounting");

  await row(page, "Accounting").locator("input").fill("45");
  await page.keyboard.press("Tab");
  await settle(page);
  expect(await readAgent(page, "system.skills.accounting.proficiency")).toBe(45);

  // Skills such as languages are stored somewhere else.
  await row(page, "Russian").locator("input").fill("35");
  await page.keyboard.press("Tab");
  await settle(page);
  expect(await readAgent(page, "system.typedSkills.russian.proficiency")).toBe(35);
});

test("clicking left of a skill adds and removes its red dot", async ({ openSheet }) => {
  const page = await openSheet();
  for (const [name, path] of [
    ["Accounting", "system.skills.accounting.failure"],
    ["Russian", "system.typedSkills.russian.failure"],
  ]) {
    for (const isMarked of [true, false]) {
      await row(page, name).locator(".form104-mark").click();
      await expect(row(page, name).locator(".form104-failed")).toHaveCount(isMarked ? 1 : 0);
      expect(await readAgent(page, path)).toBe(isMarked);
    }
  }
  // Unnatural never improves by failing, so it has nothing to click.
  await expect(row(page, "Unnatural").locator("a.form104-mark")).toHaveCount(0);
});

test("the dice glow only while a skill has a red dot", async ({ openSheet }) => {
  const page = await openSheet();
  await expect(page.locator(".form104-glow")).toHaveCount(1);
  await updateAgent(page, { "system.skills.alertness.failure": false });
  await expect(page.locator(".form104-glow")).toHaveCount(1);
  await updateAgent(page, { "system.skills.drive.failure": false });
  await expect(page.locator(".form104-glow")).toHaveCount(0);
});

test("skills at 0 can be hidden, but not when searched for or marked", async ({ openSheet }) => {
  const page = await openSheet();
  const total = await visibleRows(page).count();
  await page.click(HIDE_ZERO);
  await expect(row(page, "Law")).toBeHidden();
  await expect(row(page, "Accounting")).toBeVisible();
  await expect(row(page, "Lockpicking")).toBeVisible(); // Special training has no value of its own.

  await page.fill(SEARCH, "artill");
  expect(await visibleNames(page)).toEqual(["Artillery"]);
  await page.fill(SEARCH, "");
  await expect(row(page, "Artillery")).toBeHidden();

  await updateAgent(page, { "system.skills.law.failure": true });
  await expect(row(page, "Law")).toBeVisible();

  await page.click(HIDE_ZERO);
  await expect(visibleRows(page)).toHaveCount(total);
});

test("the pencil opens special training and custom skills", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openWindow(page, "[data-action=form104EditSkills]");
  await expect(window).toContainText("Lockpicking");
  await expect(window).toContainText("Russian");
});

test("someone who can only look can search but not change skills", async ({ openSheet }) => {
  const page = await openSheet({ editable: false });
  await expect(page.locator("a.form104-mark")).toHaveCount(0);
  await expect(page.locator(".form104-skill-value").first()).toBeDisabled();
  await page.fill(SEARCH, "medi");
  expect(await visibleNames(page)).toEqual(["Medicine"]);
});
