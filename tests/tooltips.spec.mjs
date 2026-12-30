// The formatted tooltips. They are shown the way Foundry shows them, see showTooltip in helpers.mjs.
import { expect, openTab, showTooltip, test, updateAgent } from "./helpers.mjs";

// Every element with one of our tooltips, on every tab.
const OURS = '[data-tooltip-class^="form104-tooltip"]';
const statistic = (key) => `.form104-statistics-grid label[data-key=${key}]`;

test("every tooltip is complete, and its colored bars are all the same size", async ({ openSheet }) => {
  const page = await openSheet({ unnatural: true, landscapes: true });
  const problems = await page.locator(OURS).evaluateAll((elements) =>
    elements.flatMap((element) => {
      const tooltip = document.createElement("aside");
      tooltip.id = "tooltip";
      tooltip.className = `${element.dataset.tooltipClass} active`;
      tooltip.innerHTML = element.dataset.tooltip ?? "";
      document.body.append(tooltip);
      const text = tooltip.textContent.replace(/\s+/g, " ");
      const bars = [...tooltip.querySelectorAll(".form104-tooltip-bar")].map((bar) => {
        const { width, height } = bar.getBoundingClientRect();
        const { fontSize, fontWeight } = getComputedStyle(bar);
        return [Math.round(width), Math.round(height), fontSize, fontWeight].join(" ");
      });
      tooltip.remove();
      const found = [];
      if (!tooltip.querySelector("h4")?.firstChild.textContent.trim()) found.push(`No name: ${text}`);
      if (text.trim().length < 20) found.push(`Almost empty: ${element.outerHTML.slice(0, 200)}`);
      if (/undefined|null|NaN|\[object|DG\./.test(text)) found.push(`Something is missing: ${text}`);
      if (new Set(bars).size > 1) found.push(`Bars differ (${bars.join(", ")}): ${text}`);
      return found;
    }),
  );
  expect(problems).toEqual([]);
  expect(await page.locator(OURS).count()).toBeGreaterThan(35);
});

test("tooltips are not see-through, and follow the theme", async ({ openSheet }) => {
  const page = await openSheet();
  const style = () =>
    page.locator("#tooltip").evaluate((element) => {
      const { opacity, backgroundColor } = getComputedStyle(element);
      return { opacity, backgroundColor };
    });
  await showTooltip(page, statistic("str"));
  expect(await style()).toEqual({ opacity: "1", backgroundColor: "rgb(28, 28, 28)" });
  await page.click(".form104-toggle");
  await showTooltip(page, statistic("str"));
  await expect(page.locator("#tooltip")).toHaveClass(/form104-light/);
  await updateAgent(page, {}); // A redraw does not go back to dark.
  await expect(page.locator(OURS).first()).toHaveAttribute("data-tooltip-class", /form104-light/);
});

test("a statistic shows its chance and distinguishing feature, as text", async ({ openSheet }) => {
  const page = await openSheet();
  await updateAgent(page, {
    "system.statistics.str.value": 14,
    "system.statistics.str.distinguishing_feature": "Built like a <b>linebacker</b>",
  });
  const text = await showTooltip(page, statistic("str"));
  expect(text).toContain("70%");
  expect(text).toContain("<b>linebacker</b>");
  await updateAgent(page, { "system.statistics.int.value": 0 });
  expect(await showTooltip(page, statistic("int"))).toContain("cannot be rolled");
});

test("active effects are listed and change the chance", async ({ openSheet }) => {
  const page = await openSheet();
  await page.evaluate(() => {
    const effect = (name, key, value) => ({ name, getFlag() {}, changes: [{ key: `system.rollTarget.${key}`, type: "add", value }] });
    actor.appliedEffects = [effect("Migraine <i>", "statistics", "-20"), effect("Focus", "statistics", "5"), effect("Migraine <i>", "allSkills", "-20")];
    return actor.update({ "system.rollTarget": { statistics: -15, allSkills: -20 } });
  });
  const power = await showTooltip(page, statistic("pow"));
  for (const part of ["Without effects 65%", "Migraine <i> \u221220%", "Focus +5%", "50%"]) expect(power).toContain(part);

  await page.evaluate(() => actor.items.get("rifle").update({ "system.skillModifier": 10, "system.range": "100M" }));
  await openTab(page, "combat");
  const rifle = await showTooltip(page, '.form104-weapon-row[data-item-id="rifle"]');
  for (const part of ["Rifle (Light)", "modifier +10%", "Migraine <i> \u221220%", "Range 100M", "Armor Piercing 3", "attack 10%", "lethality 10%"]) {
    expect(rifle).toContain(part);
  }
});

test("a weapon only shows the rolls it has", async ({ openSheet }) => {
  const page = await openSheet();
  const pistol = await showTooltip(page, '.form104-weapon-row[data-item-id="pistol"]');
  expect(pistol).toContain("damage 1D10");
  expect(pistol).not.toContain("lethality");
  const grenade = await showTooltip(page, '.form104-weapon-row[data-item-id="grenade"]');
  expect(grenade).toContain("Grenade <b>");
  expect(grenade).toContain("lethality 15%");
  expect(grenade).not.toContain("damage");
});

test("tooltips show the Agent's own numbers", async ({ openSheet }) => {
  const page = await openSheet({ exhausted: true, landscapes: true });
  for (const [selector, part] of [
    ["[data-attribute=health]", "10 / 11"],
    ["[data-attribute=health]", "stopped by armor 3"],
    ["[data-attribute=wp]", "10 / 13"],
    [".form104-breaking-point", "Breaking Point 52"],
    [".form104-adaptation >> nth=0", "Violence Adapted"],
    [".form104-adaptation >> nth=1", "Helplessness 1 / 3"],
    ["[data-action=exhaustAgent]", "Exhausted \u221220%"],
    [".form104-improve", "Marked skills 2"],
    [".form104-improve", "+1D4%"],
    [".form104-damaged-header", " 1 "],
  ]) {
    expect(await showTooltip(page, selector), selector).toContain(part);
  }
});

test("no tooltip gives away Sanity when Delta Green's setting hides it", async ({ openSheet }) => {
  const page = await openSheet({ player: true, unnatural: true, settings: { keepSanityPrivate: true } });
  for (const selector of ["[data-rolltype=sanity]", ".form104-breaking-point", ".form104-ritual"]) {
    const text = await showTooltip(page, selector);
    expect(text).toContain("???");
    expect(text).not.toMatch(/38|52|61|%/);
  }
});

test("someone who can only look is not told what a click changes", async ({ openSheet }) => {
  const page = await openSheet({ editable: false, unnatural: true });
  for (const text of await page.locator(OURS).evaluateAll((elements) => elements.map((element) => element.dataset.tooltip))) {
    expect(text).not.toMatch(/Click number|Right-click|Click a number|Click to (choose|exhaust|switch|review|open)/);
  }
});

test("Delta Green's setting turns tooltips off, except where a symbol needs explaining", async ({ openSheet }) => {
  const page = await openSheet({ settings: { skillTooltipDisplay: "never" } });
  await expect(page.locator(".form104-statistics .form104-box[data-tooltip]")).toHaveCount(0);
  await expect(page.locator(".tab.skills .form104-failed-header[data-tooltip]")).toHaveCount(1);
  await expect(page.locator(".form104-damaged-header[data-tooltip]")).toHaveCount(1);
  await expect(page.locator("li.form104-weapon-row[data-tooltip]")).toHaveCount(4);
});
