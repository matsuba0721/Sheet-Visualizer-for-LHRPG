import test from "node:test";
import assert from "node:assert/strict";
import profile from "./profile.js";

test("profile defaults and edits use supported icons and hex colors", () => {
  assert.equal(profile.icons.length, 12);
  assert.equal(profile.icon("invalid"), "guardian");
  assert.equal(profile.icon("bard"), "bard");
  assert.equal(profile.color("invalid"), "#d4975d");
  assert.equal(profile.color("#ABCDEF"), "#abcdef");
  assert.equal(profile.name("  冒険者  "), "冒険者");
  assert.deepEqual(profile.from({ email: "example@test.com" }, {}), { accountName: "example", avatarIcon: "guardian", avatarColor: "#d4975d" });
  assert.deepEqual(profile.from({ email: "example@test.com" }, null), { accountName: "example", avatarIcon: "guardian", avatarColor: "#d4975d" });
});

test("icon contrast follows background luminance", () => {
  assert.equal(profile.variant("#ffffff"), "dark");
  assert.equal(profile.variant("#252d2d"), "light");
  assert.match(profile.iconUrl("bard", "#ffffff"), /dark\/bard\.png$/);
  assert.match(profile.iconUrl("guardian", "#252d2d"), /light\/guardian\.png$/);
});

test("account menu keyboard navigation wraps and supports Home and End", () => {
  assert.equal(profile.menuIndex(0, "ArrowDown", 2), 1);
  assert.equal(profile.menuIndex(1, "ArrowDown", 2), 0);
  assert.equal(profile.menuIndex(0, "ArrowUp", 2), 1);
  assert.equal(profile.menuIndex(1, "Home", 2), 0);
  assert.equal(profile.menuIndex(0, "End", 2), 1);
});
