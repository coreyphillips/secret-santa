function validName(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function randomIndex(length) {
  const limit = 2 ** 32 - ((2 ** 32) % length);
  const value = new Uint32Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);
  return value[0] % length;
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export function drawNames(members) {
  if (!Array.isArray(members) || members.length < 2) {
    throw new Error("Add at least two family members before drawing names.");
  }
  const byId = new Map();
  for (const member of members) {
    if (!member || !validName(member.id) || !validName(member.name) || byId.has(member.id)) {
      throw new Error("Every family member needs a name and a unique ID.");
    }
    byId.set(member.id, member);
  }
  for (const { id, partnerId } of members) {
    if (partnerId != null && (partnerId === id || byId.get(partnerId)?.partnerId !== id)) {
      throw new Error("Each couple must include two different members who list each other as partners.");
    }
  }

  const ids = [...byId.keys()];
  const candidates = new Map(members.map(({ id, partnerId }) => [
    id,
    shuffle(ids.filter(candidate => candidate !== id && candidate !== partnerId)),
  ]));
  const giverFor = new Map();

  // Move earlier givers to other eligible recipients when a new giver needs their spot.
  function assign(giver, visited) {
    for (const recipient of candidates.get(giver)) {
      if (visited.has(recipient)) continue;
      visited.add(recipient);
      if (!giverFor.has(recipient) || assign(giverFor.get(recipient), visited)) {
        giverFor.set(recipient, giver);
        return true;
      }
    }
    return false;
  }

  for (const giver of shuffle([...ids])) {
    if (!assign(giver, new Set())) {
      throw new Error("A draw is impossible with these couples. Add another family member or change the couples.");
    }
  }
  const recipientFor = new Map([...giverFor].map(([recipient, giver]) => [giver, recipient]));
  return ids.map(giverId => ({ giverId, recipientId: recipientFor.get(giverId) }));
}

const hashPrefix = "#gift=v1.";
const keySize = 32;
const ivSize = 12;
const tagSize = 16;
const badLink = "This gift link is incomplete or invalid. Ask your organizer to copy it again.";

function toBase64Url(bytes) {
  let result = "";
  for (const byte of bytes) result += String.fromCharCode(byte);
  return btoa(result).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) throw new Error(badLink);
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  if (toBase64Url(bytes) !== text) throw new Error(badLink);
  return bytes;
}

function cryptoApi() {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Open this site using HTTPS or localhost to use gift links.");
  }
  return globalThis.crypto.subtle;
}

export async function createGiftHash(giverName, recipientName) {
  if (!validName(giverName) || !validName(recipientName)) {
    throw new Error("Both names are needed to make a gift link.");
  }
  const api = cryptoApi();
  const rawKey = crypto.getRandomValues(new Uint8Array(keySize));
  const iv = crypto.getRandomValues(new Uint8Array(ivSize));
  const key = await api.importKey("raw", rawKey, "AES-GCM", false, ["encrypt"]);
  const data = new TextEncoder().encode(JSON.stringify([giverName, recipientName]));
  const sealed = new Uint8Array(await api.encrypt({ name: "AES-GCM", iv }, key, data));

  // The fragment is a bearer secret. Each link carries the key for exactly one draw slip.
  const envelope = new Uint8Array(keySize + ivSize + sealed.length);
  envelope.set(rawKey);
  envelope.set(iv, keySize);
  envelope.set(sealed, keySize + ivSize);
  return hashPrefix + toBase64Url(envelope);
}

export async function readGiftHash(hash) {
  const api = cryptoApi();
  try {
    if (typeof hash !== "string" || !hash.startsWith(hashPrefix)) throw new Error(badLink);
    const envelope = fromBase64Url(hash.slice(hashPrefix.length));
    if (envelope.length <= keySize + ivSize + tagSize) throw new Error(badLink);
    const key = await api.importKey("raw", envelope.subarray(0, keySize), "AES-GCM", false, ["decrypt"]);
    const iv = envelope.subarray(keySize, keySize + ivSize);
    const opened = await api.decrypt({ name: "AES-GCM", iv }, key, envelope.subarray(keySize + ivSize));
    const names = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(opened));
    if (!Array.isArray(names) || names.length !== 2 || !names.every(validName)) throw new Error(badLink);
    return { giverName: names[0], recipientName: names[1] };
  } catch {
    throw new Error(badLink);
  }
}
