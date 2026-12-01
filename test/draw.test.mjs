import assert from "node:assert/strict";
import test from "node:test";
import { createGiftHash, drawNames, readGiftHash } from "../dist/draw.js";

function family(count, couples = 0) {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i),
    name: "Member " + i,
    partnerId: i < couples * 2 ? String(i % 2 === 0 ? i + 1 : i - 1) : null,
  }));
}

test("each person gives and receives once, with self and couples excluded", () => {
  for (let size = 2; size <= 9; size++) {
    for (let couples = 0; couples <= Math.floor(size / 2); couples++) {
      const members = family(size, couples);
      if (size <= 3 && couples > 0) {
        assert.throws(() => drawNames(members), /impossible/);
        continue;
      }
      for (let i = 0; i < 10; i++) {
        const pairs = drawNames(members);
        const expected = members.map(member => member.id);
        assert.deepEqual(pairs.map(pair => pair.giverId), expected);
        assert.deepEqual(pairs.map(pair => pair.recipientId).sort(), [...expected].sort());
        for (const { giverId, recipientId } of pairs) {
          assert.notEqual(giverId, recipientId);
          assert.notEqual(members.find(member => member.id === giverId).partnerId, recipientId);
        }
      }
    }
  }
});

test("rejects invalid members, self-partners and incomplete couples", () => {
  assert.throws(() => drawNames([]), /at least two/);
  assert.throws(() => drawNames(family(1)), /at least two/);
  const [a, b] = family(2);
  assert.throws(() => drawNames([a, a]), /unique ID/);
  assert.throws(() => drawNames([a, { ...b, name: " " }]), /needs a name/);
  for (const partnerId of [a.id, b.id, "missing"]) {
    assert.throws(() => drawNames([{ ...a, partnerId }, b]), /couple/);
  }
});

test("each gift hash opens independently on a project URL and retains Unicode names", async () => {
  const giverName = "Björn & Mei 🎄";
  const recipientName = "Zoë / 林";
  const hash = await createGiftHash(giverName, recipientName);
  const url = new URL(hash, "https://example.github.io/secret-santa/");
  assert.equal(url.pathname, "/secret-santa/");
  assert.equal(url.search, "");
  assert.match(url.hash, /^#gift=v1\.[A-Za-z0-9_-]+$/);
  assert.deepEqual(await readGiftHash(url.hash), { giverName, recipientName });
  assert.notEqual(await createGiftHash(giverName, recipientName), hash);
});

test("rejects incomplete or corrupted gift links", async () => {
  const hash = await createGiftHash("Eve", "Noël");
  const splitAt = Math.floor(hash.length / 2);
  const changed = hash.slice(0, splitAt) + (hash[splitAt] === "a" ? "b" : "a") + hash.slice(splitAt + 1);
  for (const invalid of ["", "#gift=", "#gift=v2.abc", "#gift=v1.!", hash.slice(0, -2), changed]) {
    await assert.rejects(readGiftHash(invalid), /incomplete or invalid/);
  }
  await assert.rejects(createGiftHash("Eve", " "), /Both names/);
});
