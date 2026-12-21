export const abilities = ["str", "dex", "pow", "int"];

export const skillValues = [
	{ key: "motion", label: "運動値", ability: "str", description: "身体を使った運動の行為判定" },
	{ key: "endurance", label: "耐久値", ability: "str", description: "長時間の作業や厳しい環境に耐える行為判定" },
	{ key: "disarm", label: "解除値", ability: "dex", description: "仕掛けを無力化・設置する行為判定" },
	{ key: "operation", label: "操作値", ability: "dex", description: "道具や乗り物を利用する行為判定" },
	{ key: "perception", label: "知覚値", ability: "pow", description: "何かに気づくための行為判定" },
	{ key: "negotiation", label: "交渉値", ability: "pow", description: "相手と話し合うための行為判定" },
	{ key: "knowledge", label: "知識値", ability: "int", description: "知識から推測する、物事を調べる行為判定" },
	{ key: "analysis", label: "解析値", ability: "int", description: "構造や仕組みを調べ、物事を分析する行為判定" },
	{ key: "evasion", label: "回避値", ability: "dex", description: "物理的な脅威を回避する防御判定" },
	{ key: "resistance", label: "抵抗値", ability: "pow", description: "魔法的な脅威に抵抗する防御判定" },
	{ key: "accuracy", label: "命中値", ability: "highest", description: "攻撃を命中させる判定" },
];

export function calculateSkillBases(scores) {
	if (!scores || abilities.some((ability) => !Number.isInteger(scores[ability]))) return null;
	const highest = Math.max(...abilities.map((ability) => scores[ability]));
	return Object.fromEntries(skillValues.map(({ key, ability }) => [key, ability === "highest" ? highest : scores[ability]]));
}

export function parseModifier(value) {
	if (value === "" || value === null || value === undefined) return null;
	const number = Number(value);
	return Number.isInteger(number) && Math.abs(number) <= 9999 ? number : null;
}

export function calculateAdjustedAbilities(values, modifiers) {
	if (!values || abilities.some((ability) => !Number.isInteger(values[ability]))) return null;
	const amounts = abilities.map((ability) => parseModifier(modifiers[ability]));
	if (amounts.some((amount) => amount === null)) return null;
	const adjusted = Object.fromEntries(abilities.map((ability, index) => [ability, values[ability] + amounts[index]]));
	const scores = Object.fromEntries(abilities.map((ability) => [ability, Math.floor(adjusted[ability] / 3)]));
	return { values: adjusted, scores };
}

export const parameters = [
	{ key: "hp", label: "HP基礎値", basis: "種族・メイン職・CR" },
	{ key: "fate", label: "初期因果力", basis: "種族" },
	{ key: "attack", label: "攻撃力", basis: "初期値 0" },
	{ key: "magic", label: "魔力", basis: "初期値 0" },
	{ key: "healing", label: "回復力", basis: "初期値 0" },
	{ key: "initiative", label: "行動力", basis: "能力値 STR + INT" },
	{ key: "physicalDefense", label: "物理防御力", basis: "能力値 STR × 2" },
	{ key: "magicDefense", label: "魔法防御力", basis: "能力値 INT × 2" },
];

export function calculateParameterBases(base, scores) {
	return {
		hp: base?.hp ?? null,
		fate: base?.fate ?? null,
		attack: 0,
		magic: 0,
		healing: 0,
		physicalDefense: scores ? scores.str * 2 : null,
		magicDefense: scores ? scores.int * 2 : null,
		initiative: scores ? scores.str + scores.int : null,
	};
}

export function calculateSkillRoll(base, fixedModifier, diceModifier) {
	const fixed = fixedModifier === "" ? NaN : Number(fixedModifier);
	const dice = diceModifier === "" ? NaN : Number(diceModifier);
	if (!Number.isSafeInteger(fixed) || !Number.isSafeInteger(dice) || Math.abs(fixed) > 9999 || Math.abs(dice) > 9999 || dice < -2) {
		return { error: "補正は−9999〜9999の整数で、ダイス数は合計0個以上にしてください。" };
	}
	if (base === undefined || base === null) return { expression: "—" };
	return { expression: `${Math.max(0, base + fixed)}+${2 + dice}D` };
}

export const races = {
	ヒューマン: { abilities: [0, 0, 0, 0], hp: 8, fate: 1 },
	エルフ: { abilities: [0, 1, 1, 0], hp: 8, fate: 1 },
	ドワーフ: { abilities: [1, 0, 1, 0], hp: 16, fate: 0 },
	ハーフアルヴ: { abilities: [0, 1, 0, 1], hp: 8, fate: 1 },
	猫人族: { abilities: [1, 1, 0, 0], hp: 8, fate: 1 },
	狼牙族: { abilities: [2, 0, 0, 0], hp: 16, fate: 0 },
	狐尾族: { abilities: [0, 0, 1, 1], hp: 8, fate: 1 },
	法儀族: { abilities: [0, 0, 0, 2], hp: 0, fate: 2 },
};

export const mainClasses = {
	守護戦士: { abilities: [4, 2, 1, 3], hp: 50, growth: 8 },
	武士: { abilities: [4, 2, 2, 2], hp: 50, growth: 8 },
	武闘家: { abilities: [4, 4, 2, 0], hp: 55, growth: 9 },
	施療神官: { abilities: [3, 0, 4, 3], hp: 40, growth: 6 },
	森呪遣い: { abilities: [2, 1, 4, 3], hp: 35, growth: 5 },
	神祇官: { abilities: [1, 3, 4, 2], hp: 40, growth: 5 },
	暗殺者: { abilities: [2, 4, 3, 1], hp: 40, growth: 5 },
	盗剣士: { abilities: [3, 4, 2, 1], hp: 40, growth: 6 },
	吟遊詩人: { abilities: [2, 4, 2, 2], hp: 40, growth: 5 },
	妖術師: { abilities: [0, 3, 3, 4], hp: 35, growth: 4 },
	召喚術師: { abilities: [1, 2, 3, 4], hp: 35, growth: 5 },
	付与術師: { abilities: [2, 2, 2, 4], hp: 35, growth: 4 },
};

export function calculateBase({ race, mainClass, rank, humanAbility1, humanAbility2 }) {
	if (!Object.hasOwn(races, race) || !Object.hasOwn(mainClasses, mainClass)) return null;
	const cr = Number(rank);
	if (!Number.isInteger(cr) || cr < 1 || cr > 999) return null;
	if (race === "ヒューマン" && (!abilities.includes(humanAbility1) || !abilities.includes(humanAbility2) || humanAbility1 === humanAbility2)) return null;

	const raceData = races[race];
	const classData = mainClasses[mainClass];
	const values = Object.fromEntries(abilities.map((ability, index) => [ability, raceData.abilities[index] + classData.abilities[index] + (race === "ヒューマン" && (ability === humanAbility1 || ability === humanAbility2) ? 1 : 0)]));
	return {
		...values,
		hp: raceData.hp + classData.hp + classData.growth * (cr - 1),
		fate: raceData.fate,
	};
}

export function calculateAllocation(base, allocation, rank = 1) {
	const amounts = abilities.map((ability) => {
		const raw = allocation[ability];
		return raw === "" || raw === undefined || raw === null ? NaN : Number(raw);
	});
	if (amounts.some((amount) => !Number.isInteger(amount) || amount < 0 || amount > 5)) {
		return { status: "invalid", reason: "各ボーナスは0〜5の整数で入力してください。" };
	}
	const total = amounts.reduce((sum, amount) => sum + amount, 0);
	if (total > 5) return { status: "invalid", reason: "ボーナスポイントの合計は5点以下にしてください。" };
	if (base && abilities.some((ability, index) => base[ability] + amounts[index] > 7)) {
		return { status: "invalid", reason: "配分後の能力基本値は7以下にしてください。" };
	}
	if (!base) return { status: "pending", remaining: 5 - total };
	const cr = Number(rank);
	if (!Number.isInteger(cr) || cr < 1 || cr > 999) return { status: "pending", remaining: 5 - total };
	const values = Object.fromEntries(abilities.map((ability, index) => [ability, base[ability] + amounts[index] + cr - 1]));
	const scores = Object.fromEntries(abilities.map((ability) => [ability, Math.floor(values[ability] / 3)]));
	return { status: total === 5 ? "complete" : "incomplete", remaining: 5 - total, values, scores };
}
