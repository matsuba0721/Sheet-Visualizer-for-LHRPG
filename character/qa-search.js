(function (root) {
  function normalize(value) {
    return String(value ?? "").normalize("NFKC").toLowerCase();
  }

  function answers(item) {
    return Array.isArray(item.answer) ? item.answer : [item.answer];
  }

  function matches(item, keyword) {
    const text = normalize([item.question, ...answers(item)].join(" "));
    return text.includes(normalize(keyword));
  }

  function search(items, keyword) {
    const words = normalize(keyword).trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    return items.filter((item) => words.every((word) => matches(item, word)));
  }

  const api = { answers, matches, search };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ElissaQA = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
