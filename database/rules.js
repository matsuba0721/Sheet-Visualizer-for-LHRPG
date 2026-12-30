export const apiUrls = {
  skills: "https://lhrpg.com/lhz/api/skills.json",
  items: "https://lhrpg.com/lhz/api/items.json",
  prefixed_effects: "https://lhrpg.com/lhz/api/prefixed_effects.json"
};

const catalystPrices = [0, 15, 20, 25, 30, 40, 50, 60, 70, 90, 110, 120, 150, 170, 190, 220, 250, 280, 310, 340, 370, 410, 450, 490, 530, 580, 620, 670, 720, 770, 820];

export function normalize(value) {
  return String(value ?? "").normalize("NFKC").toLowerCase();
}

export function words(value) {
  return normalize(value).trim().split(/[,\s、，]+/).filter(Boolean);
}

export function matchesText(value, query, any = false) {
  const terms = words(query);
  const text = normalize(value);
  return !terms.length || (any ? terms.some((term) => text.includes(term)) : terms.every((term) => text.includes(term)));
}

export function tags(item) { return Array.isArray(item?.tags) ? item.tags : []; }

export const skillJobs = [
  ["共通", "共通特技"],
  ["守護戦士", "メイン職業特技:守護戦士"], ["武士", "メイン職業特技:武士"], ["武闘家", "メイン職業特技:武闘家"], ["施療神官", "メイン職業特技:施療神官"],
  ["森呪遣い", "メイン職業特技:森呪遣い"], ["神祇官", "メイン職業特技:神祇官"], ["暗殺者", "メイン職業特技:暗殺者"], ["盗剣士", "メイン職業特技:盗剣士"],
  ["吟遊詩人", "メイン職業特技:吟遊詩人"], ["妖術師", "メイン職業特技:妖術師"], ["召喚術師", "メイン職業特技:召喚術師"], ["付与術師", "メイン職業特技:付与術師"],
  ["ヒューマン", "種族特技:ヒューマン"], ["エルフ", "種族特技:エルフ"], ["ドワーフ", "種族特技:ドワーフ"], ["ハーフアルヴ", "種族特技:ハーフアルヴ"],
  ["猫人族", "種族特技:猫人族"], ["狼牙族", "種族特技:狼牙族"], ["狐尾族", "種族特技:狐尾族"], ["法儀族", "種族特技:法儀族"],
  ["戦士職", "アーキ職業特技:戦士職"], ["回復職", "アーキ職業特技:回復職"], ["武器攻撃職", "アーキ職業特技:武器攻撃職"], ["魔法攻撃職", "アーキ職業特技:魔法攻撃職"]
];
export const skillTimings = ["常時", "セットアップ", "イニシアチブ", "ムーブ", "マイナー", "メジャー", "行動", "インスタント", "ダメージロール", "ダメージ適用直前", "ダメージ適用直後", "判定直前", "判定直後", "クリンナップ", "プリプレイ", "ブリーフィング", "レストタイム", "本文", "インタールード", "その他"];
export const skillRanges = ["至近", "武器", "1Sq", "2Sq", "3Sq", "4Sq", "5Sq", "6Sq", "その他"];
export const skillTargets = ["自身", "単体", "1体", "2体", "3体", "4体", "範囲", "直線1", "直線2", "直線3", "直線4", "広範囲1", "広範囲2", "広範囲3", "広範囲4", "本文", "その他"];
export const itemTypes = ["武器", "防具", "盾", "補助", "収納", "食料", "水薬", "呪薬", "霊符", "巻物", "宝珠", "楽器", "召喚笛", "魔具", "その他"];
export const itemJobs = {
  "守護戦士": ["剣", "槍", "槌斧", "弓", "盾", "重鎧", "中鎧", "軽鎧", "補助装備", "鞄"],
  "武士": ["刀", "槍", "槌斧", "弓", "重鎧", "中鎧", "軽鎧", "補助装備", "鞄"],
  "武闘家": ["格闘", "投擲", "軽鎧", "補助装備", "鞄"],
  "施療神官": ["剣", "槌斧", "魔石", "盾", "重鎧", "中鎧", "軽鎧", "補助装備", "鞄"],
  "森呪遣い": ["槍", "槌斧", "鞭", "魔石", "中鎧", "軽鎧", "補助装備", "鞄"],
  "神祇官": ["刀", "弓", "魔石", "軽鎧", "補助装備", "鞄"],
  "暗殺者": ["剣", "刀", "鞭", "弓", "軽量", "中鎧", "軽鎧", "補助装備", "鞄"],
  "盗剣士": ["剣", "槌斧", "鞭", "投擲", "盾", "中鎧", "軽鎧", "補助装備", "鞄"],
  "吟遊詩人": ["剣", "槍", "槌斧", "鞭", "弓", "楽器", "中鎧", "軽鎧", "補助装備", "鞄"],
  "妖術師": ["杖", "軽量", "魔石", "軽鎧", "補助装備", "鞄"],
  "召喚術師": ["杖", "鞭", "軽量", "魔石", "軽鎧", "補助装備", "鞄"],
  "付与術師": ["杖", "軽量", "魔石", "軽鎧", "補助装備", "鞄"]
};
export const skillTagOrder = ["訓練", "スタイル", "支援", "準備", "援護歌", "速攻", "移動", "盾", "従者召喚", "自然", "精霊", "冷気", "幻獣", "人造", "火炎", "不死", "鞭", "構え", "両手", "槌斧", "武器攻撃", "特殊攻撃", "精神", "白兵攻撃", "魔法攻撃", "光輝", "電撃", "楽器", "射撃攻撃", "剣", "投擲", "槍", "邪毒", "二刀流", "軽量", "刀", "偵察"];

export function orderedSkillTags(item) {
  return [...new Set(tags(item).filter(Boolean))].sort((a, b) => {
    const ai = skillTagOrder.indexOf(a), bi = skillTagOrder.indexOf(b);
    return (ai < 0 ? skillTagOrder.length : ai) - (bi < 0 ? skillTagOrder.length : bi);
  });
}

function copyValue(value) {
  return value === null || value === undefined || value === "" ? "－" : String(value).replace(/\s+/g, " ").trim();
}

function copyTags(values) {
  return values.filter(Boolean).map((tag) => `[${String(tag).trim()}]`).join("");
}

export function skillCopyText(skill) {
  const tags = copyTags(orderedSkillTags(skill));
  return `《${copyValue(skill.name)}》${tags ? ` ${tags}` : ""} SR：${skill.skill_rank ?? 1}/${skill.skill_max_rank ?? 1} タイミング：${copyValue(skill.timing)} 判定：${copyValue(skill.roll)} 対象：${copyValue(skill.target)} 射程：${copyValue(skill.range)} コスト：${copyValue(skill.cost)} 制限：${copyValue(skill.limit)} 効果：${copyValue(skill.function)}`;
}

export function itemCopyText(entry) {
  const item = entry.item || entry;
  const itemTags = copyTags(entry.effect ? [...tags(item), `M${entry.grade}`] : tags(item));
  let text = `《${copyValue(entry.name || item.name)}》${itemTags} タイミング：${copyValue(item.timing)} 対象：${copyValue(item.target)} 射程：${copyValue(item.range)} 効果・解説：${copyValue(item.function)}`;
  if (entry.effect?.function) text += ` プレフィックス効果：${copyValue(entry.effect.function)}`;
  return text;
}

function selected(value, choices) {
  if (!choices || !choices.length) return true;
  return (Array.isArray(choices) ? choices : [choices]).includes(value);
}

export function rangeCategory(value) {
  const text = normalize(value);
  if (skillRanges.slice(0, -1).some((range) => normalize(range) === text)) return skillRanges.find((range) => normalize(range) === text);
  return "その他";
}

export function targetCategory(value) {
  const text = normalize(value).replace(/[（(].*?[）)]/g, "").trim();
  if (skillTargets.slice(0, -1).includes(text)) return text;
  return "その他";
}

export function timingCategory(value) {
  return skillTimings.slice(0, -1).includes(value) ? value : "その他";
}

export function magicGrade(item) {
  for (const tag of tags(item)) {
    const match = normalize(tag).match(/^m(\d+)$/);
    if (match) return Number(match[1]);
  }
  return null;
}

export function namedItem(item) {
  const grade = magicGrade(item);
  return Boolean(item && (grade >= 4 || tags(item).some((tag) => ["ネームド", "ネームドアイテム"].includes(normalize(tag)))));
}

export function matchesJob(item, jobs) {
  if (!jobs?.length) return true;
  const itemTags = tags(item).map(normalize);
  const equipmentTags = new Set(Object.values(itemJobs).flat().map(normalize));
  if (!["武器", "防具", "盾", "補助", "収納", "楽器"].includes(item?.type) && !itemTags.some((tag) => equipmentTags.has(tag))) return true;
  return jobs.some((job) => (itemJobs[job] || []).some((tag) => itemTags.includes(normalize(tag))));
}

export function storageRestriction(item) {
  const text = normalize(item?.function || "").replace(/[［【]/g, "[").replace(/[］】]/g, "]");
  const slots = [...text.matchAll(/((?:\[[^\]]+\]\s*)+)専用の\s*(?:\[?所持品スロット\]?)\s*(?:を|は)?\s*(\d+)\s*(?:個|つ)?/g)];
  const unrestricted = [...text.matchAll(/所持品スロット\]?\s*(?:を|は)?\s*(\d+)\s*(?:個|つ)?/g)]
    .filter((match) => !slots.some((slot) => slot.index < match.index && slot.index + slot[0].length >= match.index + match[0].length));
  if (!slots.length) return "制限なし";
  const restricted = slots.map((match) => `${[...match[1].matchAll(/\[([^\]]+)\]/g)].map((tag) => tag[1]).join("・")}（${match[2]}枠）`);
  if (unrestricted.length) restricted.unshift(`制限なし（${unrestricted[0][1]}枠）`);
  return restricted.join("／");
}

export function itemStats(item) {
  switch (item?.type) {
    case "武器": return [["攻撃力", item.physical_attack], ["魔力", item.magic_attack], ["命中", item.hit], ["行動", item.action], ["射程", item.range]];
    case "楽器": return [];
    case "防具": case "盾": return [["物理防御力", item.physical_defense], ["魔法防御力", item.magic_defense], ["行動", item.action]];
    case "補助": return [["魔力", item.magic_attack], ["物理防御力", item.physical_defense], ["魔法防御力", item.magic_defense], ["行動", item.action]];
    case "収納": return [["収納制限", storageRestriction(item)], ["スロット数", item.slot_size]];
    default: return [["タイミング", item.timing], ["判定", item.roll], ["対象", item.target], ["射程", item.range]];
  }
}

function priceLimit(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function itemPrice(entry) {
  const price = entry?.price;
  return typeof price === "number" && Number.isFinite(price) && price >= 0 ? price : null;
}

function matchesPrice(price, filters) {
  const min = priceLimit(filters.minPrice);
  const max = priceLimit(filters.maxPrice);
  if (min === null && max === null) return true;
  return price !== null && (min === null || price >= min) && (max === null || price <= max);
}

function matchesGrade(grade, grades) {
  return !grades?.length || grades.some((value) => Number(value) === grade);
}

export function generalItem(item) {
  return Boolean(item && magicGrade(item) === null && !item.prefix_function);
}

export function prefixedItem(item) {
  if (!item) return false;
  if (item.effect || item.effectId || item.prefix_function) return true;
  const grade = magicGrade(item);
  return [1, 2, 3].includes(grade) && normalize(item.type) !== "召喚笛" && !tags(item).some((tag) => normalize(tag) === "召喚笛");
}

export function effectExpiry(item) {
  const text = normalize(item?.function || "");
  const matches = [...text.matchAll(/[〔\[(]\s*cr\s*(\d+)\s*[〕\])]\s*([^。\n.]*)/g)];
  const caps = matches.filter((match) => /^この/.test(match[2]) &&
    /(?:効果を(?:発揮しない|表わさない|使用できない|起動できなくなる)|効果は(?:発揮されない|無効となる))/.test(match[2]))
    .map((match) => Number(match[1]));
  return caps.length ? Math.min(...caps) : null;
}

export function appropriateItem(item, cr) {
  if (cr === "" || cr === null || cr === undefined) return true;
  const rank = Number(cr);
  if (!Number.isInteger(rank) || rank < 1 || rank > 99) return false;
  const itemRank = Number(item?.item_rank ?? item?.rank);
  if (!Number.isInteger(itemRank) || itemRank > rank) return false;
  if (prefixedItem(item) && itemRank < rank - 5) return false;
  const expiry = effectExpiry(item?.item || item);
  return expiry === null || rank < expiry;
}

export function compatible(item, effect) {
  if (!generalItem(item) || !effect) return false;
  const itemTags = tags(item).map(normalize);
  const allowed = (Array.isArray(effect.allow_tags) ? effect.allow_tags : []).map(normalize);
  return allowed.some((tag) => itemTags.includes(tag)) && (!effect.required_tag || itemTags.includes(normalize(effect.required_tag)));
}

export function craft(item, effect) {
  if (!compatible(item, effect)) return null;
  const rank = Number(item.item_rank);
  const grade = Number(effect.rank);
  if (!Number.isInteger(rank) || rank < 1 || rank > 30 || !Number.isInteger(grade) || grade < 1 || grade > 3) return null;
  const base = typeof item.price === "number" && Number.isFinite(item.price) && item.price >= 0 ? item.price : null;
  const catalyst = catalystPrices[rank] * grade;
  return {
    key: `prefix:${item.id}:${effect.id}`, id: item.id, effectId: effect.id, name: `${effect.name}${item.name}`,
    baseName: item.name, effectName: effect.name, type: item.type, rank, grade, base, catalyst, fee: catalyst,
    price: base === null ? null : base + catalyst * 2, tags: [...tags(item), `M${grade}`], item, effect
  };
}

export function itemEntry(item) {
  return { key: `item:${item.id}`, id: item.id, effectId: null, name: item.name, type: item.type, rank: item.item_rank,
    price: typeof item.price === "number" && Number.isFinite(item.price) && item.price >= 0 ? item.price : null, tags: tags(item), item };
}

export function filterSkills(items, filters = {}) {
  return items.filter((item) => {
    if (filters.query && !matchesText(`${item.name || ""} ${tags(item).join(" ")} ${item.function || ""}`, filters.query)) return false;
    if (filters.name && !matchesText(item.name, filters.name)) return false;
    if (!selected(item.job_type, filters.jobs || (filters.job ? [filters.job] : []))) return false;
    if (!selected(item.type, filters.types || (filters.type ? [filters.type] : []))) return false;
    if (!selected(timingCategory(item.timing), filters.timings) || (filters.timing && item.timing !== filters.timing)) return false;
    if (!selected(rangeCategory(item.range), filters.ranges) || (filters.range && item.range !== filters.range)) return false;
    if (!selected(targetCategory(item.target), filters.targets)) return false;
    if (filters.tag && !tags(item).some((tag) => normalize(tag) === normalize(filters.tag))) return false;
    if (filters.effect && !matchesText(item.function, filters.effect, true)) return false;
    return true;
  }).sort((a, b) => a.name.localeCompare(b.name, "ja"));
}

export function filterItems(items, filters = {}) {
  return items.filter((item) => {
    if (filters.query && !matchesText(`${item.name || ""} ${item.alias || ""} ${tags(item).join(" ")} ${item.function || ""} ${item.recipe || ""}`, filters.query)) return false;
    if (filters.name && !matchesText(`${item.name} ${item.alias || ""}`, filters.name)) return false;
    if (!selected(item.type, filters.types || (filters.type ? [filters.type] : []))) return false;
    if (!matchesJob(item, filters.jobs)) return false;
    if (filters.rankMode === "appropriate" || (!filters.rankMode && filters.appropriate)) {
      if (!appropriateItem(item, filters.appropriate)) return false;
    } else {
      if (filters.min && Number(item.item_rank) < Number(filters.min)) return false;
      if (filters.max && Number(item.item_rank) > Number(filters.max)) return false;
    }
    if (filters.tag && !tags(item).some((tag) => normalize(tag) === normalize(filters.tag))) return false;
    if (filters.recipe && !matchesText(item.recipe, filters.recipe)) return false;
    if (filters.effect && !matchesText(`${item.function || ""} ${item.prefix_function || ""}`, filters.effect)) return false;
    if (filters.kinds?.length && !filters.kinds.includes(generalItem(item) ? "general" : "magic")) return false;
    if (filters.showGeneral === false && generalItem(item)) return false;
    if (filters.named !== true && namedItem(item)) return false;
    if (!matchesGrade(magicGrade(item), filters.grades)) return false;
    if (!matchesPrice(itemPrice(item), filters)) return false;
    if (filters.kind === "general" && !generalItem(item)) return false;
    if (filters.kind === "magic" && magicGrade(item) === null) return false;
    return true;
  }).sort((a, b) => sortItems(a, b, filters.sort));
}

export function sortItems(a, b, sort = "rank") {
  const direction = sort.endsWith("-desc") ? -1 : 1;
  const field = sort.replace(/-(asc|desc)$/, "");
  const aValue = field === "price" ? itemPrice(a) : field === "name" ? a.name : a.rank ?? a.item_rank;
  const bValue = field === "price" ? itemPrice(b) : field === "name" ? b.name : b.rank ?? b.item_rank;
  if (aValue == null && bValue != null) return 1;
  if (bValue == null && aValue != null) return -1;
  if (aValue != null && bValue != null) {
    const difference = field === "name" ? String(aValue).localeCompare(String(bValue), "ja") : aValue - bValue;
    if (difference) return difference * direction;
  }
  return String(a.name || "").localeCompare(String(b.name || ""), "ja") || String(a.key || "").localeCompare(String(b.key || ""), "ja");
}

export function filterEffects(effects, filters = {}) {
  return effects.filter((effect) => {
    if (filters.name && !matchesText(`${effect.name} ${effect.function || ""}`, filters.name)) return false;
    if (filters.rank && Number(effect.rank) !== Number(filters.rank)) return false;
    if (filters.tag && !(effect.allow_tags || []).some((tag) => normalize(tag) === normalize(filters.tag))) return false;
    if (filters.required && normalize(effect.required_tag) !== normalize(filters.required)) return false;
    if (filters.effect && !matchesText(effect.function, filters.effect)) return false;
    return true;
  }).sort((a, b) => Number(a.rank) - Number(b.rank) || a.name.localeCompare(b.name, "ja"));
}

export function craftEntries(items, effects) {
  return items.flatMap((item) => effects.flatMap((effect) => {
    const entry = craft(item, effect);
    return entry ? [entry] : [];
  }));
}

export function itemRows(items, effects, filters = {}, craftedEntries) {
  const baseFilters = { ...filters, grades: [], minPrice: null, maxPrice: null };
  if (filters.crafted && filters.showGeneral === false) baseFilters.showGeneral = true;
  const selected = filterItems(items, baseFilters);
  const ids = filters.effectIds?.length ? filters.effectIds.map(String) : filters.effectId ? [String(filters.effectId)] : [];
  const appropriate = filters.rankMode === "appropriate" || (!filters.rankMode && filters.appropriate);
  if (!ids.length && !filters.crafted) return selected.map(itemEntry).filter((entry) =>
    matchesGrade(magicGrade(entry.item), filters.grades) && matchesPrice(entry.price, filters));
  const chosen = ids.length ? effects.filter((effect) => ids.includes(String(effect.id))) : effects;
  const rows = [];
  const selectedIds = new Set(selected.map((item) => String(item.id)));
  const crafted = filters.crafted ? (craftedEntries ?? craftEntries(selected, chosen)) : [];
  for (const item of selected) {
    const showBase = filters.showGeneral !== false || !generalItem(item);
    if (!ids.length && showBase) rows.push(itemEntry(item));
    if (ids.length && showBase && chosen.some((effect) => compatible(item, effect))) rows.push(itemEntry(item));
  }
  const chosenIds = new Set(chosen.map((effect) => String(effect.id)));
  for (const result of crafted) {
    if (selectedIds.has(String(result.id)) && chosenIds.has(String(result.effectId)) && (!appropriate || appropriateItem(result, filters.appropriate))) rows.push(result);
  }
  const visible = rows.filter((entry) => matchesGrade(entry.effect ? entry.grade : magicGrade(entry.item), filters.grades) && matchesPrice(entry.price, filters));
  if (filters.sort) visible.sort((a, b) => sortItems(a, b, filters.sort));
  else visible.sort((a, b) => sortItems(a, b, "rank") || (a.effect ? 1 : 0) - (b.effect ? 1 : 0));
  return visible;
}

export function cartAdd(cart, entry) {
  if (entry.price === null || !Number.isFinite(entry.price)) return cart;
  const existing = cart.find((row) => row.key === entry.key);
  if (existing) return cart.map((row) => row.key === entry.key ? { ...row, quantity: Math.min(99, row.quantity + 1) } : row);
  return [...cart, { key: entry.key, name: entry.name, price: entry.price, base: entry.base, catalyst: entry.catalyst, fee: entry.fee, grade: entry.grade, quantity: 1 }];
}

export function cartQuantity(cart, key, quantity) {
  return cart.flatMap((row) => row.key !== key ? [row] : Number.isInteger(quantity) && quantity > 0 ? [{ ...row, quantity: Math.min(99, quantity) }] : []);
}

export function cartTotal(cart) {
  return cart.reduce((total, row) => total + row.price * row.quantity, 0);
}
