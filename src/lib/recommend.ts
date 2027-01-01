// UniComp V0.2 推荐规则引擎（确定性，非 AI）
// 设计原则：
//   1. 纯函数：同一档案输入永远得到同一输出（可测、可复现）；
//   2. 参数集中：所有分值/阈值/Top N 集中在 RULES，调整不散落业务代码；
//   3. 互斥防重复计分：专业匹配与学科大类匹配取最高不叠加；
//      同一维度多个标签命中只计一次；年级适配档位互斥取最高；
//   4. 核验状态只允许四态枚举，pending/outdated/unverified 不给可信度加分，
//      unverified 赛事不进入推荐输出。

import type { Competition, VerifyStatus } from "@/data/competitions";
import { competitions as competitions_list } from "@/data/competitions";

export type Grade = "大一" | "大二" | "大三" | "大四" | "研究生";

export interface UserProfile {
  school: string;
  college: string;
  major: string;
  grade: Grade;
  interests: string[]; // 兴趣方向，取值为 categories 子集
}

export interface Reason {
  text: string;
  points: number;
}

export interface Recommendation {
  competition: Competition;
  score: number;
  reasons: Reason[];
  fallback: boolean; // 兜底推荐（无匹配信号）
}

// ─────────────────────────────────────────────
// 参数集中区：调整打分只改这里
// ─────────────────────────────────────────────
export const RULES = {
  MAJOR_EXACT: 40, // 专业精确/同义匹配
  DOMAIN_MATCH: 20, // 学科大类匹配（与专业匹配互斥，取最高）
  OPEN_ENROLLMENT: 20, // 多专业开放报名（弱匹配，与学科大类同层互斥）
  INTEREST: 25, // 兴趣方向命中（同维度多标签只计一次）
  CROSS_DISCIPLINE: 10, // 跨专业友好（仅专业未精确匹配时）
  GRADE_LOW: 15, // 低年级 + 门槛友好赛
  GRADE_HIGH: 12, // 高年级 + 成果导向赛
  VERIFY_OFFICIAL: 5, // 仅 official_verified
  VERIFY_OTHER: 0, // pending / outdated / unverified 一律 0 分
  TOP_N: 8,
  TIE_BAND: 5, // 分差 < 5 视为同档
  MIN_SCORE: 20, // 低于此分不进入正常推荐（触发兜底逻辑评估）
} as const;

// 专业关键字 → 学科大类映射（与 data/competitions.ts 的 categories 对齐）
const MAJOR_KEYWORD_DOMAINS: Array<[string[], string[]]> = [
  [
    ["计算机", "软件", "人工智能", "网络工程", "信息安全", "数据科学", "大数据"],
    ["计算机与软件"],
  ],
  [
    ["电子信息", "通信", "微电子", "集成电路", "光电"],
    ["电子信息/通信"],
  ],
  [
    ["自动化", "机器人", "电气工程", "测控"],
    ["自动化/机器人"],
  ],
  [
    ["机械", "车辆", "车辆工程", "航空", "飞行器", "船舶", "工业工程"],
    ["机械/车辆/航空"],
  ],
  [
    ["土木", "建筑", "水利", "环境工程", "测绘", "地质", "化工", "化学工程", "材料", "给排水"],
    ["土建/环境/化工"],
  ],
  [
    ["数学", "应用数学", "统计", "物理学", "应用物理", "力学"],
    ["数学/统计/物理"],
  ],
  [
    ["经济", "金融", "会计", "财务", "管理", "市场营销", "电子商务", "物流", "工商", "国际商务"],
    ["经管/金融/财会"],
  ],
  [
    ["英语", "翻译", "日语", "德语", "法语", "俄语", "西班牙语", "朝鲜语", "阿拉伯语"],
    ["外语/人文"],
  ],
  [
    ["设计", "视觉传达", "环境设计", "数字媒体", "动画", "广告", "新闻", "传播", "播音"],
    ["设计/艺术/传媒"],
  ],
  [
    ["临床", "护理", "药学", "医学", "口腔", "影像", "检验", "基础医学", "农学", "园艺", "植物", "动物", "生物"],
    ["生命/医学/农学"],
  ],
  [
    ["哲学", "社会学", "法学", "汉语言", "历史", "政治", "公共管理", "教育学", "思想政治教育"],
    ["外语/人文"], // 人文学科按目录归类暂归人文组，后续细分
  ],
];

// 年级适配：门槛友好赛 / 成果导向赛（由赛事数据特征推断）
const FRESHMAN_FRIENDLY_SLUGS = new Set([
  "sanchuang-sai", // 三创赛：门槛友好，适合低年级首赛（intro 明确记载）
  "lanqiao-bei", // 蓝桥杯：个人赛、分省赛，低年级常见入口
  "daguang-sai", // 大广赛：投稿制、无队伍硬门槛
  "21shiji-bei", // 演讲赛：个人报名
]);

const OUTCOME_ORIENTED_SLUGS = new Set([
  "tiaozhanbei-kewai", // 挑战杯：学术科技作品，成果导向
  "zggj-dxs-cxcy-ds", // 创新大赛：项目制，成果导向
  "tongji-jianmo", // 统计建模：论文成果
]);

// ─────────────────────────────────────────────
// 匹配工具函数
// ─────────────────────────────────────────────

function normalize(s: string): string {
  return s.trim().toLowerCase();
}

/** 专业开放性短语：不算主力专业匹配，进入弱匹配层（与学科大类同层互斥） */
function hasOpenEnrollment(c: Competition): boolean {
  return c.suitableMajors.some((m) => {
    const sm = normalize(m);
    return (
      !sm.includes("全专业") &&
      (sm.includes("可跨专业") || sm.includes("可组队") || sm.includes("各专业"))
    );
  });
}

/** 用户专业是否与赛事 suitableMajors 精确/同义匹配（仅"全专业"视为精确） */
export function majorMatches(userMajor: string, c: Competition): boolean {
  const um = normalize(userMajor);
  if (!um) return false;
  return c.suitableMajors.some((m) => {
    const sm = normalize(m);
    if (sm.includes("全专业")) return true;
    // 双向子串：软件工程 vs 计算机（不命中）；软件工程 vs 软件工程/计算机类
    return um.includes(sm) || sm.includes(um) || shareKeyword(um, sm);
  });
}

/** 同义词表：归一化不同专业名称的口径 */
const MAJOR_SYNONYMS: Array<[string[], string[]]> = [
  [["软件工程", "软件"], ["计算机", "计算机科学与技术"]],
  [["计算机科学与技术"], ["计算机"]],
  [["电子信息工程", "电子"], ["电子信息"]],
  [["自动化", "电气工程及其自动化", "电气"], ["自动化"]],
  [["机械设计制造及其自动化", "机械工程", "机械"], ["机械"]],
  [["临床医学", "临床"], ["临床医学"]],
  [["统计学", "统计"], ["统计学", "统计"]],
  [["市场营销", "营销"], ["市场营销"]],
];

function shareKeyword(a: string, b: string): boolean {
  return MAJOR_SYNONYMS.some(([left, right]) => {
    const aHit = left.some((k) => a.includes(k)) || right.some((k) => a.includes(k));
    const bHit = left.some((k) => b.includes(k)) || right.some((k) => b.includes(k));
    return aHit && bHit;
  });
}

/** 由用户专业推断学科大类 */
export function inferDomains(userMajor: string): string[] {
  const um = normalize(userMajor);
  if (!um) return [];
  const domains: string[] = [];
  for (const [keywords, cats] of MAJOR_KEYWORD_DOMAINS) {
    if (keywords.some((k) => um.includes(k))) {
      domains.push(...cats);
    }
  }
  return [...new Set(domains)];
}

function verifyScore(status: VerifyStatus): number {
  // 核验状态四态：只有 official_verified 加分，其余一律 0
  return status === "official_verified" ? RULES.VERIFY_OFFICIAL : RULES.VERIFY_OTHER;
}

// ─────────────────────────────────────────────
// 核心打分（纯函数，导出供单测）
// ─────────────────────────────────────────────

export function scoreCompetition(
  profile: UserProfile,
  c: Competition
): { score: number; reasons: Reason[] } {
  const reasons: Reason[] = [];

  // ① 专业匹配、学科大类匹配、多专业开放三档互斥：取最高，不叠加
  const isMajorMatch = majorMatches(profile.major, c);
  const isDomainMatch =
    !isMajorMatch && // 互斥：专业命中后学科大类不再计分
    inferDomains(profile.major).some((d) => d === c.category);
  const isOpenMatch = !isMajorMatch && !isDomainMatch && hasOpenEnrollment(c);
  if (isMajorMatch) {
    reasons.push({
      text: `你的专业「${profile.major}」属于该赛事的主力参赛专业`,
      points: RULES.MAJOR_EXACT,
    });
  } else if (isDomainMatch) {
    reasons.push({
      text: `你的专业「${profile.major}」所属学科与该赛事类别（${c.category}）对口`,
      points: RULES.DOMAIN_MATCH,
    });
  } else if (isOpenMatch) {
    reasons.push({
      text: "该赛事面向多专业开放报名，不限对口专业",
      points: RULES.OPEN_ENROLLMENT,
    });
  }

  // ② 兴趣方向：同维度多标签命中只计一次
  const interestSet = new Set(profile.interests);
  const hasInterest = c.interestTags.some((t) => interestSet.has(t)) || interestSet.has(c.category);
  if (hasInterest) {
    const hit = c.interestTags.find((t) => interestSet.has(t)) ?? c.category;
    reasons.push({
      text: `匹配你感兴趣的竞赛方向「${hit}」`,
      points: RULES.INTEREST,
    });
  }

  // ③ 跨专业友好：仅当专业未精确匹配时作为补偿信号
  if (!isMajorMatch && c.crossDiscipline) {
    reasons.push({
      text: "该赛事对跨专业参赛友好，非对口专业也可组队参加",
      points: RULES.CROSS_DISCIPLINE,
    });
  }

  // ④ 年级适配：档位互斥取最高，不叠加
  const isLowGrade = profile.grade === "大一" || profile.grade === "大二";
  const isHighGrade = profile.grade === "大三" || profile.grade === "大四" || profile.grade === "研究生";
  const lowHit = isLowGrade && FRESHMAN_FRIENDLY_SLUGS.has(c.slug);
  const highHit = isHighGrade && OUTCOME_ORIENTED_SLUGS.has(c.slug);
  if (lowHit && !highHit) {
    reasons.push({
      text: `${profile.grade}参与门槛友好，是常见的低年级首赛选择`,
      points: RULES.GRADE_LOW,
    });
  } else if (highHit) {
    reasons.push({
      text: `${profile.grade}适合冲击此类成果导向型赛事`,
      points: RULES.GRADE_HIGH,
    });
  }

  // ⑤ 核验状态：pending/outdated/unverified 不加分，绝不冒充已核实
  const vs = verifyScore(c.verifyStatus);
  if (vs > 0) {
    reasons.push({
      text: "该赛事信息已完成官方来源核验",
      points: vs,
    });
  }

  const score = reasons.reduce((sum, r) => sum + r.points, 0);
  return { score, reasons };
}

// ─────────────────────────────────────────────
// 推荐 API
// ─────────────────────────────────────────────

export function recommend(profile: UserProfile): Recommendation[] {
  const results: Recommendation[] = [];

  for (const c of competitions_list) {
    if (c.verifyStatus === "unverified") continue; // 未能核实的赛事不进入推荐
    const { score, reasons } = scoreCompetition(profile, c);
    if (score >= RULES.MIN_SCORE) {
      results.push({ competition: c, score, reasons, fallback: false });
    }
  }

  // 排序：分数降序 → 同分时深度精核档案优先（信息更完整可信）→ slug 字典序保证确定性
  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const ta = a.competition.tier === "basic" ? 1 : 0;
    const tb = b.competition.tier === "basic" ? 1 : 0;
    if (ta !== tb) return ta - tb;
    return a.competition.slug.localeCompare(b.competition.slug);
  });

  // 兜底：正常信号不足时，补充"全专业可参加"类赛事
  if (results.length < RULES.TOP_N) {
    const existing = new Set(results.map((r) => r.competition.slug));
    const fallbackPool = competitions_list.filter(
      (c) =>
        c.verifyStatus !== "unverified" &&
        !existing.has(c.slug) &&
        c.suitableMajors.some((m) => normalize(m).includes("全专业")) &&
        (c.crossDiscipline || c.category === "创新创业/综合")
    );
    for (const c of fallbackPool) {
      if (results.length >= RULES.TOP_N) break;
      results.push({
        competition: c,
        score: 0,
        reasons: [
          {
            text: "暂无与你档案直接匹配的信号，推荐这项无专业限制的赛事作为通用选项",
            points: 0,
          },
        ],
        fallback: true,
      });
    }
    // 仍不足时用其余跨专业赛事补齐
    if (results.length < RULES.TOP_N) {
      const rest = competitions_list
        .filter(
          (c) =>
            c.verifyStatus !== "unverified" &&
            !existing.has(c.slug) &&
            !results.some((r) => r.competition.slug === c.slug) &&
            c.crossDiscipline
        )
        .sort((a, b) => a.slug.localeCompare(b.slug));
      for (const c of rest) {
        if (results.length >= RULES.TOP_N) break;
        results.push({
          competition: c,
          score: 0,
          reasons: [
            {
              text: "暂无强匹配信号，这项跨专业赛事可以作为备选了解",
              points: 0,
            },
          ],
          fallback: true,
        });
      }
    }
  }

  return results.slice(0, RULES.TOP_N);
}

export function isSameTier(a: number, b: number): boolean {
  return Math.abs(a - b) < RULES.TIE_BAND;
}
