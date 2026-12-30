// The Bonds tab, and projecting Sanity loss onto a Bond.
import { expect, openTab, openWindow, readAgent, readItem, setDice, settle, takeLog, test, texts, updateAgent } from "./helpers.mjs";

const DAMAGED = "hasBeenDamagedSinceLastHomeScene";
const row = (page, name) => page.locator(".form104-bond-list .form104-skill", { hasText: name });

test("lists the Bonds and finds them by name", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "motivations");
  await expect(row(page, "Greg")).toContainText("Brother");
  await page.fill(".tab.motivations .form104-search input", "ma");
  expect(await texts(page.locator(".form104-bond-list .form104-skill:visible .form104-skill-name"))).toEqual(["Samantha", "Marlie"]);
});

test("a score stays between 0 and CHA", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "motivations");
  const score = row(page, "Frank").locator("input");
  const type = async (text) => {
    await score.fill(text);
    await page.keyboard.press("Tab");
    await settle(page);
    return (await readItem(page, "frank")).score;
  };
  expect(await type("7")).toBe(7);
  expect(await type("99")).toBe(10);
  expect(await type("")).toBe(10); // Empty changes nothing.
  await expect(score).toHaveValue("10");
  expect(await type("-5")).toBe(0);
  expect(await page.evaluate(() => actor.updates)).toEqual([]); // A Bond is saved by itself.
});

test("a Bond can be marked as damaged and opened", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "motivations");
  await row(page, "Greg").locator(".form104-mark").click();
  await expect(row(page, "Greg").locator(".form104-failed")).toHaveCount(1);
  expect((await readItem(page, "greg"))[DAMAGED]).toBe(true);
  await row(page, "Greg").locator(".form104-skill-name").click();
  expect(await takeLog(page)).toContain("opened Greg");
});

test("the window adds, deletes and repairs Bonds", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "motivations");
  const window = await openWindow(page, "[data-action=form104EditBonds]");
  const rows = page.locator(".form104-bond-list .form104-skill");
  await window.locator("[data-action-type=create]").click();
  await expect(rows).toHaveCount(7);
  await window.locator("[data-action-type=delete]").last().click();
  await expect(rows).toHaveCount(6);
  await window.locator("[data-action=clearBondDamage]").click();
  await expect(page.locator(".form104-bond-list .form104-failed")).toHaveCount(0);
});

test("shows a message without Bonds, and nothing to click for someone who can only look", async ({ openSheet }) => {
  const empty = await openSheet({ noItems: true });
  await openTab(empty, "motivations");
  await expect(empty.getByText("No Bonds yet.")).toBeVisible();

  const page = await openSheet({ editable: false });
  await openTab(page, "motivations");
  await expect(page.locator(".tab.motivations :is(a.form104-mark, [data-action^=form104])")).toHaveCount(0);
  await expect(page.locator(".form104-bond-score").first()).toBeDisabled();
  await expect(page.locator(".tab.motivations .form104-search input")).toBeEnabled();
});

// ---- Projecting ----

// Frank starts at 4. Each line is one roll, from what the Agent has to what should be left.
const PROJECTIONS = [
  { what: "a normal roll", die: 3, wp: 10, san: 38, lost: 5, after: { wp: 7, san: 41, bond: 1, isDamaged: true } },
  { what: "a roll above the Sanity lost", die: 4, wp: 10, san: 38, lost: 2, after: { wp: 6, san: 40, bond: 0, isDamaged: true } },
  { what: "a roll that takes the last WP", die: 3, wp: 3, san: 38, lost: 5, after: { wp: 0, san: 38, bond: 4, isDamaged: false } },
  { what: "a roll above the WP that is left", die: 4, wp: 2, san: 38, lost: 5, after: { wp: 0, san: 38, bond: 4, isDamaged: false } },
  { what: "a roll that leaves 1 WP", die: 1, wp: 2, san: 38, lost: 5, after: { wp: 1, san: 39, bond: 3, isDamaged: true } },
  { what: "SAN that would go over its maximum", die: 4, wp: 10, san: 97, lost: 5, after: { wp: 6, san: 99, bond: 0, isDamaged: true } },
];

for (const { what, die, wp, san, lost, after } of PROJECTIONS) {
  test(`projecting: ${what}`, async ({ openSheet }) => {
    const page = await openSheet();
    await updateAgent(page, { "system.wp.value": wp, "system.sanity.value": san });
    await openTab(page, "motivations");
    const window = await openWindow(page, ".form104-project");
    await window.locator("[name=bondId]").selectOption("frank");
    await window.locator("[name=sanityLost]").fill(String(lost));
    await setDice(page, die);
    await takeLog(page);
    await window.locator("button[type=submit]").click();
    await expect(page.locator(".form104-editor")).toHaveCount(0);

    const lines = await takeLog(page);
    expect(lines.filter((line) => line.startsWith("rolled"))).toEqual(["rolled 1D4"]);
    expect(lines.filter((line) => line.startsWith("chat"))).toHaveLength(1);
    const bond = await readItem(page, "frank");
    expect({
      wp: await readAgent(page, "system.wp.value"),
      san: await readAgent(page, "system.sanity.value"),
      bond: bond.score,
      isDamaged: bond[DAMAGED],
    }).toEqual(after);
  });
}

test("projecting: only Bonds above 0, and a redraw keeps what was filled in", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "motivations");
  const window = await openWindow(page, ".form104-project");
  expect((await texts(window.locator("[name=bondId] option"))).join()).not.toContain("Aunt");
  await window.locator("[name=bondId]").selectOption("frank");
  await window.locator("[name=sanityLost]").fill("5");
  await updateAgent(page, {});
  await expect(window.locator("[name=bondId]")).toHaveValue("frank");
  await expect(window.locator("[name=sanityLost]")).toHaveValue("5");
});
