// The Professions compendium: the points add up, and packs/ was rebuilt after the last change.
import { extractPack } from "@foundryvtt/foundryvtt-cli";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "./helpers.mjs";

const SOURCE = "packs-source/professions";

async function readFolder(folder) {
  const files = (await readdir(folder)).filter((file) => file.endsWith(".json"));
  const items = await Promise.all(files.map(async (file) => JSON.parse(await readFile(join(folder, file), "utf8"))));
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

test("packs/ holds the same professions as packs-source/ (if not, run npm run build:packs)", async () => {
  // Opening a compendium changes its files, so this works on a copy.
  const folder = await mkdtemp(join(tmpdir(), "form104-"));
  try {
    await cp("packs/professions", join(folder, "pack"), { recursive: true });
    await extractPack(join(folder, "pack"), join(folder, "json"));
    // Foundry adds notes about versions and dates, so only our own fields are compared.
    const pick = ({ _id, name, type, img, system }) => ({ _id, name, type, img, system });
    expect((await readFolder(join(folder, "json"))).map(pick)).toEqual((await readFolder(SOURCE)).map(pick));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
});

test("every profession has 520 points, minus 40 for each Bond", async ({ openSheet }) => {
  const page = await openSheet();
  const problems = await page.evaluate(async (professions) => {
    const { getAgentSkillDefaults, parseProfessionSkillKey, splitProfessionSkillMap } = await import(
      "/modules/dg-form-104/scripts/delta-green.js"
    );
    const defaults = getAgentSkillDefaults();
    const problems = [];
    for (const { name, img, system } of professions) {
      // The points that a skill gets on top of its normal starting value.
      const getPoints = ([key, value]) => {
        const skill = parseProfessionSkillKey(key);
        if (!skill) problems.push(`${name}: Delta Green has no skill "${key}"`);
        const points = value - (defaults[key] ?? 0);
        if (points <= 0 || value > 60) problems.push(`${name}: ${key} is ${value}`);
        return points;
      };
      const { optionPicks, skills: options } = splitProfessionSkillMap(system.optionSkills);
      const optionPoints = Object.entries(options).map(getPoints);
      if (new Set(optionPoints).size !== 1) problems.push(`${name}: some options are worth more than others`);
      const fixedPoints = Object.entries(system.automaticSkills).map(getPoints);
      const total = fixedPoints.reduce((sum, points) => sum + points, 0) + optionPoints[0] * optionPicks;
      if (total !== 520 - 40 * system.bonds) problems.push(`${name}: ${total} points with ${system.bonds} Bonds`);
      if (!(await fetch(`/${img}`)).ok) problems.push(`${name}: no picture at ${img}`);
    }
    return problems;
  }, await readFolder(SOURCE));
  expect(problems).toEqual([]);
});
