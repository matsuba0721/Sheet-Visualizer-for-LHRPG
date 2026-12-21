import test from "node:test";
import assert from "node:assert/strict";
import rules from "./party-rules.js";

const members = (count) => Array.from({ length: count }, (_, index) => ({ id: index + 1 }));

test("party types use the specified slot and member limits", () => {
  assert.deepEqual(rules.types.map(({ id, slots, members }) => [id, slots, members]), [
    ["party", 1, 6], ["half", 2, 12], ["full", 4, 24], ["double", 8, 48], ["legion", 16, 96]
  ]);
  assert.equal(rules.infer(6).id, "party");
  assert.equal(rules.infer(7).id, "half");
  assert.equal(rules.infer(13).id, "full");
  assert.equal(rules.infer(25).id, "double");
  assert.equal(rules.infer(49).id, "legion");
  assert.throws(() => rules.validate({ type: "party", members: members(7) }), /最大6名/);
  assert.throws(() => rules.validate({ type: "legion", members: members(97) }), /最大96名/);
});

test("legacy parties infer slots and quota reports remaining capacity", () => {
  const parties = [{ members: members(6) }, { type: "half", members: members(12) }, { type: "full", members: members(24) }];
  assert.equal(rules.used(parties), 7);
  assert.equal(rules.remaining(parties), 43);
  assert.equal(rules.normalize({ members: members(13) }).type, "full");
});

function mockApi(quota = null, party = null) {
  const writes = [];
  const api = {
    doc: (...args) => args.slice(1).join("/"),
    collection: (...args) => args.slice(1).join("/"),
    getDocs: async () => ({ docs: [] }),
    serverTimestamp: () => "timestamp",
    runTransaction: async (db, callback) => callback({
      get: async (ref) => {
        const value = ref.includes("partyQuota") ? quota : party;
        return { exists: () => value !== null, data: () => value };
      },
      set: (ref, value) => { writes.push(["set", ref, value]); if (ref.includes("partyQuota")) quota = value; },
      delete: (ref) => writes.push(["delete", ref])
    })
  };
  return { api, writes };
}

test("saving atomically reserves slots and refuses a save over 50", async () => {
  const { api, writes } = mockApi({ used: 48 });
  await assert.rejects(rules.save(api, {}, "uid", { name: "レイド", type: "full", members: members(24) }, []), /残り2枠/);
  assert.equal(writes.length, 0);
  await rules.save(api, {}, "uid", { name: "半レイド", type: "half", members: members(12) }, []);
  assert.equal(writes[0][2].used, 50);
  assert.equal(writes[1][2].slots, 2);
});

test("deleting a party releases its slots and is idempotent", async () => {
  const { api, writes } = mockApi({ used: 16 }, { type: "legion", members: members(96) });
  await rules.remove(api, {}, "uid", "party", []);
  assert.equal(writes[0][2].used, 0);
  assert.deepEqual(writes[1], ["delete", "users/uid/parties/party"]);
});
