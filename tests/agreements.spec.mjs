// Agreements from CLAUDE.md that a test can check.
import { readdir, readFile } from "node:fs/promises";
import { expect, settle, test } from "./helpers.mjs";

test("only scripts/delta-green.js imports Delta Green's code", async () => {
  for (const file of await readdir("scripts")) {
    if (file === "delta-green.js") continue;
    const code = await readFile(`scripts/${file}`, "utf8");
    expect(code, `${file} should import it from delta-green.js`).not.toMatch(/(from|import\()\s*["'][^"']*systems\/deltagreen/);
  }
});

test("Delta Green's original sheet is left alone", async ({ openSheet }) => {
  const page = await openSheet({ unnatural: true });
  // Opens the original in place of ours.
  await page.evaluate(async () => {
    const { DGAgentSheet } = await import("/modules/dg-form-104/scripts/delta-green.js");
    await actor.sheet.close();
    actor.sheet = new DGAgentSheet({ document: actor });
    await actor.sheet.render();
  });
  await settle(page);
  await expect(page.locator(".application")).toHaveCount(1);
  await expect(page.locator(".form104-toggle")).toHaveCount(0);

  const { count, matches } = await page.evaluate(async () => {
    const { styles } = await fetch("/modules/dg-form-104/module.json").then((response) => response.json());
    const matches = [];
    let count = 0;
    // "parent" is what a rule inside another rule belongs to.
    const check = (rules, parent) => {
      for (const rule of rules) {
        const selector = rule.selectorText && (parent ? rule.selectorText.replaceAll("&", `:is(${parent})`) : rule.selectorText);
        const full = selector && parent && !rule.selectorText.includes("&") ? `:is(${parent}) :is(${selector})` : selector;
        if (full) {
          count += 1;
          const visible = full.replace(/::[\w-]+(\([^)]*\))?/g, "");
          if (document.querySelector(visible)) matches.push(full);
        }
        if (rule.cssRules) check(rule.cssRules, full ?? parent);
      }
    };
    for (const path of styles) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(await fetch(`/modules/dg-form-104/${path}`).then((response) => response.text()));
      check(sheet.cssRules);
    }
    return { count, matches };
  });
  expect(count).toBeGreaterThan(100);
  expect(matches, "styles of ours that change the original sheet").toEqual([]);
});
