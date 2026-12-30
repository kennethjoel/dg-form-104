// The Personal tab: background, notes, and motivations and disorders.
import { expect, openTab, openWindow, readAgent, settle, test, texts, updateAgent } from "./helpers.mjs";

const EDIT_BACKGROUND = "[data-action=form104EditBackground]";
const EDIT_NOTES = "[data-action=form104EditNotes]";
const NOTES = ".form104-notes .editor-content";
const NOTES_PATH = "system.physical.description";
const isEditorOpen = (page) => page.evaluate(() => document.querySelector("prose-mirror").open);

test("the background is locked until its pencil is on", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "personal");
  const locked = page.locator(".form104-background input[readonly]");
  const age = page.locator('[name="system.biography.age"]');
  await expect(locked).toHaveCount(5);

  await page.click(EDIT_BACKGROUND);
  await expect(locked).toHaveCount(0);
  await age.fill("35");
  await page.keyboard.press("Tab");
  await settle(page);
  expect(await readAgent(page, "system.biography.age")).toBe("35");
  await expect(locked).toHaveCount(0); // Still on after the redraw.

  // Switching the pencil off saves the box that was being typed in.
  await age.fill("36");
  await page.click(EDIT_BACKGROUND, { delay: 100 });
  await expect(locked).toHaveCount(5);
  await settle(page);
  expect(await readAgent(page, "system.biography.age")).toBe("36");
});

test("notes: typing is not interrupted when the Agent changes", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "personal");
  await page.click(EDIT_NOTES);
  await expect.poll(() => isEditorOpen(page)).toBe(true);
  await page.locator(NOTES).fill("Draft");
  await updateAgent(page, { "system.health.value": 5 });
  await settle(page);
  await expect(page.locator(NOTES)).toHaveText("Draft");
  expect(await readAgent(page, NOTES_PATH)).not.toContain("Draft");

  // A click elsewhere saves, and shows the change that had to wait. The editor stays open.
  await page.locator(".form104-background span").first().click();
  await settle(page);
  expect(await readAgent(page, NOTES_PATH)).toContain("Draft");
  await expect(page.locator("[data-attribute=health]")).toHaveText("5");
  expect(await isEditorOpen(page)).toBe(true);
});

test("notes: the pencil, the toolbar, another tab and closing the sheet all save", async ({ openSheet }) => {
  const page = await openSheet();
  const type = (text) => page.locator(NOTES).fill(text);
  await openTab(page, "personal");
  await page.click(EDIT_NOTES);

  await type("Tab");
  await openTab(page, "skills");
  await settle(page);
  expect(await readAgent(page, NOTES_PATH)).toContain("Tab");
  await openTab(page, "personal");

  await type("Toolbar");
  await page.evaluate(() => document.querySelector("prose-mirror").save());
  await settle(page);
  expect(await readAgent(page, NOTES_PATH)).toContain("Toolbar");
  await expect.poll(() => isEditorOpen(page)).toBe(true); // Only the pencil switches it off.

  await type("Pencil");
  await page.click(EDIT_NOTES, { delay: 100 });
  await settle(page);
  expect(await readAgent(page, NOTES_PATH)).toContain("Pencil");
  expect(await isEditorOpen(page)).toBe(false);

  await page.click(EDIT_NOTES);
  await type("Closing");
  await page.evaluate(() => actor.sheet.close());
  await settle(page);
  expect(await readAgent(page, NOTES_PATH)).toContain("Closing");
  await page.evaluate(() => actor.sheet.render());
  expect(await isEditorOpen(page)).toBe(false);
});

test("a disorder can replace a motivation, and removing it brings the motivation back", async ({ openSheet }) => {
  const page = await openSheet();
  await openTab(page, "personal");
  const motivations = page.locator(".form104-motivation-list li");
  const disorders = page.locator(".form104-disorder-list li");
  const crossedOut = page.locator(".form104-motivation-list .is-crossed-out");
  expect(await texts(motivations)).toEqual(["Protect my family", "Restoring old cars", "Church on Sundays"]);
  expect(await texts(disorders)).toEqual(["Paranoia"]);

  const window = await openWindow(page, "[data-action=form104EditPsychology]");
  const disorder = window.locator("[name=disorder]");
  const replaces = window.locator("[name=replaces]");
  const remove = window.locator("[data-action=form104RemoveDisorder]");
  await disorder.fill("Night <b>terrors</b>");
  await replaces.selectOption("family");
  await updateAgent(page, {}); // A redraw keeps what was filled in.
  await expect(disorder).toHaveValue("Night <b>terrors</b>");
  await expect(replaces).toHaveValue("family");
  await window.locator("[type=submit]").click();
  await expect(disorders).toHaveCount(2);
  await expect(disorders.first()).toHaveText("Night <b>terrors</b>"); // As text, not as HTML.
  await expect(crossedOut).toHaveCount(2);

  // One that replaced nothing does not show up as a motivation.
  await disorder.fill("Amnesia");
  await replaces.selectOption("none");
  await window.locator("[type=submit]").click();
  await expect(disorders).toHaveCount(3);
  await expect(motivations).toHaveCount(3);

  await remove.last().click();
  await expect(disorders).toHaveCount(2);
  await remove.first().click();
  await expect(disorders).toHaveCount(1);
  await expect(crossedOut).toHaveCount(1);
  await expect(motivations).toHaveCount(3);
});

test("limited access shows no motivations or disorders, not even in the page's code", async ({ openSheet }) => {
  const page = await openSheet({ limited: true, editable: false });
  await expect(page.locator(".form104-background")).toHaveCount(1);
  expect(await page.content()).not.toMatch(/Paranoia|Protect my family|Psychology/);
  await expect(page.locator(".form104-main")).toHaveCount(0); // No skills, HP or weapons either.
});

test("someone who can only look gets no pencils", async ({ openSheet }) => {
  const page = await openSheet({ editable: false });
  await openTab(page, "personal");
  await expect(page.locator(".form104-personal .fa-pencil")).toHaveCount(0);
  await expect(page.locator(".form104-disorder-list input")).toBeDisabled();
});

test("the Impossible Landscapes window saves its fields, when Delta Green's setting is on", async ({ openSheet }) => {
  const off = await openSheet();
  await expect(off.locator("[data-action=form104OpenLandscapes]")).toHaveCount(0);

  const page = await openSheet({ landscapes: true });
  await openTab(page, "personal");
  const window = await openWindow(page, "[data-action=form104OpenLandscapes]");
  await window.locator('[name="system.corruption.gift"]').fill("A song");
  await page.keyboard.press("Tab");
  await window.locator('[name="system.corruption.haveSeenTheYellowSign"]').check();
  await settle(page);
  expect(await readAgent(page, "system.corruption")).toMatchObject({ gift: "A song", haveSeenTheYellowSign: true });
});
