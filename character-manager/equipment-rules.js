export const equipmentSlots = [
  ["hand1", "手スロット1", ["片手", "両手"]],
  ["hand2", "手スロット2", ["片手", "両手"]],
  ["armor", "防具スロット", ["重鎧", "中鎧", "軽鎧"]],
  ["support1", "補助装備スロット1", ["補助装備"]],
  ["support2", "補助装備スロット2", ["補助装備"]],
  ["support3", "補助装備スロット3", ["補助装備"]],
  ["bag", "鞄スロット", ["鞄"]]
];

export function emptyEquipment() {
  return { slots: Object.fromEntries(equipmentSlots.map(([key]) => [key, { name: "", tags: "", notes: "" }])), extraSlots: 0, items: [] };
}

export function validEquipment(data) {
  const validItem = (item) => item && typeof item === "object" &&
    ["name", "tags", "notes"].every((key) => typeof item[key] === "string" && item[key].length <= 20000);
  return data && typeof data === "object" && data.slots && typeof data.slots === "object" &&
    equipmentSlots.every(([key]) => validItem(data.slots[key])) &&
    Number.isInteger(data.extraSlots) && data.extraSlots >= 0 && data.extraSlots <= 999 &&
    Array.isArray(data.items) && data.items.length <= 2000 && data.items.every(validItem);
}

export function equipmentWarnings(data) {
  if (!validEquipment(data)) return ["スロットのデータまたは追加枠数が不正です。"];
  const tags = (item) => item.tags.split(/[、,，\s［］\[\]]+/).filter(Boolean);
  const filled = (item) => Boolean(item.name.trim() || item.tags.trim() || item.notes.trim());
  const warnings = [];
  for (const [key, label, allowed] of equipmentSlots) {
    const item = data.slots[key];
    if (filled(item) && !allowed.some((tag) => tags(item).includes(tag))) warnings.push(`${label}は［${allowed.join("］［")}］タグのアイテムを装備してください。`);
  }
  const h1 = data.slots.hand1;
  const h2 = data.slots.hand2;
  if ((tags(h1).includes("両手") && filled(h2)) || (tags(h2).includes("両手") && filled(h1))) warnings.push("［両手］のアイテムは手スロットを2つ使用します。");
  for (const tag of ["頭部", "腕部", "脚部", "外套"]) {
    if (["support1", "support2", "support3"].filter((key) => filled(data.slots[key]) && tags(data.slots[key]).includes(tag)).length > 1) warnings.push(`［${tag}］の補助装備が重複しています。`);
  }
  if (data.items.slice(2 + data.extraSlots).some(filled)) warnings.push("所持品スロットの上限を超えています。");
  return warnings;
}

export function importEquipment(data) {
  for (const key of ["hand1", "hand2", "armor", "support_item1", "support_item2", "support_item3", "bag", "items"]) {
    if (!Object.hasOwn(data, key)) throw new Error(`キャラクターJSONに${key}がありません。装備の取り込みを中止しました。`);
  }
  const item = (value, label) => {
    if (value === null || value === undefined) return { name: "", tags: "", notes: "" };
    if (typeof value !== "object" || Array.isArray(value) || typeof value.name !== "string" ||
        !Array.isArray(value.tags) || !value.tags.every((tag) => typeof tag === "string")) {
      throw new Error(`${label}のアイテムデータが不正です。`);
    }
    const notes = [];
    for (const [key, title] of [["alias", "別名"], ["type", "種別"], ["item_rank", "ランク"], ["physical_attack", "攻撃力"], ["magic_attack", "魔力"], ["physical_defense", "物理防御"], ["magic_defense", "魔法防御"], ["hit", "命中"], ["action", "行動力"], ["range", "射程"], ["timing", "タイミング"], ["target", "対象"], ["roll", "判定"], ["price", "価格"], ["function", "効果"], ["prefix_function", "接頭語効果"]]) {
      if (value[key] !== undefined && value[key] !== null && value[key] !== "") {
        if (!["string", "number"].includes(typeof value[key])) throw new Error(`${label}の${title}が不正です。`);
        notes.push(`${title}：${value[key]}`);
      }
    }
    return { name: value.name, tags: value.tags.join("、"), notes: notes.join("\n") };
  };
  const equipment = emptyEquipment();
  for (const [key, source] of [["hand1", "hand1"], ["hand2", "hand2"], ["armor", "armor"], ["support1", "support_item1"], ["support2", "support_item2"], ["support3", "support_item3"], ["bag", "bag"]]) {
    equipment.slots[key] = item(data[source], source);
  }
  if (!Array.isArray(data.items)) throw new Error("所持品データが不正です。");
  equipment.items = data.items.map((value, index) => item(value, `所持品${index + 1}`));
  const bagSlots = data.bag?.slot_size;
  if (bagSlots !== null && bagSlots !== undefined) {
    if (!Number.isInteger(bagSlots) || bagSlots < 0 || bagSlots > 999) throw new Error("鞄の追加枠数が不正です。");
    equipment.extraSlots = bagSlots;
  }
  if (!validEquipment(equipment)) throw new Error("アイテムデータが長すぎるか、所持品が多すぎます。");
  return equipment;
}
