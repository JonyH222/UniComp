// 全量回归对比脚本（仅开发工具，不参与运行时）
// 用法: npx tsx scripts/regression-eligibility.ts <out.json>
import { competitions } from "../src/data/competitions";
import { evaluateCompetition } from "../src/lib/eligibility";
import type { UserProfile } from "../src/lib/recommend";
import * as fs from "fs";

const PROFILES: Array<[string, UserProfile]> = [
  ["p1_大二计算机", { school: "A", college: "B", major: "计算机科学与技术", grade: "大二", interests: [] }],
  ["p2_研究生自动化", { school: "A", college: "B", major: "自动化", grade: "研究生", interests: [] }],
  ["p3_大三英语", { school: "A", college: "B", major: "英语", grade: "大三", interests: [] }],
  ["p4_大四材料", { school: "A", college: "B", major: "材料科学与工程", grade: "大四", interests: [] }],
  ["p5_大二护理", { school: "A", college: "B", major: "护理学", grade: "大二", interests: [] }],
  ["p6_研究生金融", { school: "A", college: "B", major: "金融学", grade: "研究生", interests: [] }],
];

const out: Record<string, Record<string, Array<{ id: string; verdict: string }>>> = {};
for (const c of competitions) {
  out[c.slug] = {};
  for (const [pk, p] of PROFILES) {
    const r = evaluateCompetition(p, c);
    out[c.slug][pk] = r.checks.map((k) => ({ id: k.id, verdict: k.verdict }));
  }
}
const dest = process.argv[2] || "eligibility-baseline.json";
fs.writeFileSync(dest, JSON.stringify(out, null, 1), "utf8");
// 汇总统计
let n = 0;
const tally: Record<string, number> = {};
for (const slug in out) for (const pk in out[slug]) for (const k of out[slug][pk]) { tally[k.verdict] = (tally[k.verdict] || 0) + 1; n++; }
console.log("competitions:", competitions.length, "| checks:", n, "| verdict tally:", JSON.stringify(tally));
