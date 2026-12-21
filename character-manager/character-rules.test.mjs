import test from "node:test";
import assert from "node:assert/strict";
import { calculateBase, calculateAllocation, calculateSkillBases, calculateSkillRoll, parseModifier, calculateAdjustedAbilities, calculateParameterBases } from "./character-rules.js";

const raceCases = [
  ["エルフ", [0, 1, 1, 0], 8, 1],
  ["ドワーフ", [1, 0, 1, 0], 16, 0],
  ["ハーフアルヴ", [0, 1, 0, 1], 8, 1],
  ["猫人族", [1, 1, 0, 0], 8, 1],
  ["狼牙族", [2, 0, 0, 0], 16, 0],
  ["狐尾族", [0, 0, 1, 1], 8, 1],
  ["法儀族", [0, 0, 0, 2], 0, 2]
];
const classCases = [
  ["守護戦士", [4, 2, 1, 3], 50, 8],
  ["武士", [4, 2, 2, 2], 50, 8],
  ["武闘家", [4, 4, 2, 0], 55, 9],
  ["施療神官", [3, 0, 4, 3], 40, 6],
  ["森呪遣い", [2, 1, 4, 3], 35, 5],
  ["神祇官", [1, 3, 4, 2], 40, 5],
  ["暗殺者", [2, 4, 3, 1], 40, 5],
  ["盗剣士", [3, 4, 2, 1], 40, 6],
  ["吟遊詩人", [2, 4, 2, 2], 40, 5],
  ["妖術師", [0, 3, 3, 4], 35, 4],
  ["召喚術師", [1, 2, 3, 4], 35, 5],
  ["付与術師", [2, 2, 2, 4], 35, 4]
];

test("all races and classes use the specified base values and CR growth", () => {
  for (const [race, raceAbilities, raceHp, fate] of raceCases) {
    for (const [mainClass, classAbilities, classHp, growth] of classCases) {
      for (const rank of [1, 3]) {
        const values = raceAbilities.map((value, i) => value + classAbilities[i]);
        assert.deepEqual(calculateBase({ race, mainClass, rank }), {
          str: values[0], dex: values[1], pow: values[2], int: values[3],
          hp: raceHp + classHp + growth * (rank - 1), fate
        }, `${race} ${mainClass} CR${rank}`);
      }
    }
  }
});

test("human gains one point in each of two different chosen abilities", () => {
  assert.deepEqual(calculateBase({
    race: "ヒューマン", mainClass: "守護戦士", rank: 2, humanAbility1: "str", humanAbility2: "int"
  }), { str: 5, dex: 2, pow: 1, int: 4, hp: 66, fate: 1 });
  for (const choices of [["str", "str"], ["str", ""], ["str", "invalid"]]) {
    assert.equal(calculateBase({ race: "ヒューマン", mainClass: "守護戦士", rank: 1, humanAbility1: choices[0], humanAbility2: choices[1] }), null);
  }
});

test("unknown values and invalid ranks do not produce a calculation", () => {
  for (const rank of ["", "0", "1.5", "1000"]) {
    assert.equal(calculateBase({ race: "エルフ", mainClass: "守護戦士", rank }), null);
  }
  assert.equal(calculateBase({ race: "未対応", mainClass: "守護戦士", rank: 1 }), null);
  assert.equal(calculateBase({ race: "エルフ", mainClass: "未対応", rank: 1 }), null);
  assert.equal(calculateBase({ race: "constructor", mainClass: "守護戦士", rank: 1 }), null);
});

test("five points are allocated to ability basics and scores round down", () => {
  const base = calculateBase({ race: "狐尾族", mainClass: "守護戦士", rank: 1 });
  assert.deepEqual(calculateAllocation(base, { str: "3", dex: "1", pow: "1", int: "0" }), {
    status: "complete", remaining: 0,
    values: { str: 7, dex: 3, pow: 3, int: 4 },
    scores: { str: 2, dex: 1, pow: 1, int: 1 }
  });
  const partial = calculateAllocation(base, { str: "0", dex: "1", pow: "0", int: "0" });
  assert.equal(partial.status, "incomplete");
  assert.equal(partial.remaining, 4);
  assert.equal(partial.scores.int, 1);
});

test("human racial bonus is applied before the seven point limit", () => {
  const base = calculateBase({ race: "ヒューマン", mainClass: "守護戦士", rank: 1, humanAbility1: "str", humanAbility2: "int" });
  assert.equal(calculateAllocation(base, { str: "3", dex: "0", pow: "0", int: "0" }).status, "invalid");
  assert.deepEqual(calculateAllocation(base, { str: "2", dex: "1", pow: "1", int: "1" }), {
    status: "complete", remaining: 0,
    values: { str: 7, dex: 3, pow: 2, int: 5 },
    scores: { str: 2, dex: 1, pow: 0, int: 1 }
  });
});

test("invalid and pending allocations never produce ability scores", () => {
  const base = calculateBase({ race: "エルフ", mainClass: "武士", rank: 1 });
  for (const str of ["-1", "1.5", "6", ""]) {
    assert.equal(calculateAllocation(base, { str, dex: "0", pow: "0", int: "0" }).status, "invalid");
  }
  assert.equal(calculateAllocation(base, { str: "2", dex: "2", pow: "2", int: "0" }).status, "invalid");
  assert.equal(calculateAllocation(null, { str: "1", dex: "0", pow: "0", int: "0" }).status, "pending");
});

test("skill bases use their corresponding abilities and highest score for accuracy", () => {
  assert.deepEqual(calculateSkillBases({ str: 1, dex: 2, pow: 3, int: 4 }), {
    motion: 1, endurance: 1, disarm: 2, operation: 2, perception: 3,
    negotiation: 3, knowledge: 4, analysis: 4, accuracy: 4, evasion: 2, resistance: 3
  });
  for (const ability of ["str", "dex", "pow", "int"]) {
    const scores = { str: 0, dex: 0, pow: 0, int: 0, [ability]: 3 };
    assert.equal(calculateSkillBases(scores).accuracy, 3);
  }
  assert.equal(calculateSkillBases({ str: 2, dex: 2, pow: 1, int: 0 }).accuracy, 2);
  assert.equal(calculateSkillBases({ str: 0, dex: 0, pow: 0, int: 0 }).accuracy, 0);
});

test("skill bases are unavailable without valid ability scores", () => {
  assert.equal(calculateSkillBases(undefined), null);
  assert.equal(calculateSkillBases({ str: 1, dex: 1, pow: 1 }), null);
  assert.equal(calculateSkillBases({ str: -1, dex: 1, pow: 1, int: 1 }).motion, -1);
  assert.equal(calculateSkillBases({ str: 1.5, dex: 1, pow: 1, int: 1 }), null);
});

test("ability modifiers apply after allocation and CR growth and affect skills", () => {
  const base = calculateBase({ race: "狐尾族", mainClass: "守護戦士", rank: 4 });
  const allocation = calculateAllocation(base, { str: "3", dex: "1", pow: "1", int: "0" }, 4);
  const adjusted = calculateAdjustedAbilities(allocation.values, { str: "2", dex: "0", pow: "-8", int: "-1" });
  assert.deepEqual(adjusted.values, { str: 12, dex: 6, pow: -2, int: 6 });
  assert.deepEqual(adjusted.scores, { str: 4, dex: 2, pow: -1, int: 2 });
  const skills = calculateSkillBases(adjusted.scores);
  assert.equal(skills.accuracy, 4);
  assert.deepEqual(calculateSkillRoll(skills.perception, "0", "0"), { expression: "0+2D" });
  assert.deepEqual(calculateSkillRoll(skills.perception, "3", "0"), { expression: "2+2D" });
});

test("parameter bases use adjusted ability scores and independent initial values", () => {
  const base = calculateBase({ race: "狐尾族", mainClass: "守護戦士", rank: 4 });
  const adjusted = calculateAdjustedAbilities(
    { str: 10, dex: 6, pow: 6, int: 7 },
    { str: "2", dex: "0", pow: "-8", int: "-1" }
  );
  assert.deepEqual(calculateParameterBases(base, adjusted.scores), {
    hp: 82, fate: 1, attack: 0, magic: 0, healing: 0,
    physicalDefense: 8, magicDefense: 4, initiative: 6
  });
  assert.deepEqual(calculateParameterBases(null, null), {
    hp: null, fate: null, attack: 0, magic: 0, healing: 0,
    physicalDefense: null, magicDefense: null, initiative: null
  });
});

test("modifier validation rejects empty, fractional and out-of-range values", () => {
  for (const value of ["", "1.5", "10000", "-10000", null, undefined]) assert.equal(parseModifier(value), null);
  assert.equal(parseModifier("-9999"), -9999);
  assert.equal(parseModifier("0"), 0);
  assert.equal(calculateAdjustedAbilities({ str: 1, dex: 1, pow: 1, int: 1 }, { str: "", dex: "0", pow: "0", int: "0" }), null);
  assert.equal(calculateAdjustedAbilities(null, { str: "0", dex: "0", pow: "0", int: "0" }), null);
});

test("CR growth increases each ability after the initial seven point limit", () => {
  const base = calculateBase({ race: "狐尾族", mainClass: "守護戦士", rank: 4 });
  const allocation = { str: "3", dex: "1", pow: "1", int: "0" };
  const result = calculateAllocation(base, allocation, 4);
  assert.equal(result.status, "complete");
  assert.deepEqual(result.values, { str: 10, dex: 6, pow: 6, int: 7 });
  assert.deepEqual(result.scores, { str: 3, dex: 2, pow: 2, int: 2 });
  assert.equal(calculateAllocation(base, { ...allocation, str: "4" }, 4).status, "invalid");
  assert.equal(calculateAllocation(base, allocation, "").status, "pending");
});

test("skill roll expressions combine fixed and dice modifiers", () => {
  assert.deepEqual(calculateSkillRoll(2, "0", "0"), { expression: "2+2D" });
  assert.deepEqual(calculateSkillRoll(2, "1", "1"), { expression: "3+3D" });
  assert.deepEqual(calculateSkillRoll(2, "-9", "-2"), { expression: "0+0D" });
  assert.deepEqual(calculateSkillRoll(undefined, "0", "0"), { expression: "—" });
  for (const [fixed, dice] of [["", "0"], ["1.5", "0"], ["0", "-3"], ["10000", "0"], ["0", "10000"]]) {
    assert.ok(calculateSkillRoll(2, fixed, dice).error);
  }
});
