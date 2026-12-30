// What all windows share: tabs, titles, sizes, where things line up, and the themes.
import { expect, getBox, openTab, openWindow, settle, TABS, TABS_WITH_COLUMNS, test, texts, updateAgent } from "./helpers.mjs";

const SHEET = ".form104-sheet";
const WINDOW_WIDTH = 920;

// Drags the window to a size, and returns the size it really gets.
const resize = (page, width, height) =>
  page.locator(SHEET).evaluate((element, [width, height]) => {
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    return [element.offsetWidth, element.offsetHeight];
  }, [width, height]);

test("the tabs are in our order", async ({ openSheet }) => {
  const page = await openSheet();
  expect(await texts(page.locator("nav.sheet-tabs a"))).toEqual(["Skills", "Bonds", "Combat", "Equipment", "Personal", "Effects"]);
  for (const tab of TABS) {
    await openTab(page, tab);
    await expect(page.locator(".tab.active:visible")).toHaveCount(1);
  }
});

test("the width is locked, and the height has a minimum but no maximum", async ({ openSheet }) => {
  const page = await openSheet();
  const [, lowest] = await resize(page, WINDOW_WIDTH, 100);
  expect(lowest).toBeGreaterThan(350);
  for (const tab of TABS) {
    await openTab(page, tab);
    expect(await resize(page, 1100, 700), tab).toEqual([WINDOW_WIDTH, 700]);
    expect(await resize(page, 600, 200), tab).toEqual([WINDOW_WIDTH, lowest]);
  }
  await updateAgent(page, {});
  expect(await resize(page, 600, 200)).toEqual([WINDOW_WIDTH, lowest]);

  // Foundry shrinks a minimized window to its title bar.
  for (const state of ["minimizing", "minimized", "maximizing"]) {
    await page.locator(SHEET).evaluate((element, state) => element.classList.add(state), state);
    expect(await resize(page, 200, 40), state).toEqual([200, 40]);
    await page.locator(SHEET).evaluate((element, state) => element.classList.remove(state), state);
  }
});

test("the lowest height is kept after a reset and after closing and opening", async ({ openSheet }) => {
  const page = await openSheet();
  const [, lowest] = await resize(page, WINDOW_WIDTH, 100);
  await resize(page, WINDOW_WIDTH, 700);
  await page.evaluate(() => actor.sheet.resetPosition());
  await page.waitForFunction(() => actor.sheet.isFitted);
  expect((await page.locator(SHEET).evaluate((element) => element.offsetHeight))).toBe(lowest);

  await page.evaluate(async () => {
    await actor.sheet.close();
    await actor.sheet.render();
  });
  expect(await resize(page, WINDOW_WIDTH, 100)).toEqual([WINDOW_WIDTH, lowest]);
});

test("everything fits at the lowest height, and nothing is wider than the window", async ({ openSheet }) => {
  const page = await openSheet({ exhausted: true, unnatural: true });
  for (const tab of TABS_WITH_COLUMNS) {
    await openTab(page, tab);
    const tooMuch = await page.locator(".form104-main").evaluate((element) => [
      element.scrollHeight - element.clientHeight,
      element.scrollWidth - element.clientWidth,
    ]);
    expect(tooMuch, tab).toEqual([0, 0]);
  }
});

test("the boxes line up, and nothing jumps when another tab opens", async ({ openSheet }) => {
  const page = await openSheet();
  const statistics = await getBox(page, ".form104-statistics-grid");
  const attributes = await getBox(page, ".form104-attributes-body");
  const list = await getBox(page, ".tab.skills .form104-skills");
  const tools = await getBox(page, ".tab.skills .form104-training-tools");
  const adaptations = await getBox(page, ".form104-adaptations");
  const buttons = await getBox(page, ".form104-condition");
  expect([attributes.top, attributes.bottom]).toEqual([statistics.top, statistics.bottom]);
  expect([list.top, list.bottom]).toEqual([statistics.top, statistics.bottom]);
  expect([buttons.top, buttons.left, buttons.right]).toEqual([tools.top, attributes.left, attributes.right]);

  await openTab(page, "motivations");
  expect(await getBox(page, ".tab.motivations .form104-skills")).toEqual(list);
  expect(await getBox(page, ".form104-statistics-grid")).toEqual(statistics);
  await openTab(page, "combat");
  expect(await getBox(page, ".form104-weapons .form104-skills")).toEqual(statistics);
  expect(await getBox(page, ".form104-wounds")).toEqual(adaptations);
  expect(await getBox(page, ".form104-armor .form104-skills")).toEqual(list);
  expect(await getBox(page, ".form104-first-aid")).toEqual(tools);
  await openTab(page, "gear");
  expect(await getBox(page, ".form104-gear .form104-skills")).toEqual(list);
  expect(await getBox(page, ".form104-gear-tools")).toEqual(tools);
  expect(await getBox(page, ".form104-condition")).toEqual(buttons);
});

// ---- The small windows ----

const pencil = (type) => `[data-item-type=${type}][data-action=form104EditItems]`;
const SMALL_WINDOWS = [
  ["skills", "[data-action=form104EditAttributes]", "Attributes", 320],
  ["skills", "[data-action=form104EditStatistics]", "Statistics", 320],
  ["skills", "[data-action=form104EditSkills]", "Training & Custom Skills", 460],
  ["skills", "[data-action=form104OpenRest]", "Rest", 460],
  ["motivations", "[data-action=form104EditBonds]", "Bonds", 460],
  ["motivations", "[data-action=form104OpenProject]", "Project Sanity Loss", 400],
  ["combat", pencil("weapon"), "Weapons", 460],
  ["combat", pencil("armor"), "Armor", 460],
  ["combat", "[data-action=form104OpenFirstAid]", "First Aid", 400],
  ["gear", pencil("gear"), "Gear", 460],
  ["gear", pencil("unnatural"), "Tomes and Rituals", 460],
  ["personal", "[data-action=form104EditPsychology]", "Psychology", 460],
  ["personal", "[data-action=form104OpenLandscapes]", "Impossible Landscapes", 400],
];

for (const [tab, button, title, width] of SMALL_WINDOWS) {
  test(`the window "${title}" opens once and follows the theme`, async ({ openSheet }) => {
    const page = await openSheet({ unnatural: true, landscapes: true });
    await openTab(page, tab);
    const window = await openWindow(page, button);
    await page.locator(button).dispatchEvent("click"); // Again, even though the window covers it.
    await settle(page);
    await expect(window).toHaveCount(1);
    await expect(window.locator(".window-title")).toHaveText(`${title}: Scoot`);
    expect((await window.boundingBox()).width).toBe(width);

    await expect(window).toHaveClass(/theme-dark/);
    await expect(window.locator(".form104-toggle")).toHaveCount(1);
    await window.locator(".form104-toggle").click();
    await expect(window).toHaveClass(/theme-light/);
    await expect(page.locator(SHEET)).toHaveClass(/theme-light/);
  });
}
