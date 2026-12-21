import test from "node:test";
import assert from "node:assert/strict";
import cloud from "./cloud.js";

const member = (id, date = "2026-01-01T00:00:00.000Z") => ({ id, url: `https://lhrpg.com/lhz/pc?id=${id}`, characterName: `冒険者${id}`, playerName: "", tags: "", date, isActive: false, activePanel: "skill" });

test("state sanitizes official URLs, deduplicates IDs and supports old URL history", () => {
  assert.deepEqual(cloud.sanitizeCharacters([member(1), member(1), { ...member(2), url: "https://example.com/" }]), [member(1), member(2)]);
  assert.equal(cloud.sanitizeCharacters(["https://lhrpg.com/lhz/sheets/42.html"])[0].id, 42);
  assert.equal(cloud.characterUrl("https://lhrpg.com.evil.test/lhz/pc?id=1"), "");
  assert.equal(cloud.characterUrl("https://lhrpg.com/lhz/pc_skill?id=2"), "https://lhrpg.com/lhz/pc_skill?id=2");
});

test("cloud state takes priority for displayed characters only", () => {
  const remote = { displayed: [member(1)], history: [member(1)] };
  const local = { displayed: [member(2)], history: [member(2)] };
  assert.deepEqual(cloud.mergeState(remote, local).displayed, [member(1)]);
  assert.deepEqual(cloud.mergeState(remote, local, true).displayed, [member(2)]);
  assert.deepEqual(cloud.mergeState(remote, local), { displayed: [member(1)] });
  assert.deepEqual(cloud.mergeState({ displayed: [], history: [] }, local).displayed, [member(2)]);
});

test("account state is isolated and survives clearing the active mirror", () => {
  const values = new Map();
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  cloud.writeAccountState(storage, "first", [member(1)], 1000);
  cloud.writeAccountState(storage, "second", [member(2)], 2000);
  assert.deepEqual(cloud.readAccountState(storage, "first"), { displayed: [member(1)], updatedAt: 1000 });
  assert.deepEqual(cloud.readAccountState(storage, "second"), { displayed: [member(2)], updatedAt: 2000 });
  storage.removeItem("lastViewedCharacterUrls");
  assert.equal(cloud.readAccountState(storage, "first").displayed[0].id, 1);
  cloud.clearAccountState(storage, "first");
  assert.equal(cloud.readAccountState(storage, "first"), null);
});

test("newer local state wins, legacy local recovers empty cloud, and invalid sheet URLs use the character ID", () => {
  const remote = { displayed: [], updatedAt: { seconds: 10 } };
  const local = { displayed: [member(1)], updatedAt: 11000 };
  assert.deepEqual(cloud.mergeState(remote, local).displayed, [member(1)]);
  assert.deepEqual(cloud.mergeState(remote, { displayed: [member(1)] }).displayed, [member(1)]);
  assert.deepEqual(cloud.mergeState({ displayed: [member(2)], updatedAt: 12000 }, local).displayed, [member(2)]);
  assert.equal(cloud.sanitizeCharacters([{ ...member(1), url: "http://lhrpg.com/lhz/pc?id=1" }])[0].url, "https://lhrpg.com/lhz/pc?id=1");
  assert.equal(cloud.sanitizeCharacters([{ ...member(1), url: "https://lhrpg.com/lhz/pc?id=99" }])[0].url, "https://lhrpg.com/lhz/pc?id=1");
});

test("party names and members are validated without losing current characters", () => {
  assert.equal(cloud.partyName("  冒険  "), "冒険");
  assert.deepEqual(cloud.sanitizeParty({ name: " 冒険 ", members: [member(1), member(2)] }), { name: "冒険", members: [member(1), member(2)], type: "party", slots: 1 });
  assert.equal(cloud.sanitizeParty({ name: " ", members: [member(1)] }), null);
  assert.equal(cloud.sanitizeParty({ name: "冒険", members: [] }), null);
  assert.equal(cloud.sanitizeParty({ name: "冒険", members: Array.from({ length: 7 }, (_, index) => member(index + 1)) }), null);
  assert.equal(cloud.sanitizeParty({ name: "レイド", type: "legion", members: Array.from({ length: 96 }, (_, index) => member(index + 1)) }).slots, 16);
});
