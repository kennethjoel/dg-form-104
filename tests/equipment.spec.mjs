// The Equipment tab: gear, tomes and rituals.
import { catchRolls, expect, openTab, openWindow, takeLog, test, texts } from "./helpers.mjs";

const SEARCH = ".form104-gear-tools input";
const gearRows = (page) => page.locator("li.form104-gear-row");

test("gear can be searched, equipped and opened", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "gear");
  await page.fill(SEARCH, "ph");
  expect(await texts(page.locator("li.form104-gear-row:visible"))).toEqual(["Burner Phone"]);
  await page.fill(SEARCH, "zzz");
  await expect(page.getByText("No matching gear.")).toBeVisible();
  await page.fill(SEARCH, "");
  await expect(page.getByText("No matching gear.")).toBeHidden();

  await gearRows(page).filter({ hasText: "Goggles" }).locator(".form104-equipped").click();
  await expect(page.locator(".form104-gear .form104-unequipped")).toHaveCount(0);
  await page.getByText("Flashlight").click();
  expect(await takeLog(page)).toContain("opened Flashlight");
});

for (const player of [false, true]) {
  test(`tomes replace statistics once the Agent has one, for ${player ? "a player" : "the Handler"}`, async ({ openSheet }) => {
    const page = await openSheet({ player });
    await openTab(page, "gear");
    await expect(page.locator(".form104-statistics")).toBeVisible();
    await expect(page.locator(".form104-luck")).toBeVisible();
    await expect(page.locator(".form104-unnatural")).toHaveCount(0);

    const window = await openWindow(page, ".form104-gear .fa-pencil");
    await window.locator("[data-item-type=gear]").click();
    await expect(gearRows(page)).toHaveCount(6);
    await window.locator("[data-item-type=tome]").click();
    await expect(page.locator(".form104-unnatural")).toBeVisible();
    await expect(page.locator(".form104-statistics")).toBeHidden();
    await expect(page.locator(".form104-luck")).toBeHidden();
    // A player can read the name of a tome that they added. The Handler's start hidden.
    expect(await page.evaluate(() => actor.itemTypes.tome[0].system.revealed)).toBe(player);
    await expect(page.locator(".form104-tome-list")).not.toContainText("???");
    await window.locator(".fa-xmark").click();

    const unnatural = await openWindow(page, ".form104-unnatural .fa-pencil");
    await unnatural.locator("[data-action-type=delete]").first().click();
    await expect(page.locator(".form104-unnatural")).toHaveCount(0);
    await expect(page.locator(".form104-statistics")).toBeVisible();
  });
}

test("the Handler sees secret tomes and rituals, marked with an eye", async ({ openSheet }) => {
  const page = await openSheet({ unnatural: true });
  await openTab(page, "gear");
  expect(await texts(page.locator(".form104-unnatural li a"))).toEqual(["Secret Tome", "The Call of Cthulhu", "Secret Rite"]);
  await expect(page.locator(".form104-unnatural .fa-eye-slash")).toHaveCount(2);
  await catchRolls(page);
  await page.click(".form104-ritual");
  expect(await takeLog(page)).toContain("would roll skill ritual");
});

test("players never get the name or study time of a secret one", async ({ openSheet }) => {
  const page = await openSheet({ unnatural: true, player: true });
  await openTab(page, "gear");
  expect(await texts(page.locator(".form104-unnatural li a"))).toEqual(["???", "The Call of Cthulhu", "???"]);
  await expect(page.getByText("3 weeks")).toBeVisible();
  await openWindow(page, ".form104-unnatural .fa-pencil");
  // Not even somewhere in the page where a curious player could find it.
  expect(await page.content()).not.toMatch(/Secret|Forty|2D6 days/);
});

test("shows a message without gear, and nothing to click for someone who can only look", async ({ openSheet }) => {
  const empty = await openSheet({ noItems: true });
  await openTab(empty, "gear");
  await expect(empty.getByText("No gear yet.")).toBeVisible();

  const page = await openSheet({ editable: false });
  await openTab(page, "gear");
  await expect(page.locator(".form104-gear :is(.fa-pencil, .form104-equipped[data-action])")).toHaveCount(0);
  await expect(page.locator(SEARCH)).toBeEnabled();
});
