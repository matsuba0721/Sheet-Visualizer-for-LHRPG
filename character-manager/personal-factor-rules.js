export function emptyPersonalFactors() {
  return {
    tags: [],
    creed: { name: "", belief: "", tag: "", detail: "" },
    connections: [],
    unions: [],
    subJobHistory: []
  };
}

export function validPersonalFactors(data) {
  const text = (value, limit = 20000) => typeof value === "string" && value.length <= limit;
  const relationList = (list) => Array.isArray(list) && list.length <= 200 &&
    list.every((item) => item && typeof item === "object" &&
      text(item.name, 500) && text(item.tags, 5000) && text(item.detail));
  return data && typeof data === "object" &&
    Array.isArray(data.tags) && data.tags.length <= 200 && data.tags.every((tag) => text(tag, 500)) &&
    data.creed && typeof data.creed === "object" &&
    text(data.creed.name, 500) && text(data.creed.belief) && text(data.creed.tag, 500) && text(data.creed.detail) &&
    relationList(data.connections) && relationList(data.unions) &&
    Array.isArray(data.subJobHistory) && data.subJobHistory.length <= 200 &&
    data.subJobHistory.every((item) => item && typeof item === "object" && text(item.name, 500) && text(item.detail));
}

export function importPersonalFactors(data) {
  const result = emptyPersonalFactors();
  if (data.tags !== undefined) {
    if (!Array.isArray(data.tags) || !data.tags.every((tag) => typeof tag === "string" && tag.length <= 500)) {
      throw new Error("人物タグのデータが不正です。");
    }
    result.tags = [...data.tags];
  }
  const creedFields = [["creed_name", "name"], ["creed", "belief"], ["creed_tag", "tag"], ["creed_detail", "detail"]];
  for (const [source, target] of creedFields) {
    if (data[source] !== undefined && data[source] !== null) {
      if (typeof data[source] !== "string" || data[source].length > 20000) throw new Error("ガイディングクリードのデータが不正です。");
      result.creed[target] = data[source];
    }
  }
  for (const [source, target] of [["connections", "connections"], ["unions", "unions"]]) {
    if (data[source] === undefined || data[source] === null) continue;
    if (!Array.isArray(data[source]) || data[source].length > 200) throw new Error(`${source}のデータが不正です。`);
    result[target] = data[source].map((item, index) => {
      if (!item || typeof item !== "object" || typeof item.name !== "string" || item.name.length > 500 ||
          (item.detail !== undefined && item.detail !== null && (typeof item.detail !== "string" || item.detail.length > 20000)) ||
          !Array.isArray(item.tags) || !item.tags.every((tag) => typeof tag === "string" && tag.length <= 500)) {
        throw new Error(`${source} ${index + 1}件目のデータが不正です。`);
      }
      return { name: item.name, tags: item.tags.join("、"), detail: item.detail ?? "" };
    });
  }
  return result;
}
