// A small imitation of Foundry, so that the Agent sheet can be tested without it.
//
// Foundry is not free software, so the tests can't download it. This file imitates only the
// parts that our sheet and Delta Green's sheet use, following Foundry's public documentation.
// Our own code and Delta Green's code are the real ones. If a new feature needs a part of
// Foundry that is missing here, add it here and keep it as close to the real one as possible.
//
// Tests choose what to show by setting "testOptions" before the page loads. See openSheet in
// tests/helpers.mjs for the list.

const testOptions = window.testOptions ?? {};

// What happened, in order, as lines of text. Tests read this to see what a click did.
window.log = [];

// Counts saves and redraws that are still going on. "whenIdle" waits until there are none.
let busy = 0;
async function whileBusy(work) {
  busy += 1;
  try {
    return await work();
  } finally {
    busy -= 1;
  }
}
window.whenIdle = async () => {
  let quietChecks = 0;
  while (quietChecks < 3) {
    await new Promise((resolve) => setTimeout(resolve, 10));
    quietChecks = busy === 0 ? quietChecks + 1 : 0;
  }
};

// ---- Helpers ----

const isPlainObject = (value) => value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;

const getProperty = (object, path) => path.split(".").reduce((part, key) => part?.[key], object);

function setProperty(object, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const parent = keys.reduce((part, key) => (part[key] ??= {}), object);
  parent[last] = value;
}

// Combines the options of a class with those of the class it extends. Lists of CSS classes
// are added together, and other values are replaced.
function mergeOptions(base, extra) {
  const merged = { ...base };
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (key === "classes") merged[key] = [...(merged[key] ?? []), ...value];
    else if (isPlainObject(value) && isPlainObject(merged[key])) merged[key] = mergeOptions(merged[key], value);
    else merged[key] = value;
  }
  return merged;
}

// Copies lists and plain objects. Anything else, such as an Agent or a roll, stays the same one.
function deepClone(value) {
  if (Array.isArray(value)) return value.map(deepClone);
  if (!isPlainObject(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, deepClone(part)]));
}

function escapeHTML(text) {
  const element = document.createElement("i");
  element.textContent = text;
  return element.innerHTML;
}

// ---- Things that are only mentioned ----

// Delta Green's files mention many parts of Foundry that the sheet never uses. "anything" stands
// in for those: reading from it, calling it or making a new one always works and does nothing.
const anything = new Proxy(function () {}, {
  get(target, key) {
    if (key === "then") return undefined; // Or "await" would wait for it forever.
    if (key === Symbol.toPrimitive) return () => "";
    return key === "prototype" ? target.prototype : anything;
  },
  apply: () => anything,
  construct: () => ({}),
});
class EmptyClass {}

// Gives the real value if there is one, and otherwise an empty class or "anything".
function fillGaps(object) {
  return new Proxy(object, {
    get(target, key) {
      if (key in target) return isPlainObject(target[key]) ? fillGaps(target[key]) : target[key];
      return typeof key === "string" && /^[A-Z]/.test(key) ? EmptyClass : anything;
    },
  });
}

// ---- Hooks ----

const hooks = {};
const addHook = (name, listener) => (hooks[name] ??= []).push(listener);
window.Hooks = {
  on: addHook,
  once: addHook,
  callAll: (name, ...values) => (hooks[name] ?? []).forEach((listener) => listener(...values)),
};

// ---- Templates ----

const templateText = {};
const compiled = {};
async function loadTemplate(path) {
  templateText[path] ??= fetch(`/${path}`).then((response) => {
    if (!response.ok) throw new Error(`Template not found: ${path}`);
    return response.text();
  });
  return templateText[path];
}

async function renderTemplate(path, context, partials = []) {
  for (const partial of partials) Handlebars.registerPartial(partial, await loadTemplate(partial));
  compiled[path] ??= Handlebars.compile(await loadTemplate(path));
  return compiled[path](context, { allowProtoPropertiesByDefault: true, allowProtoMethodsByDefault: true });
}

// ---- Windows ----

const instances = new Map(); // Every open window, as in Foundry.
let windowCount = 0;

class ApplicationV2 {
  static DEFAULT_OPTIONS = { classes: [], actions: {}, position: {}, window: {} };

  constructor(options = {}) {
    // From the most basic class to this one, so that later ones win.
    const chain = [];
    for (let c = this.constructor; c !== Function.prototype; c = Object.getPrototypeOf(c)) {
      if (Object.hasOwn(c, "DEFAULT_OPTIONS")) chain.unshift(c.DEFAULT_OPTIONS);
    }
    this.options = [...chain, options].reduce(mergeOptions, {});
    this.position = { ...this.options.position };
    this.tabGroups = {};
    this.window = {};
    windowCount += 1;
    this.id = `window-${windowCount}`;
  }

  get rendered() {
    return Boolean(this.element?.isConnected);
  }

  // Empty here. Sheets fill these in.
  async _prepareContext() { return {}; }
  async _preparePartContext(part, context) { return context; }
  async _onFirstRender() {}
  async _onRender() {}
  async _preClose() {}
  _canRender() {}
  _configureRenderOptions(options) {
    options.parts = Object.keys(this.constructor.PARTS);
  }

  _prepareTabs(group) {
    const { tabs, initial, labelPrefix } = this.constructor.TABS[group];
    this.tabGroups[group] ??= initial;
    return Object.fromEntries(
      tabs.map((tab) => {
        const active = this.tabGroups[group] === tab.id;
        return [tab.id, { ...tab, group, active, cssClass: active ? "active" : "", label: `${labelPrefix}.${tab.id}` }];
      }),
    );
  }

  setPosition(position = {}) {
    Object.assign(this.position, position);
    if (this.element && position.height > 0) this.element.style.height = `${position.height}px`;
  }

  render() {
    return whileBusy(() => this.#render());
  }

  async #render() {
    if (this._canRender({}) === false) return this;
    const isFirst = !this.element;
    const options = { isFirstRender: isFirst };
    this._configureRenderOptions(options);
    const context = await this._prepareContext(options);
    if (isFirst) this.#drawFrame();
    if (!this.element) return this; // Closed in the meantime.

    for (const part of options.parts) await this.#drawPart(part, context, options);
    if (isFirst) await this._onFirstRender(context, options);
    await this._onRender(context, options);
    for (let c = this.constructor; c.name; c = Object.getPrototypeOf(c)) {
      Hooks.callAll(`render${c.name}`, this, this.element, context, options);
    }
    return this;
  }

  // The title bar, the empty content and the resize corner. These stay when a window redraws.
  #drawFrame() {
    const element = document.createElement("form");
    element.className = ["application", ...this.options.classes].join(" ");
    const { width, height } = this.position;
    element.style.width = `${width}px`;
    element.style.height = height === "auto" ? "auto" : `${height}px`;
    element.innerHTML = `
      <header class="window-header">
        <span class="window-title">${escapeHTML(this.title)}</span>
        <button type="button" class="header-control icon fa-solid fa-ellipsis-vertical"></button>
        <button type="button" class="header-control icon fa-solid fa-xmark"></button>
      </header>
      <section class="window-content"></section>
      <div class="window-resize-handle"></div>`;
    document.body.append(element);
    this.element = element;
    this.window.controls = element.querySelector(".fa-ellipsis-vertical");
    instances.set(this.id, this);

    element.querySelector(".fa-xmark").addEventListener("click", () => this.close());
    element.addEventListener("click", (event) => this.#onClick(event));
    element.addEventListener("submit", (event) => {
      event.preventDefault();
      log.push("submit");
      this.#submit(event);
    });
    element.addEventListener("change", (event) => {
      if (this.options.form?.submitOnChange) this.#submit(event);
    });
  }

  async #drawPart(name, context, options) {
    const part = this.constructor.PARTS[name];
    const partContext = await this._preparePartContext(name, context, options);
    const isTabs = part.template.includes("tab-navigation"); // Foundry's own template.
    const html = isTabs ? this.#drawTabs(context.tabs) : await renderTemplate(part.template, partContext, part.templates);
    if (!this.element) return; // Closed in the meantime.

    const holder = document.createElement("div");
    holder.innerHTML = html;
    if (holder.childElementCount !== 1) throw new Error(`The template of "${name}" must have one outer element.`);
    const element = holder.firstElementChild;
    element.dataset.applicationPart = name;

    const old = this.element.querySelector(`[data-application-part="${name}"]`);
    const scrolled = (part.scrollable ?? []).filter(Boolean).map((selector) => [selector, old?.querySelector(selector)?.scrollTop]);
    if (old) old.replaceWith(element);
    else this.element.querySelector(".window-content").append(element);
    for (const [selector, top] of scrolled) if (top) element.querySelector(selector).scrollTop = top;
  }

  #drawTabs(tabs) {
    const links = Object.values(tabs).map(
      ({ id, group, cssClass, label }) =>
        `<a data-action="tab" data-group="${group}" data-tab="${id}" class="${cssClass}"><span>${game.i18n.localize(label)}</span></a>`,
    );
    return `<nav class="sheet-tabs tabs">${links.join("")}</nav>`;
  }

  #onClick(event) {
    const target = event.target.closest("[data-action]");
    if (!target) return;
    const { action, group, tab, key } = target.dataset;
    if (action === "tab") {
      this.tabGroups[group] = tab;
      for (const element of this.element.querySelectorAll(`[data-group="${group}"][data-tab]`)) {
        element.classList.toggle("active", element.dataset.tab === tab);
      }
      return;
    }
    log.push(key ? `${action}: ${key}` : action);
    const run = this.options.actions[action];
    if (!run) throw new Error(`No action is called "${action}".`);
    whileBusy(async () => run.call(this, event, target));
  }

  // Hands the fields to the window's own function, or saves them to the Agent.
  #submit(event) {
    const object = {};
    for (const field of this.element.querySelectorAll("[name]")) {
      if (field.disabled) continue;
      const isNumber = field.type === "number" || field.dataset.dtype === "Number";
      if (field.type === "checkbox") object[field.name] = field.checked;
      else if (isNumber) object[field.name] = field.value === "" ? null : Number(field.value);
      else object[field.name] = field.value;
    }
    const { handler, submitOnChange } = this.options.form ?? {};
    whileBusy(async () => {
      if (handler) await handler.call(this, event, this.element, { object });
      else if (submitOnChange) await this.document.update(object);
    });
  }

  close() {
    return whileBusy(async () => {
      if (!this.element) return;
      await this._preClose({});
      this.element.remove();
      this.element = null;
      instances.delete(this.id);
    });
  }
}

class DocumentSheetV2 extends ApplicationV2 {
  static DEFAULT_OPTIONS = { form: { submitOnChange: false } };

  constructor(options) {
    super(options);
    this.document = options.document;
    this.document.apps.push(this); // The Agent redraws these windows after each change.
  }

  get actor() { return this.document; }
  get title() { return `Agent: ${this.document.name}`; }
  get isEditable() { return testOptions.editable ?? true; }

  async _onRender() {
    if (this.isEditable) return;
    for (const field of this.element.querySelectorAll(".window-content :is(input, textarea, select)")) field.disabled = true;
  }
}

// ---- The text editor ----

// Imitates Foundry's <prose-mirror> element: "open", "save" and its events.
class FakeTextEditor extends HTMLElement {
  #value;
  #isOpen = false;

  connectedCallback() {
    if (this.#value !== undefined) return;
    this.#value = this.getAttribute("value") ?? "";
    this.#draw();
  }

  #draw() {
    this.innerHTML = this.#isOpen
      ? '<menu class="editor-menu">[Toolbar]</menu><div class="editor-container"><div class="editor-content" contenteditable></div></div>'
      : '<div class="editor-content"></div><button type="button" class="toggle">Edit</button>';
    this.#content.innerHTML = this.#value;
  }

  get #content() { return this.querySelector(".editor-content"); }
  get name() { return this.getAttribute("name"); }
  get type() { return "prose-mirror"; }
  get value() { return this.#isOpen ? this.#content.innerHTML : this.#value; }
  get open() { return this.#isOpen; }
  set open(open) {
    if (open === this.#isOpen) return;
    this.#isOpen = open;
    this.#draw();
    setTimeout(() => this.dispatchEvent(new Event(open ? "open" : "close")));
  }

  focus() { this.#content.focus(); }
  isDirty() { return this.value !== this.#value; }

  save() {
    const isChanged = this.isDirty();
    this.#value = this.value;
    this.open = false;
    this.dispatchEvent(new Event("save"));
    if (isChanged) this.dispatchEvent(new Event("change", { bubbles: true }));
  }
}
customElements.define("prose-mirror", FakeTextEditor);

class HTMLField {
  toInput({ name, value }) {
    const editor = document.createElement("prose-mirror");
    editor.setAttribute("name", name);
    editor.setAttribute("value", value);
    return editor;
  }
}

// ---- Dice and chat ----

// Rolls real dice, unless a test has put results in "nextDice".
window.nextDice = [];
window.Roll = class Roll {
  constructor(formula, data, options = {}) {
    this.formula = formula;
    this.options = options;
  }

  async evaluate() {
    this.total = nextDice.shift() ?? this.#rollDice();
    this._evaluated = true;
    log.push(`rolled ${this.formula.toUpperCase()}`);
    return this;
  }

  // Knows formulas such as "1D100" and "4d6dl", where "dl" drops the lowest die.
  #rollDice() {
    const [, count, sides, dropLowest] = this.formula.match(/^(\d+)d(\d+)(dl)?$/i);
    const dice = Array.from({ length: Number(count) }, () => 1 + Math.floor(Math.random() * sides));
    if (dropLowest) dice.splice(dice.indexOf(Math.min(...dice)), 1);
    return dice.reduce((total, die) => total + die, 0);
  }

  async render() { return ""; }
};

window.ChatMessage = class ChatMessage {
  constructor(data) { Object.assign(this, data); }
  applyMode() {}
  static getSpeaker() { return {}; }
  static async create({ content }) {
    log.push(`chat: ${content.replace(/\s+/g, " ")}`);
  }
};

// The effects that Delta Green adds, such as stimulants.
class FakeActiveEffect {
  static async create({ name, duration }) {
    log.push(`effect: ${name} for ${duration.value} ${duration.units}`);
  }
}

// ---- The "game", "foundry" and "ui" objects ----

let translations = {};
const localize = (key) => translations[key] ?? key;

const settings = {}; // Our own, by name, filled by "register".
const DELTA_GREEN_SETTINGS = {
  characterSheetStyle: "program",
  sortSkills: false,
  skillTooltipDisplay: "always",
  skillImprovementFormula: "d4",
  skillFailure: true,
  keepSanityPrivate: false,
  ...testOptions.settings,
};

window.game = {
  user: { id: "me", name: "Tester", isGM: !testOptions.player },
  users: new Map(),
  actors: [],
  modules: new Map(),
  time: { worldTime: 0 },
  tooltip: anything,
  i18n: {
    lang: "en",
    localize,
    format: (key, values) => localize(key).replace(/{(\w+)}/g, (match, name) => values[name]),
  },
  settings: {
    register: (module, key, setting) => (settings[key] = { ...setting, value: setting.default }),
    get: (module, key) => {
      if (module === "deltagreen") return DELTA_GREEN_SETTINGS[key];
      if (module === "core") return "public"; // Only asked for who can see a roll.
      return settings[key].value;
    },
    set: (module, key, value) => {
      settings[key].value = value;
      settings[key].onChange?.(value);
    },
  },
  // The Professions compendium, read from packs-source/.
  packs: {
    get: () => ({
      getDocuments: async () => {
        const professions = await fetch("/professions.json").then((response) => response.json());
        return professions.map((data) => ({ ...data, id: data._id, toObject: () => structuredClone(data) }));
      },
    }),
  },
};

window.ui = {
  notifications: {
    warn: (text) => log.push(`warning: ${text}`),
    info: (text) => log.push(`info: ${text}`),
  },
};

window.registeredSheets = [];
window.foundry = fillGaps({
  applications: {
    instances,
    fields: anything,
    api: { ApplicationV2, DocumentSheetV2, HandlebarsApplicationMixin: (Base) => class extends Base {} },
    sheets: { ActorSheetV2: DocumentSheetV2, ItemSheetV2: DocumentSheetV2 },
    handlebars: { renderTemplate },
    ux: { TextEditor: { implementation: { enrichHTML: async (html) => html } } },
  },
  data: { fields: { HTMLField } },
  documents: {
    collections: {
      Actors: { registerSheet: (scope, sheetClass, options) => registeredSheets.push({ sheetClass, options }) },
    },
  },
  utils: {
    escapeHTML,
    getProperty,
    setProperty,
    deepClone,
    duplicate: deepClone,
    mergeObject: mergeOptions,
    isEmpty: (value) => Object.keys(value).length === 0,
    randomID: () => Math.random().toString(36).slice(2, 18),
    getDocumentClass: (name) => ({ ChatMessage, ActiveEffect: FakeActiveEffect })[name],
  },
});
window.CONFIG = anything;
window.canvas = {};
window.Actor = window.Item = window.ActiveEffect = window.Dialog = EmptyClass;
Math.clamp ??= (value, low, high) => Math.min(Math.max(value, low), high);

// ---- What templates can use ----

function registerTemplateHelpers() {
  const helpers = {
    localize: (key) => localize(String(key)),
    localizeWithFallback: (key, fallback) => (localize(key) === key ? fallback : localize(key)),
    concat: (...values) => values.slice(0, -1).join(""), // The last value is always Handlebars' own.
    eq: (a, b) => a === b,
    ne: (a, b) => a !== b,
    and: (...values) => values.slice(0, -1).every(Boolean),
    not: (value) => !value,
    checked: (value) => (value ? "checked" : ""),
    disabled: (value) => (value ? "disabled" : ""),
    numberFormat: (value) => value,
    // The rest are Delta Green's.
    if_gt: (a, b, yes, no) => (a > b ? yes : no),
    if_eq(a, b, options) { return a === b ? options.fn(this) : options.inverse(this); },
    toUpperCase: (text) => text.toUpperCase(),
    keepSanityPrivate: () => DELTA_GREEN_SETTINGS.keepSanityPrivate && !game.user.isGM,
    showImpossibleLandscapesContent: () => Boolean(testOptions.landscapes),
    localizeWeaponSkill: (skill) => skill,
    dgDisorderLabel: (disorder) => disorder,
    hasWeaponDamage: (damage) => Boolean(damage),
    hasWeaponLethality: (lethality) => Boolean(lethality),
    hasWeaponDamageAndLethality: () => false,
  };
  for (const [name, helper] of Object.entries(helpers)) Handlebars.registerHelper(name, helper);
}

// Runs once our scripts have loaded: starts the "game" and opens the sheet of the sample Agent.
window.startGame = async () => {
  translations = await fetch("/systems/deltagreen/lang/en.json").then((response) => response.json());
  registerTemplateHelpers();
  for (const partial of ["actor/partials/ae-backed-input", "partials/prose-mirror-host"]) {
    const path = `systems/deltagreen/templates/${partial}.html`;
    Handlebars.registerPartial(path, await loadTemplate(path));
  }
  window.actor = createSampleAgent(testOptions);
  game.actors.push(actor);
  Hooks.callAll("init");
  actor.sheet = new registeredSheets[0].sheetClass({ document: actor });
  await actor.sheet.render();
};
