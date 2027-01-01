// 从候选清单 v0 + S1 目录生成基础层赛事数据（tier: basic）
// 收录红线：名称必须能对上高教学会竞赛目录（主目录或观察目录）的条目；
// 官网链接一律取目录页记载，不做任何推测；主办方为"待核"的一律置 null。
const fs = require("fs");
const path = require("path");

const OUT_WS = "C:/Users/jonyho/.qwenworkcn/workspace/my86eubbcwq8jkus/outputs";
const REPO = "C:/Users/jonyho/Documents/UniComp-dev/unicomp";

const cat = JSON.parse(fs.readFileSync(path.join(REPO, "fixtures/catalog-s1.json"), "utf8"));
const listFile = fs.readdirSync(OUT_WS).find((n) => n.includes("v0.md"));
const listText = fs.readFileSync(OUT_WS + "/" + listFile, "utf8");

// 站点类别映射（清单分节 → 站点学科类别）
const SECTION_CATEGORY = {
  A: "创新创业/综合",
  B: "计算机与软件",
  C: "电子信息/通信",
  D: "自动化/机器人",
  E: "机械/车辆/航空",
  F: "土建/环境/化工",
  G: "数学/统计/物理",
  H: "生命/医学/农学",
  I: "经管/金融/财会",
  J: "外语/人文",
  K: "设计/艺术/传媒",
  L: "综合素养/职教",
};

// 名称归一化：去引号括号等标点、去英文大小写差异、去括号内别名的差异比对
function normName(s) {
  return s
    .replace(/[“”"'‘’（）()《》〈〉【】\[\]·．.\-—–\s、，,：:;；]/g, "")
    .toLowerCase();
}
// 主名（截断括号别名后的核心名）
function coreName(s) {
  return normName(s.split(/[（(]/)[0]);
}

// ---- 解析清单行 ----
let section = null;
const rows = [];
for (const line of listText.split("\n")) {
  const mSec = line.match(/^## ([A-L])\./);
  if (mSec) { section = mSec[1]; continue; }
  if (!line.startsWith("|") || line.startsWith("| 名称") || line.includes("---")) continue;
  const c = line.split("|").map((s) => s.trim());
  if (c.length < 10) continue;
  const [name, subcat, majorsRaw, cross, organizer, source, intro, tier] = c.slice(1, 9);
  if (!name || tier === "不收录" || name.includes("不收录")) continue;
  rows.push({ name, subcat, majorsRaw, cross, organizer, source, intro, tier, section });
}

// ---- 与 S1 目录匹配 ----
const catalogAll = [
  ...cat.main.map((e) => ({ ...e, list: "main" })),
  ...cat.watch.map((e) => ({ ...e, list: "watch" })),
];
// 预计算归一化
for (const e of catalogAll) { e._n = normName(e.name); e._c = coreName(e.name); }

// 名称变体 → 目录条目（list, no）。逐条人工核对过目录原文后填写，禁止猜测。
const ALIAS = {
  挑战杯中国大学生创业计划竞赛: ["main", 3], // 目录作"创业计划大赛"
  全国高校数字建筑创新应用大赛: ["main", 75], // 目录作"全国数字建筑创新应用大赛"
  全国大学生石油工程设计大赛: ["watch", 7], // 目录作"中国石油工程设计大赛"
  学院奖中国大学生广告艺术节: ["watch", 6], // 目录作"中国大学生广告艺术节学院奖"
  全国高校民航服务技能大赛: ["watch", 26], // 目录作"全国高等学校民航服务技能大赛"
  全国大学生电子商务三创赛: ["main", 12], // 目录全称"创新、创意及创业挑战赛"，入库时按 URL 与既有深度项去重
};

function matchCatalog(row) {
  const rn = normName(row.name);
  const rc = coreName(row.name);
  // 0) 人工核对别名表
  const aliasKey = rn.replace(/[?？]/g, "");
  if (ALIAS[aliasKey]) {
    const [l, n] = ALIAS[aliasKey];
    return catalogAll.find((e) => e.list === l && e.no === n) ?? null;
  }
  // 1) 完全一致（含去尾缀"竞赛/大赛"后一致，处理尾词差异）
  let hit = catalogAll.find((e) => e._n === rn || e._c === rc);
  if (hit) return hit;
  const stripTail = (s) => s.replace(/(竞赛|大赛)$/, "");
  hit = catalogAll.find((e) => e._c.length >= 6 && stripTail(e._c) === stripTail(rc) && stripTail(rc).length >= 5);
  if (hit) return hit;
  // 2) 核心名互相包含（长度>=6，避免短名误配）
  if (rc.length >= 6) {
    const cands = catalogAll.filter((e) => e._c.length >= 6 && (e._c.includes(rc) || rc.includes(e._c)));
    if (cands.length === 1) return cands[0];
    if (cands.length > 1) { row._ambiguous = cands.map((e) => `${e.list}#${e.no} ${e.name}`); return null; }
  }
  return null;
}

// ---- 与现有 20 项去重（按官网 URL 归一） ----
const existing = fs.readFileSync(path.join(REPO, "src/data/competitions.ts"), "utf8");
const existingUrls = new Set(
  (existing.match(/officialUrl: "([^"]+)"/g) || [])
    .map((s) => s.slice(14, -1))
    .map((u) => u.replace(/^https?:\/\//, "").replace(/\/+$/, ""))
);
// 既有深度项名称也参与去重（部分深度项无官网链接，URL 去重会漏，如医学技术技能大赛；
// 且深度库存在"全国大学生××"与目录"中国大学生××"的旧称差异，去前缀后比对）
const dedupKey = (s) => normName(s).replace(/^(全国|中国)/, "");
const existingNames = new Set();
for (const m of existing.match(/name: "([^"]+)"/g) || []) {
  const n = m.slice(7, -1);
  existingNames.add(normName(n));
  existingNames.add(dedupKey(n));
}

// 同 URL 目录内也只留一条（如世界技能大赛 81/82 同链接，保留首条=世界技能大赛本身）
const usedUrls = new Set();

function esc(s) { return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"'); }

const out = [];
const unmatched = [];
const ambiguous = [];
for (const row of rows) {
  const hit = matchCatalog(row);
  if (!hit) {
    if (row._ambiguous) ambiguous.push(`${row.name} → ${row._ambiguous.join(" | ")}`);
    else unmatched.push(`[${row.section}] ${row.name} (来源${row.source})`);
    continue;
  }
  const urlNorm = hit.url ? hit.url.replace(/^https?:\/\//, "").replace(/\/+$/, "") : null;
  if (urlNorm && existingUrls.has(urlNorm)) continue; // 已在深度库
  if (
    existingNames.has(normName(row.name)) || existingNames.has(dedupKey(row.name)) ||
    existingNames.has(hit._n) || existingNames.has(dedupKey(hit.name)) ||
    existingNames.has(coreName(hit.name))
  ) continue; // 按名称与深度库去重
  if (urlNorm && usedUrls.has(urlNorm)) continue; // 目录内同链接重复条目
  if (urlNorm) usedUrls.add(urlNorm);

  const category = SECTION_CATEGORY[row.section];
  let majors = row.majorsRaw === "全部" || row.majorsRaw === "全部专业" || row.majorsRaw === "全部偏工科"
    ? ["全专业"]
    : row.majorsRaw.split(/[、，,/／]/).map((s) => s.trim()).filter(Boolean).slice(0, 6);
  if (majors.length === 0) majors = ["待核实"];
  const organizer = row.organizer && row.organizer !== "待核" && row.organizer !== "—"
    ? row.organizer
    : hit.organizer ?? null;
  const level = hit.list === "main" ? "高教学会竞赛目录收录" : "高教学会观察目录收录";
  const slug = hit.list === "main" ? `s1-${String(hit.no).padStart(2, "0")}` : `obs-${String(hit.no).padStart(2, "0")}`;

  out.push(`  {
    slug: "${slug}",
    name: "${esc(row.name)}",
    category: "${category}",
    interestTags: ["${category}"],
    suitableMajors: [${majors.map((m) => `"${esc(m)}"`).join(", ")}],
    crossDiscipline: ${row.cross === "是"},
    organizer: ${organizer ? `"${esc(organizer)}"` : "null"},
    level: "${level}",
    intro: "${esc(row.intro)}",
    participation: null,
    conditions: [],
    editionNote: null,
    officialUrl: ${hit.url ? `"${hit.url}"` : "null"},
${hit.url ? `    officialUrlNote: "链接为高教学会竞赛目录页所载官网地址，可达性未逐项核验；以站点实际内容为准",\n` : ""}    sourceUrl: "https://www.sdaeu.edu.cn/jwc/info/1047/2528.htm",
    sourceLabel: "S1 竞赛目录（含官网链接的转载页）",
    verifyStatus: "pending",
    tier: "basic",
  },`);
}

const header = `// 基础层赛事数据（tier: "basic"）——由 scripts/gen-basic-competitions.cjs 从
// 候选清单 v0 + S1 高教学会竞赛目录（fixtures/catalog-s1.json）生成。
// 收录口径：名称与官方目录逐条匹配；仅目录在册项进入本文件；
// 未核实字段（参赛对象/结构化条件）一律留空，前端显示"待核实"。
// 修改请先改生成脚本或清单/目录数据，勿手改本文件。
import type { Competition } from "./competitions";

export const basicCompetitions: Competition[] = [
`;
fs.writeFileSync(
  path.join(REPO, "src/data/competitions-basic.ts"),
  header + out.join("\n") + "\n];\n",
  "utf8"
);

console.log("生成基础条目:", out.length);
console.log("未匹配目录(不入库):", unmatched.length);
unmatched.forEach((u) => console.log("  -", u));
if (ambiguous.length) {
  console.log("名称歧义(待人工):");
  ambiguous.forEach((a) => console.log("  ?", a));
}
