# DG Form 104

A Foundry VTT module that rearranges the Delta Green Agent sheet. It is a project for learning
Foundry module development. The owner is not a software engineer.
README.md lists what each file is for. Read docs/decisions.md before changing how something looks or behaves.

Targets: Foundry 14, Delta Green system 2.0.1.

## Working rules

- Explain things in plain language. Comment code for a beginner: say why, not only what.
- Say so before breaking the agreed scope or adding a noticeable performance cost.
- Keep it simple. No TypeScript, framework or build step for the code without asking.
- Show a picture of a new layout before building it. Drafts show layout, not styling. Ask when a choice is unclear.
- One feature per branch and pull request. Start from the latest `main`.

## Code rules

- Import Delta Green's code only through `scripts/delta-green.js`.
- Never change how Delta Green's original sheet looks. Theme rules stay under `.deltagreen.form104`.
- Rules, rolls and saving are Delta Green's. Reuse its functions instead of rewriting them. The exceptions are in docs/decisions.md.
- `leftBar`, `tabs` and `rightBar` in `PARTS` are names that Delta Green looks up. Don't rename them. List every partial template there.
- Keep the resize corner: `resizable: false` makes Delta Green's sheet throw an error.
- Small windows extend `Form104Window` in `scripts/windows.js`. The comment at the top says how to add one.
- Tooltip wording goes in `scripts/tooltip-text.js`, in our own words. Never paste text from the rulebooks.
- Never edit `packs/` by hand. Edit `packs-source/`, close Foundry, then run `npm run build:packs`.
- No references to other modules or third parties, apart from Delta Green and the book names in tooltips.
- When something is replaced, remove the styles and code that only the old version needed.

## Checking a change

Run `npm install` once, then `npm test`. `npm test -- combat` runs only `tests/combat.spec.mjs`.

- A change is done when the tests pass. Fix the code, not the test, unless the owner chose the new behavior.
- Add a test with each new feature or fixed bug, in the file for that part of the sheet.
- Tests run in an imitation of Foundry, `tests/fake-foundry/`. When it lacks something, add it the way Foundry's
  documentation describes it. Always say what still has to be tried in Foundry itself.

## Keeping notes

Add a line to docs/decisions.md when the owner makes a lasting choice. Keep this file short.
