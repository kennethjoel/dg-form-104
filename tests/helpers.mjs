// What the tests share. Each test file starts with: import { expect, test } from "./helpers.mjs";

import { expect, test as base } from "@playwright/test";

export { expect };

export const TABS = ["skills", "motivations", "combat", "gear", "personal", "effects"];
export const TABS_WITH_COLUMNS = ["skills", "motivations", "combat", "gear"]; // "motivations" is Bonds.

export const test = base.extend({
  // Gives a test the function "openSheet", which opens the sample Agent's sheet in a new page.
  // An error in our code fails the test, even if everything it checked looked fine.
  //
  // The options, all of which can be left out:
  //   player      Look as a player instead of the Handler.
  //   editable    false: someone who can look at the Agent but not change it.
  //   limited     true: someone with limited access, who only gets the Personal tab.
  //   settings    Delta Green's settings, such as { keepSanityPrivate: true }.
  //   blank       A new Agent with nothing filled in.
  //   noItems     No Bonds, weapons, gear and so on.
  //   unnatural   Also has tomes and a ritual, some of them still secret.
  //   exhausted   The Agent is exhausted.
  //   landscapes  Delta Green's Impossible Landscapes setting is on.
  openSheet: async ({ context }, use) => {
    const errors = [];
    await use(async (options = {}) => {
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.stack ?? error.message));
      await page.addInitScript((testOptions) => { window.testOptions = testOptions; }, options);
      await page.goto("/");
      await page.waitForFunction(() => window.isReady, null, { timeout: 10_000 });
      // The sheet sets its own height over the first few frames.
      if (!options.limited) await page.waitForFunction(() => actor.sheet.isFitted);
      return page;
    });
    expect(errors, "errors in the browser").toEqual([]);
  },
});

// Waits until everything that was started has been saved and redrawn. Use it before checking
// that something did not change. "expect" already waits by itself for things that should appear.
export const settle = (page) => page.evaluate(() => whenIdle());

export const openTab = (page, tab) => page.click(`[data-action=tab][data-tab=${tab}]`);

// Saves a change to the Agent, such as { "system.wp.value": 3 }, and redraws the sheet.
export const updateAgent = (page, changes) => page.evaluate((changes) => actor.update(changes), changes);

// Reads one value of the Agent, such as "system.wp.value".
export const readAgent = (page, path) => page.evaluate((path) => foundry.utils.getProperty(actor, path), path);

export const readItem = (page, id) => page.evaluate((id) => JSON.parse(JSON.stringify(actor.items.get(id).system)), id);

// Everything that happened since the last time, as lines of text. See "log" in fake-foundry/foundry.js.
export async function takeLog(page) {
  await settle(page);
  return page.evaluate(() => log.splice(0));
}

// Decides the next dice. The first number is for the first roll, and so on.
export const setDice = (page, ...results) => page.evaluate((results) => { nextDice = results; }, results);

// Delta Green's rolls open windows and use much more of Foundry. This only writes down which
// roll a click would make.
export const catchRolls = (page) =>
  page.evaluate(() => {
    actor.sheet.options.actions.roll = (event, target) => {
      const { rolltype, key, iid } = target.dataset;
      log.push(["would roll", rolltype, key, iid].filter(Boolean).join(" "));
    };
  });

// Opens a small window by clicking something on the sheet, and returns it.
export async function openWindow(page, selector) {
  await page.click(selector);
  const window = page.locator(".form104-editor").last();
  await window.locator(".form104-editor-body, .form104-rest").first().waitFor();
  return window;
}

export const texts = async (locator) => (await locator.allTextContents()).map((text) => text.trim());

// Where something is on the screen, in whole pixels.
export async function getBox(page, selector) {
  const { x, y, width, height } = await page.locator(selector).first().boundingBox();
  return { left: Math.round(x), top: Math.round(y), right: Math.round(x + width), bottom: Math.round(y + height) };
}

// Shows a tooltip the way Foundry does: outside the sheet, with the HTML and classes that the
// element asks for. Returns its text on one line.
export async function showTooltip(page, selector) {
  const text = await page.locator(selector).first().evaluate((element) => {
    const owner = element.closest("[data-tooltip]");
    document.querySelector("#tooltip")?.remove();
    const tooltip = document.createElement("aside");
    tooltip.id = "tooltip";
    tooltip.className = `${owner.dataset.tooltipClass} active`;
    tooltip.innerHTML = owner.dataset.tooltip;
    document.body.append(tooltip);
    // A space between the pieces, or the words in two columns of a table would run together.
    const pieces = [];
    const walker = document.createTreeWalker(tooltip, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) pieces.push(walker.currentNode.textContent);
    return pieces.join(" ");
  });
  return text.replace(/\s+/g, " ").trim();
}
