import { drawNames, createGiftHash, readGiftHash } from "./draw.js";
import { downloadEnvelope } from "./envelope.js";

const byId = id => document.getElementById(id);
const offline = location.protocol === "file:";
const storageKey = "secret-santa.exchange.v1";
const newExchange = () => ({ members: [], envelopes: [] });
let exchange = newExchange();
let memoryOnly = false;
let drawing = false;
let gift;
let routeVersion = 0;

function tell(id, message) {
  byId(id).textContent = message;
}

function storageWarning() {
  memoryOnly = true;
  document.querySelector(".local-note").hidden = true;
  tell("draw-feedback", "This browser could not save your exchange. Keep this tab open and save your envelopes before closing it.");
}

function loadExchange() {
  if (memoryOnly) return exchange;
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return newExchange();
    const data = JSON.parse(saved);
    if (!Array.isArray(data.members) || !Array.isArray(data.envelopes)) throw new Error();
    return data;
  } catch {
    storageWarning();
    return exchange;
  }
}

async function updateExchange(operation) {
  // Supported browsers serialize edits and draws made from different organizer tabs.
  async function update() {
    const current = loadExchange();
    const next = await operation(current);
    if (!memoryOnly) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        storageWarning();
      }
    }
    exchange = next;
    renderExchange();
  }
  return navigator.locks ? navigator.locks.request(storageKey, update) : update();
}

function requireEditable(current) {
  if (current.envelopes.length) throw new Error("Choose Edit exchange to make changes after a draw.");
}

function node(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content != null) el.textContent = content;
  return el;
}

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "icon");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#i-" + name);
  svg.append(use);
  return svg;
}

function action(symbol, label, className, onClick, visibleText) {
  const button = node("button", className);
  button.type = "button";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.append(icon(symbol));
  if (visibleText) button.append(node("span", "", visibleText));
  button.addEventListener("click", onClick);
  return button;
}

function avatar(name) {
  const initials = name.trim().split(/\s+/u).filter((_, i, parts) => i === 0 || i === parts.length - 1)
    .map(part => [...part][0]).join("").toLocaleUpperCase();
  const mark = node("span", "avatar", initials);
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

const tabs = ["family", "couples", "envelopes"];
function showTab(key, focus = false) {
  for (const name of tabs) {
    const chosen = name === key;
    const tab = byId(name + "-tab");
    tab.setAttribute("aria-selected", String(chosen));
    tab.tabIndex = chosen ? 0 : -1;
    byId(name + "-panel").hidden = !chosen;
    if (focus && chosen) tab.focus();
  }
}

for (const [index, key] of tabs.entries()) {
  const tab = byId(key + "-tab");
  tab.addEventListener("click", () => showTab(key));
  tab.addEventListener("keydown", event => {
    const next = { ArrowRight: (index + 1) % 3, ArrowLeft: (index + 2) % 3, Home: 0, End: 2 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    showTab(tabs[next], true);
  });
}

function renderPartnerOptions() {
  const available = exchange.members.filter(member => !member.partnerId);
  const first = byId("partner-one");
  const second = byId("partner-two");
  const firstId = first.value;
  const secondId = second.value;
  for (const [select, value, other] of [[first, firstId, secondId], [second, secondId, firstId]]) {
    const options = available.filter(member => member.id !== other);
    select.replaceChildren(new Option("Choose a member", ""), ...options.map(member => new Option(member.name, member.id)));
    if (options.some(member => member.id === value)) select.value = value;
    select.disabled = drawing || exchange.envelopes.length > 0 || available.length < 2;
  }
  byId("add-couple").disabled = first.disabled || !first.value || !second.value;
}

byId("partner-one").addEventListener("change", renderPartnerOptions);
byId("partner-two").addEventListener("change", renderPartnerOptions);

function renderExchange() {
  const { members, envelopes } = exchange;
  const drawn = envelopes.length > 0;
  const locked = drawn || drawing;
  const family = byId("family-list");
  const couples = byId("couple-list");
  const mail = byId("envelope-list");
  family.replaceChildren();
  couples.replaceChildren();
  mail.replaceChildren();

  for (const member of members) {
    const row = node("li", "entry-row");
    row.append(avatar(member.name), node("span", "row-name", member.name));
    if (!locked) row.append(action("trash", "Remove " + member.name, "icon-button", () => removeMember(member)));
    family.append(row);
    if (member.partnerId && member.id < member.partnerId) {
      const partner = members.find(person => person.id === member.partnerId);
      if (!partner) continue;
      const pair = node("li", "entry-row");
      const heart = node("span", "avatar");
      heart.append(icon("heart"));
      pair.append(heart, node("span", "row-name couple-names", member.name + " & " + partner.name));
      if (!locked) pair.append(action("trash", "Remove couple " + member.name + " and " + partner.name, "icon-button", () => removeCouple(member, partner)));
      couples.append(pair);
    }
  }

  for (const { giverId, hash } of envelopes) {
    const member = members.find(person => person.id === giverId);
    if (!member) continue;
    const row = node("li", "entry-row");
    const actions = node("span", "row-actions");
    const copy = action("copy", "Copy gift link for " + member.name, "secondary-button", () => copyLink(member.name, hash, copy), "Copy link");
    if (!offline) actions.append(copy);
    actions.append(action("download", "Download envelope for " + member.name, "secondary-button", async () => {
      try {
        await downloadEnvelope(member.name, hash);
        tell("notice", "Envelope downloaded for " + member.name + ".");
      } catch {
        tell("draw-feedback", "The download could not finish. Try again or copy the gift link.");
      }
    }, "Save file"));
    row.append(avatar(member.name), node("span", "row-name", member.name), actions);
    mail.append(row);
  }

  byId("family-empty").hidden = members.length > 0;
  byId("couple-empty").hidden = couples.childElementCount > 0;
  byId("envelopes-empty").hidden = drawn;
  byId("envelope-hint").hidden = !drawn;
  for (const control of byId("name-form").elements) control.disabled = locked;
  renderPartnerOptions();
  tell("member-count", String(members.length));
  tell("couple-count", String(couples.childElementCount));
  tell("draw-state", drawn ? "Drawn" : "Not drawn");
  byId("draw-button").disabled = drawing;
  byId("edit-button").hidden = !drawn;
  tell("draw-label", drawing ? "Sealing envelopes..." : drawn ? "View envelopes" : "Draw names");
}

const normalizeName = name => name.trim().replace(/\s+/gu, " ").normalize("NFC");

byId("name").addEventListener("input", () => {
  byId("name").removeAttribute("aria-invalid");
  tell("family-feedback", "");
});

byId("name-form").addEventListener("submit", async event => {
  event.preventDefault();
  const input = byId("name");
  const name = normalizeName(input.value);
  try {
    await updateExchange(current => {
      requireEditable(current);
      if (!name) throw new Error("Enter a name to add a family member.");
      if (current.members.some(member => member.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        throw new Error("That name is already on the list. Add an initial or a nickname to tell them apart.");
      }
      const id = [...crypto.getRandomValues(new Uint32Array(3))].map(n => n.toString(16).padStart(8, "0")).join("");
      return { ...current, members: [...current.members, { id, name, partnerId: null }] };
    });
    input.value = "";
    tell("family-feedback", "");
    tell("notice", name + " added to the family list.");
    if (!memoryOnly) tell("draw-feedback", "");
  } catch (error) {
    input.setAttribute("aria-invalid", "true");
    tell("family-feedback", error.message);
  }
  input.focus();
});

async function removeMember(member) {
  try {
    await updateExchange(current => {
      requireEditable(current);
      return { ...current, members: current.members.filter(person => person.id !== member.id)
        .map(person => person.partnerId === member.id ? { ...person, partnerId: null } : person) };
    });
    tell("family-feedback", "");
    tell("notice", member.name + " removed.");
    if (!memoryOnly) tell("draw-feedback", "");
    byId("name").focus();
  } catch (error) {
    tell("family-feedback", error.message);
  }
}

byId("couple-form").addEventListener("submit", async event => {
  event.preventDefault();
  const first = byId("partner-one").value;
  const second = byId("partner-two").value;
  try {
    await updateExchange(current => {
      requireEditable(current);
      const eligible = current.members.filter(member => !member.partnerId && [first, second].includes(member.id));
      if (first === second || eligible.length !== 2) throw new Error("Choose two different family members who are available.");
      return { ...current, members: current.members.map(person => {
        if (person.id === first) return { ...person, partnerId: second };
        if (person.id === second) return { ...person, partnerId: first };
        return person;
      }) };
    });
    tell("couple-feedback", "");
    tell("notice", "Couple added. These two will never draw each other.");
    if (!memoryOnly) tell("draw-feedback", "");
    if (byId("partner-one").disabled) byId("couples-tab").focus();
    else byId("partner-one").focus();
  } catch (error) {
    tell("couple-feedback", error.message);
  }
});

async function removeCouple(first, second) {
  try {
    await updateExchange(current => {
      requireEditable(current);
      return { ...current, members: current.members.map(person =>
        (person.id === first.id && person.partnerId === second.id) || (person.id === second.id && person.partnerId === first.id)
          ? { ...person, partnerId: null } : person) };
    });
    tell("couple-feedback", "");
    tell("notice", "Couple removed.");
    if (!memoryOnly) tell("draw-feedback", "");
    byId("partner-one").focus();
  } catch (error) {
    tell("couple-feedback", error.message);
  }
}

function celebrate() {
  const holder = byId("confetti");
  if (!holder || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#cc4240", "#e7bb59", "#398068", "#e5a89e", "#fcf6dd"];
  holder.replaceChildren();
  const flakes = Array.from({ length: 36 }, (_, i) => {
    const flake = node("span");
    flake.style.setProperty("--x", Math.random() * 100 + "vw");
    flake.style.setProperty("--delay", Math.random() * 0.45 + "s");
    flake.style.setProperty("--color", colors[i % colors.length]);
    return flake;
  });
  holder.append(...flakes);
  setTimeout(() => flakes.forEach(flake => flake.remove()), 3300);
}

byId("draw-button").addEventListener("click", async () => {
  if (drawing) return;
  if (exchange.envelopes.length) {
    showTab("envelopes", true);
    return;
  }
  drawing = true;
  renderExchange();
  try {
    await updateExchange(async current => {
      if (current.envelopes.length) return current;
      const names = new Map(current.members.map(person => [person.id, person.name]));
      const draw = drawNames(current.members);
      const envelopes = await Promise.all(draw.map(async ({ giverId, recipientId }) => ({
        giverId, hash: await createGiftHash(names.get(giverId), names.get(recipientId)),
      })));
      return { ...current, envelopes };
    });
    if (!memoryOnly) tell("draw-feedback", "");
    tell("notice", "The draw is ready. Each person has a sealed envelope.");
    showTab("envelopes", true);
    celebrate();
  } catch (error) {
    tell("draw-feedback", error.message);
  } finally {
    drawing = false;
    renderExchange();
  }
});

byId("edit-button").addEventListener("click", () => byId("edit-dialog").showModal());
byId("cancel-edit").addEventListener("click", () => byId("edit-dialog").close());
byId("confirm-edit").addEventListener("click", async () => {
  byId("edit-dialog").close();
  await updateExchange(current => ({ ...current, envelopes: [] }));
  showTab("family");
  byId("name").focus();
  if (!memoryOnly) tell("draw-feedback", "");
  tell("notice", "Your exchange is ready to edit.");
});

async function copyLink(name, hash, button) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = hash;
  try {
    await navigator.clipboard.writeText(url.href);
    button.replaceChildren(icon("check"), node("span", "", "Copied"));
    button.classList.add("copied");
    tell("notice", "Gift link copied for " + name + ".");
    setTimeout(() => {
      button.replaceChildren(icon("copy"), node("span", "", "Copy link"));
      button.classList.remove("copied");
    }, 2000);
  } catch {
    byId("copy-url").value = url.href;
    byId("copy-dialog").showModal();
    byId("copy-url").focus();
    byId("copy-url").select();
  }
}

byId("close-copy").addEventListener("click", () => byId("copy-dialog").close());
byId("help-button").addEventListener("click", () => byId("help-dialog").showModal());
byId("close-help").addEventListener("click", () => byId("help-dialog").close());

function setEnvelopeOpen(open) {
  byId("gift-sealed").hidden = open;
  byId("gift-open").hidden = !open;
  tell("gift-recipient", open && gift ? gift.recipientName : "");
}

byId("reveal-button").addEventListener("click", () => {
  if (!gift) return;
  setEnvelopeOpen(true);
  tell("notice", "Your recipient is " + gift.recipientName + ".");
  byId("gift-hide").focus();
  celebrate();
});

byId("gift-hide").addEventListener("click", () => {
  setEnvelopeOpen(false);
  tell("notice", "Envelope closed.");
  byId("reveal-button").focus();
});

async function route() {
  const version = ++routeVersion;
  const hash = location.hash;
  const visiting = Boolean(hash);
  gift = undefined;
  tell("notice", "");
  byId("organizer").hidden = visiting;
  byId("reveal").hidden = !visiting;
  document.body.classList.toggle("gift-view", visiting);
  if (!visiting) {
    exchange = loadExchange();
    renderExchange();
    showTab(exchange.envelopes.length ? "envelopes" : "family");
    return;
  }
  byId("gift-error").hidden = true;
  byId("gift-open").hidden = true;
  byId("gift-sealed").hidden = true;
  tell("gift-to", "");
  tell("gift-recipient", "");
  try {
    const result = await readGiftHash(hash);
    if (version !== routeVersion) return;
    gift = result;
    tell("gift-to", result.giverName);
    setEnvelopeOpen(false);
  } catch {
    if (version === routeVersion) byId("gift-error").hidden = false;
  }
}

window.addEventListener("hashchange", route);
window.addEventListener("storage", event => {
  if (!location.hash && (event.key === storageKey || event.key === null)) {
    exchange = loadExchange();
    renderExchange();
  }
});
if (offline) {
  tell("envelope-hint", "Save each giver’s envelope and send them the file. It opens in a browser, even offline. Anyone holding the file can reveal that assignment.");
}
route();
