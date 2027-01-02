// Statistics, HP, WP and SAN, and resting.
import { catchRolls, expect, getBox, openTab, openWindow, readAgent, setDice, settle, takeLog, test, updateAgent } from "./helpers.mjs";

const value = (page, attribute) => page.locator(`.form104-current[data-attribute=${attribute}]`);

test("left-click raises HP, WP and SAN, and right-click lowers them", async ({ openSheet }) => {
  const page = await openSheet();
  await value(page, "sanity").click();
  await expect(value(page, "sanity")).toHaveText("39");
  await value(page, "wp").click({ button: "right" });
  await expect(value(page, "wp")).toHaveText("9");
  await value(page, "wp").click({ button: "middle" });
  await settle(page);
  expect(await readAgent(page, "system.wp.value")).toBe(9);
});

test("fast clicks all count, and stop at 0 and the maximum", async ({ openSheet }) => {
  const page = await openSheet();
  // Saving takes a moment in Foundry, which is when clicks could get lost.
  await page.evaluate(() => {
    const save = actor.update;
    actor.update = (changes) => whileBusy(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return save(changes);
    });
  });
  const { x, y, width, height } = await value(page, "health").boundingBox();
  const click = async (times, button) => {
    for (let i = 0; i < times; i += 1) await page.mouse.click(x + width / 2, y + height / 2, { button });
    await settle(page);
    return readAgent(page, "system.health.value");
  };
  expect(await click(7, "right")).toBe(3);
  expect(await click(5, "right")).toBe(0);
  expect(await click(14, "left")).toBe(11);
});

test("clicking a statistic rolls it", async ({ openSheet }) => {
  const page = await openSheet();
  await catchRolls(page);
  await page.locator(".form104-statistics .form104-current").first().click();
  expect(await takeLog(page)).toContain("would roll stat str");
});

test("the statistics window saves only what changed", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openWindow(page, "[data-action=form104EditStatistics]");
  await window.locator('[name="system.statistics.str.value"]').fill("14");
  await page.keyboard.press("Tab");
  await expect(page.locator(".form104-statistics .form104-current").first()).toHaveText("14");
  expect(await page.evaluate(() => actor.updates)).toEqual([{ "system.statistics.str.value": 14 }]);
});

test("the attributes window keeps values between 0 and the maximum", async ({ openSheet }) => {
  const page = await openSheet();
  const window = await openWindow(page, "[data-action=form104EditAttributes]");
  const type = async (attribute, text) => {
    const field = window.locator(`[name="system.${attribute}.value"]`);
    await field.fill(text);
    await page.keyboard.press("Tab");
    await settle(page);
    return readAgent(page, `system.${attribute}.value`);
  };
  expect(await type("health", "99")).toBe(11);
  expect(await type("health", "-4")).toBe(0);
  expect(await type("sanity", "30")).toBe(30);
  expect(await type("wp", "")).toBe(10); // Empty changes nothing, and the old value comes back.
  await expect(window.locator('[name="system.wp.value"]')).toHaveValue("10");
});

test("a player does not see Sanity when Delta Green's setting hides it", async ({ openSheet }) => {
  const page = await openSheet({ player: true, settings: { keepSanityPrivate: true } });
  await expect(value(page, "sanity")).toHaveCount(0);
  await expect(page.locator(".form104-attributes-grid")).toContainText("???");
  const window = await openWindow(page, "[data-action=form104EditAttributes]");
  await expect(window.locator("input")).toHaveCount(2); // HP and WP.
});

test("someone who can only look can't change a value", async ({ openSheet }) => {
  const page = await openSheet({ editable: false });
  await value(page, "health").click();
  await settle(page);
  expect(await page.evaluate(() => actor.updates)).toEqual([]);
  await expect(page.locator("[data-action=form104EditAttributes], [data-action=form104EditStatistics]")).toHaveCount(0);
});

// ---- Rest and exhaustion ----

const OPEN_REST = "[data-action=form104OpenRest]";

test("a normal rest regains 1D6 WP", async ({ openSheet }) => {
  const page = await openSheet();
  await setDice(page, 2);
  const window = await openWindow(page, OPEN_REST);
  await window.locator("[data-action=form104Rest]").click();
  await expect(page.locator(".form104-editor")).toHaveCount(0);
  await settle(page);
  expect(await readAgent(page, "system.wp.value")).toBe(12);
});

test("stimulants only work while exhausted, and last as long as the roll", async ({ openSheet }) => {
  const rested = await openSheet();
  let window = await openWindow(rested, OPEN_REST);
  await window.locator('[data-formula="1d6"]').click({ force: true });
  expect((await takeLog(rested)).join()).not.toContain("rolled");

  const page = await openSheet({ exhausted: true });
  for (const [formula, hours] of [["1d6", 4], ["2d6", 9]]) {
    await setDice(page, hours);
    window = await openWindow(page, OPEN_REST);
    await window.locator(`[data-formula="${formula}"]`).click();
    await expect(page.locator(".form104-editor")).toHaveCount(0);
    const lines = (await takeLog(page)).join("\n");
    expect(lines).toContain(`rolled ${formula.toUpperCase()}`);
    expect(lines).toMatch(new RegExp(`effect: .* for ${hours} hours`));
  }
});

test("the exhaustion penalty and Suppressed can be changed", async ({ openSheet }) => {
  const page = await openSheet();
  await expect(page.locator(".form104-penalty")).toHaveCount(0);
  await updateAgent(page, { "system.physical.exhausted": true });
  await expect(page.locator(".form104-penalty")).toHaveValue("-20");
  await page.fill(".form104-penalty", "-40");
  await page.keyboard.press("Tab");
  await settle(page);
  expect(await readAgent(page, "system.physical.exhaustedPenalty")).toBe(-40);
  await page.getByText("Suppressed", { exact: true }).click();
  await settle(page);
  expect(await readAgent(page, "system.physical.suppressExhaustion")).toBe(true);
});

test("someone who can only look can't rest or exhaust the Agent", async ({ openSheet }) => {
  const page = await openSheet({ editable: false, exhausted: true });
  await expect(page.locator(`${OPEN_REST}, [data-action=exhaustAgent]`)).toHaveCount(0);
  await expect(page.locator(".form104-penalty")).toBeDisabled();
});

test("the Exhausted and Suppressed switches follow the Agent, and nothing moves", async ({ openSheet }) => {
  const page = await openSheet();
  const exhausted = page.getByRole("switch", { name: "Exhausted" });
  const suppressed = page.getByRole("switch", { name: "Suppressed" });
  const before = await getBox(page, "label.form104-switch-button");
  await expect(exhausted).not.toBeChecked();
  await expect(suppressed).toBeDisabled();
  await updateAgent(page, { "system.physical.exhausted": true });
  await expect(exhausted).toBeChecked();
  await expect(suppressed).toBeEnabled();
  expect(await getBox(page, "label.form104-switch-button")).toEqual(before);

  // The row ends level with the boxes above it, and the penalty stays clear of the switch.
  const row = await getBox(page, ".form104-condition");
  expect(before.right).toBeLessThanOrEqual(row.right);
  const penalty = await getBox(page, ".form104-penalty");
  expect(penalty.right).toBeLessThanOrEqual((await getBox(page, "[data-action=exhaustAgent] .form104-switch")).left);

  // The keyboard works as on any checkbox.
  await suppressed.press("Space");
  await settle(page);
  expect(await readAgent(page, "system.physical.suppressExhaustion")).toBe(true);
});

test("values use the font for numbers, and Adapted is red at the right edge", async ({ openSheet }) => {
  const page = await openSheet({ exhausted: true });
  const style = (selector, name) =>
    page.locator(selector).first().evaluate((element, name) => getComputedStyle(element)[name], name);
  for (const selector of [
    ".form104-statistics .form104-current", ".form104-attributes .form104-current", ".max-resource-value",
    ".form104-breaking-point input", ".form104-skill-value", ".form104-bond-score", ".form104-weapon-row a",
    ".form104-ammo", ".form104-armor-row .form104-number", ".form104-penalty",
  ]) {
    expect(await style(selector, "fontFamily"), selector).toContain("monospace");
  }
  expect(await style(".form104-skill-name", "fontFamily")).not.toContain("monospace");
  expect(await style(".adapted-label", "backgroundColor")).toBe("rgb(117, 0, 0)");
  const box = await getBox(page, ".form104-adaptations");
  expect(box.right - (await getBox(page, ".adapted-label")).right).toBe(13); // 12 and the border.
});

test("checkboxes are green on the sheet and in its windows", async ({ openSheet }) => {
  const page = await openSheet({ landscapes: true });
  await updateAgent(page, { "system.physical.firstAidAttempted": true, "system.corruption.haveSeenTheYellowSign": true });
  const isGreen = (checkbox) => expect(checkbox).toHaveCSS("background-color", "rgb(121, 163, 62)");
  await isGreen(page.getByLabel("Violence 1"));
  await expect(page.getByLabel("Helplessness 3")).toHaveCSS("background-color", "rgb(43, 43, 43)");
  await openTab(page, "combat");
  await isGreen(page.getByLabel("First Aid was attempted"));
  await openTab(page, "personal");
  const window = await openWindow(page, "[data-action=form104OpenLandscapes]");
  await isGreen(window.locator("input[type=checkbox]").first());
});
