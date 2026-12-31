// 全量回归差异脚本（v3：双向完整集合检测，按 ChatGPT 终审意见）
// 用法: node scripts/diff-regression.cjs <before.json> <after.json>
const fs = require("fs");
const before = JSON.parse(fs.readFileSync(process.argv[2] || "fixtures/eligibility-baseline.json", "utf8"));
const after = JSON.parse(fs.readFileSync(process.argv[3] || "fixtures/eligibility-after-v3.json", "utf8"));

// ── A. 双向集合检测：赛事层 + 每个赛事内的档案层 ──
const bSlugs = new Set(Object.keys(before));
const aSlugs = new Set(Object.keys(after));
const allSlugs = [...new Set([...bSlugs, ...aSlugs])];
const groupIssues = [];
let evalB = 0, evalA = 0;
const profileUnions = new Set();
for (const slug of allSlugs) {
  const bp = Object.keys(before[slug] ?? {});
  const ap = Object.keys(after[slug] ?? {});
  bp.forEach((p) => profileUnions.add(p));
  if (!aSlugs.has(slug)) groupIssues.push(`赛事缺失：${slug}（仅基线有，含 ${bp.length} 个档案组）`);
  if (!bSlugs.has(slug)) groupIssues.push(`赛事新增：${slug}（仅新版有，含 ${ap.length} 个档案组）`);
  for (const p of bp) if (!ap.includes(p)) groupIssues.push(`档案组删除：${slug} | ${p}`);
  for (const p of ap) if (!bp.includes(p)) groupIssues.push(`档案组新增：${slug} | ${p}`);
  evalB += bp.length;
  evalA += ap.length;
}
const count = (o) => Object.values(o).reduce((n, byProfile) => n + Object.values(byProfile).reduce((m, arr) => m + arr.length, 0), 0);

console.log("== A. 双向集合检测 ==");
console.log("赛事数 before/after:", bSlugs.size, "/", aSlugs.size, "| 档案数 before/after:",
  profileUnions.size, "/", new Set(allSlugs.flatMap((s) => Object.keys(after[s] ?? {}))).size);
console.log("集合差异条目:", groupIssues.length);
groupIssues.forEach((g) => console.log("  !", g));

console.log("\n== B. 统计口径 ==");
console.log("完整评估次数(slug×profile) before/after:", evalB, "/", evalA);
console.log("判读记录条数 before/after:", count(before), "/", count(after));

// ── C+D. 全量逐项对比（allSlugs 并集，新增组同样纳入增删统计） ──
const removed = [];
const added = [];
const changed = [];
let failToPass = 0;
for (const slug of allSlugs) {
  const bp = Object.keys(before[slug] ?? {});
  const ap = Object.keys(after[slug] ?? {});
  const allP = [...new Set([...bp, ...ap])];
  for (const pk of allP) {
    const bArr = (before[slug] && before[slug][pk]) || [];
    const aArr = (after[slug] && after[slug][pk]) || [];
    const bMap = Object.fromEntries(bArr.map((k) => [k.id, k.verdict]));
    const aMap = Object.fromEntries(aArr.map((k) => [k.id, k.verdict]));
    for (const id in bMap) {
      if (!(id in aMap)) removed.push(`${slug} | ${pk} | ${id}: (${bMap[id]}) -> 删除`);
      else if (aMap[id] !== bMap[id]) {
        changed.push(`${slug} | ${pk} | ${id}: ${bMap[id]} -> ${aMap[id]}`);
        if (bMap[id] === "fail" && aMap[id] === "pass") failToPass++;
      }
    }
    for (const id in aMap) if (!(id in bMap)) added.push(`${slug} | ${pk} | ${id}: 新增 -> ${aMap[id]}`);
  }
}
console.log("\n== C. 判读项增删（含新增赛事/档案组内部） ==");
console.log("删除项:", removed.length); removed.forEach((r) => console.log("  -", r));
console.log("新增项:", added.length); added.forEach((r) => console.log("  +", r));
console.log("\n== D. verdict 变化明细 ==");
changed.forEach((r) => console.log(r));
console.log("\nTOTAL: 集合差异", groupIssues.length, "| verdict变化", changed.length,
  "| 删除", removed.length, "| 新增", added.length, "| fail->pass", failToPass);
