export function characterId(input) {
  const text = input.trim();
  if (/^\d+$/.test(text)) return text;
  let url;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== "https:" || url.hostname !== "lhrpg.com" || url.port || url.username || url.password) return null;
  if (["/lhz/pc", "/lhz/pc_status", "/lhz/pc_skill", "/lhz/pc_item"].includes(url.pathname) &&
      /^\d+$/.test(url.searchParams.get("id") ?? "")) return url.searchParams.get("id");
  return url.pathname.match(/^\/lhz\/sheets\/(\d+)(?:\.html|\/)?$/)?.[1] ?? null;
}

export function parseCharacter(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      typeof data.name !== "string" || !data.name.trim() ||
      typeof data.race !== "string" || !data.race.trim() ||
      typeof data.main_job !== "string" || !data.main_job.trim() || !Array.isArray(data.skills)) {
    throw new Error("キャラクターの基本情報または特技一覧が不正です。");
  }
  const integer = (value, min, max) => {
    if ((typeof value !== "string" && typeof value !== "number") || String(value).trim() === "") return null;
    const number = Number(value);
    return Number.isInteger(number) && number >= min && number <= max ? number : null;
  };
  const rank = integer(data.character_rank, 1, 999);
  if (!rank) throw new Error("キャラクターランクが不正です。");
  const profile = { name: data.name, race: data.race, mainClass: data.main_job, rank: String(rank) };
  for (const [source, target] of [["gender", "gender"], ["sub_job", "subClass"], ["player_name", "player"]]) {
    if (data[source] !== undefined && data[source] !== null) {
      if (typeof data[source] !== "string") throw new Error(`${source}の形式が不正です。`);
      profile[target] = data[source];
    }
  }
  if (data.level !== undefined && data.level !== null) {
    const level = integer(data.level, 1, 999);
    if (!level) throw new Error("レベルが不正です。");
    profile.level = String(level);
  }
  for (const [key, value] of Object.entries(profile)) {
    if (value.length > 100) throw new Error(`${key}が長すぎます。`);
  }
  if (data.remarks !== undefined && data.remarks !== null) {
    if (typeof data.remarks !== "string" || data.remarks.length > 20000) throw new Error("キャラ説明のデータが不正です。");
    profile.notes = data.remarks;
  }
  const feats = data.skills.map((skill, index) => {
    if (!skill || typeof skill.name !== "string" || !skill.name.trim() || skill.name.length > 100 ||
        !["戦闘", "一般"].includes(skill.type)) {
      throw new Error(`${index + 1}件目の特技名または分類が不正です。`);
    }
    const skillRank = integer(skill.skill_rank, 0, 9999);
    const maxRank = integer(skill.skill_max_rank, 1, 9999);
    if (skillRank === null || maxRank === null) throw new Error(`${index + 1}件目の特技のSRが不正です。`);
    const feat = { name: skill.name, type: skill.type, rank: skillRank, maxRank, modifier: 0 };
    for (const [source, target, label] of [["job_type", "jobType", "特技種別"], ["timing", "timing", "タイミング"], ["roll", "roll", "判定"], ["target", "target", "対象"], ["range", "range", "射程"], ["cost", "cost", "コスト"], ["limit", "limit", "制限"], ["function", "effect", "効果"], ["explain", "explain", "解説"]]) {
      const value = skill[source] ?? "";
      if (typeof value !== "string" || value.length > 20000) throw new Error(`${index + 1}件目の特技の${label}が不正です。`);
      feat[target] = value;
    }
    if (skill.tags !== undefined && skill.tags !== null) {
      if (!Array.isArray(skill.tags) || !skill.tags.every((tag) => typeof tag === "string")) {
        throw new Error(`${index + 1}件目の特技のタグが不正です。`);
      }
      feat.tags = skill.tags.join("、");
      if (feat.tags.length > 20000) throw new Error(`${index + 1}件目の特技のタグが長すぎます。`);
    } else {
      feat.tags = "";
    }
    return feat;
  });
  return { profile, feats, equipment: importEquipment(data), personalFactors: importPersonalFactors(data) };
}
import { importEquipment } from "./equipment-rules.js";
import { importPersonalFactors } from "./personal-factor-rules.js";
