// Phase C：赛事资格规则判读引擎（纯函数，0 API 调用，确定性）
//
// 设计原则：
//   1. 只做规则可判定的事：学历/年级、专业限制、在校身份、组队形式；
//   2. 每条结论必须携带依据（规则原文摘录 + 数据来源），风格对齐 Phase B 证据纪律；
//   3. 判不了就说判不了：review/info 不是失败，是诚实；绝不为凑"符合"而猜测；
//   4. 目录赛事 verifyStatus=pending 时整体标注"待核实"，不冒充官方结论。

import type { Competition, VerifyStatus } from "@/data/competitions";
import { majorMatches, inferDomains, type Grade, type UserProfile } from "./recommend";

export type Verdict = "pass" | "fail" | "review" | "info";

export interface RuleCheck {
  id: string;
  label: string;
  verdict: Verdict;
  /** 面向用户的判读说明 */
  detail: string;
  /** 判读依据：赛事条款原文摘录（目录 participation.text / condition.value） */
  quote: string;
  /** 条款来源标注（目录来源 / 通知解析来源） */
  source: string;
}

export type SummaryKind = "clear" | "review" | "blocked";

export interface EligibilityReport {
  slug: string;
  name: string;
  verifyStatus: VerifyStatus;
  checks: RuleCheck[];
  summary: SummaryKind;
  /** 供 UI 展示的一句话总结（不夸大） */
  headline: string;
}

// ─────────────────────────────────────────────
// 文本规则词典（集中区：新增表述只改这里）
// ─────────────────────────────────────────────

const DEGREE_TERMS: Array<{ re: RegExp; grades: Grade[] }> = [
  { re: /本科/, grades: ["大一", "大二", "大三", "大四"] },
  { re: /研究生|硕博/, grades: ["研究生"] },
  { re: /专科|高职/, grades: ["大一", "大二", "大三", "大四"] }, // 专科生按本专科口径，暂无法区分学制，见 review 规则
];

const ALL_DEGREE_RE = /全日制在校大学生|高校在校学生|在校大学生/;
const TEAM_RE = /团队|队伍|组队|小组/;
const INDIVIDUAL_RE = /个人/;

const MEDICAL_RE = /医学生|医学类/;
const DOMAIN_HINTS: Array<[RegExp, string]> = [
  [/土木/, "土建/环境/化工"],
  [/化工|化学工程/, "土建/环境/化工"],
  [/计算机|软件|人工智能/, "计算机与软件"],
  [/电子|通信|集成电路/, "电子信息/通信"],
  [/自动化|机器人/, "自动化/机器人"],
  [/数学|统计/, "数学/统计/物理"],
  [/设计|传媒|数字媒体/, "设计/艺术/传媒"],
  [/经济|管理|金融/, "经管/金融/财会"],
];



// ─────────────────────────────────────────────
// 单条赛事判读
// ─────────────────────────────────────────────

export function evaluateCompetition(profile: UserProfile, c: Competition): EligibilityReport {
  const checks: RuleCheck[] = [];
  const p = c.participation?.text ?? "";
  const pSource = c.participation?.source ?? c.sourceUrl;

  // ① 学历/年级条款（从 participation 文本判定）
  if (p) {
    const mentioned = DEGREE_TERMS.filter((d) => d.re.test(p));
    const generic = ALL_DEGREE_RE.test(p);
    if (mentioned.length === 0 && generic) {
      // "全日制在校大学生"未细分学历 → 在校身份核对
      checks.push({
        id: "grade",
        label: "学历要求",
        verdict: "pass",
        detail: `条款要求全日制在校生，你的档案年级为「${profile.grade}」，符合在校生身份。`,
        quote: p,
        source: pSource,
      });
    } else if (mentioned.some((m) => m.grades.includes(profile.grade))) {
      const hits = mentioned.filter((m) => m.grades.includes(profile.grade));
      // 仅命中"专科/高职"表述（本科年级用户按本专科混排条款处理）→ 组别需核实
      const onlyVocational = hits.every((h) => h.re === DEGREE_TERMS[2].re);
      checks.push({
        id: "grade",
        label: "学历要求",
        verdict: onlyVocational ? "review" : "pass",
        detail: onlyVocational
          ? `条款中与你相关的表述为「${matchSnippet(hits[0].re, p)}」，你为「${profile.grade}」：目录未区分本科/专科学制，需按组别核实。`
          : `条款明确覆盖你所在的学历组（${profile.grade}）。`,
        quote: p,
        source: pSource,
      });
    } else if (mentioned.length > 0) {
      // 主句含"在校大学生"泛称但细分组别未列出你的学历 → 存疑而非武断不符
      checks.push({
        id: "grade",
        label: "学历要求",
        verdict: generic ? "review" : "fail",
        detail: generic
          ? `条款主句为在校生，但列出的组别（${mentioned.map((m) => m.re.source).join("/")}）未包含你的「${profile.grade}」，需按当年规程核实。`
          : `条款仅列出 ${mentioned.map((m) => m.re.source).join("/")} 组别，你的「${profile.grade}」不在其中。若近年规程有放宽，以官方当年通知为准。`,
        quote: p,
        source: pSource,
      });
    } else {
      checks.push({
        id: "grade",
        label: "学历要求",
        verdict: "review",
        detail: "参赛对象表述未出现可判定的学历关键词，无法自动判读，请人工核对原文。",
        quote: p,
        source: pSource,
      });
    }

    // 特殊身份条款（医学生/专业门类限定）
    const special = matchSpecialClause(p, profile);
    if (special) checks.push(special);
  }

  // ② 专业限制（suitableMajors + 文本门类暗示）
  const majors = c.suitableMajors.join("、");
  if (c.suitableMajors.some((m) => m.includes("全专业"))) {
    checks.push({
      id: "major",
      label: "专业限制",
      verdict: "pass",
      detail: `面向全专业开放（目录标注：${majors}）。`,
      quote: majors,
      source: c.sourceUrl,
    });
  } else {
    const domainHint = DOMAIN_HINTS.find(([re]) => re.test(p));
    const userDomains = inferDomains(profile.major);
    if (domainHint && !userDomains.includes(domainHint[1])) {
      checks.push({
        id: "major",
        label: "专业限制",
        verdict: "fail",
        detail: `条款将参赛范围限定在「${matchSnippet(domainHint[0], p) || domainHint[0].source}」，你的专业「${profile.major}」不属于该门类。`,
        quote: p,
        source: pSource,
      });
    } else if (majorMatches(profile.major, c)) {
      checks.push({
        id: "major",
        label: "专业限制",
        verdict: "pass",
        detail: `你的专业「${profile.major}」在目录适配专业列表中。`,
        quote: majors,
        source: c.sourceUrl,
      });
    } else {
      checks.push({
        id: "major",
        label: "专业限制",
        verdict: c.crossDiscipline ? "review" : "fail",
        detail: c.crossDiscipline
          ? `目录适配专业未直接列出「${profile.major}」，但该赛事标注跨专业友好，通常可组队参加，需核实。`
          : `目录适配专业（${majors}）不含你的专业「${profile.major}」，且不标注跨专业友好。`,
        quote: majors,
        source: c.sourceUrl,
      });
    }
  }

  // ③ 组队形式（档案无队伍信息 → 永远不定为 pass/fail）
  if (TEAM_RE.test(p) || c.conditions.some((x) => x.kind === "teamSize" || x.kind === "enrollment")) {
    const teamCond = c.conditions.find((x) => x.kind === "teamSize" || x.kind === "enrollment");
    checks.push({
      id: "team",
      label: "组队形式",
      verdict: "info",
      detail: INDIVIDUAL_RE.test(p) && TEAM_RE.test(p)
        ? "条款允许个人或团队形式，取决于你的实际组队情况，请自行确认。"
        : `该赛事要求团队参赛${teamCond ? `（${teamCond.value}）` : ""}，档案中无队伍信息，需你确认是否已组队。`,
      quote: teamCond?.value ?? p,
      source: teamCond?.source ?? pSource,
    });
  }

  // ④ 结构化条件兜底（目录已结构化的其余条款逐条透出）
  for (const cond of c.conditions) {
    if (cond.kind === "teamSize" || cond.kind === "enrollment") continue; // 已在③展示
    checks.push({
      id: `cond-${cond.kind}-${checks.length}`,
      label: cond.label,
      verdict: "review",
      detail: `目录已收录该条款（${cond.value}），暂无对应档案字段可自动判定，请人工核对。`,
      quote: cond.value,
      source: cond.source,
    });
  }

  const hasFail = checks.some((k) => k.verdict === "fail");
  const hasReview = checks.some((k) => k.verdict === "review");
  const summary: SummaryKind = hasFail ? "blocked" : hasReview ? "review" : "clear";
  const headline = hasFail
    ? "存在与你档案直接冲突的条款"
    : hasReview
      ? "未见直接冲突，但有事项需核实后才能确认资格"
      : "目录所载各项条件均与你的档案不冲突（信息待官方核实）";

  return { slug: c.slug, name: c.name, verifyStatus: c.verifyStatus, checks, summary, headline };
}

function matchSnippet(re: RegExp, text: string): string {
  const m = text.match(re);
  if (!m) return "";
  const at = m.index ?? 0;
  const start = Math.max(0, at - 12);
  return text.slice(start, at + m[0].length + 12).trim();
}

function matchSpecialClause(p: string, profile: UserProfile): RuleCheck | null {
  if (MEDICAL_RE.test(p)) {
    const isMed = /医|临床|护理|药|口腔|检验|康复/.test(profile.major);
    return {
      id: "special-degree",
      label: "身份限定",
      verdict: isMed ? "pass" : "fail",
      detail: isMed
        ? `条款限定医学生，你的专业「${profile.major}」属医学门类。`
        : `条款限定「医学生」参赛，你的专业「${profile.major}」不在医学门类，判为不符。`,
      quote: p,
      source: "参赛对象条款",
    };
  }
  if (/华为\s*ICT/i.test(p)) {
    return {
      id: "special-school",
      label: "身份限定",
      verdict: "review",
      detail: "条款以华为 ICT 学院注册院校学生为主，你所在院校是否注册无法从档案判定，需人工核实。",
      quote: p,
      source: "参赛对象条款",
    };
  }
  if (/毕业\s*\d+\s*年内/.test(p)) {
    return {
      id: "special-graduate-window",
      label: "身份限定",
      verdict: "info",
      detail: "条款允许毕业后 N 年内参赛，在校生天然满足，无需处理。",
      quote: p,
      source: "参赛对象条款",
    };
  }
  return null;
}

// ─────────────────────────────────────────────
// 通知解析草稿来源：条款透出（纯规则层无法对自由文本判读 → 一律 review）
// ─────────────────────────────────────────────

export interface DraftClauseInput {
  value: string | null;
  evidences?: string[];
  fileName?: string;
  savedAt?: string;
}

export function draftToChecks(d: DraftClauseInput): RuleCheck[] {
  if (!d.value) return [];
  const clauses = d.value
    .split(/[；;。\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return clauses.map((clause, i) => ({
    id: `draft-${i}`,
    label: "通知条款",
    verdict: "review" as Verdict,
    detail: "来自你上传通知的解析结果（纯规则层不自动判读自由文本），请对照下方原文引用人工核对。",
    quote: (d.evidences && d.evidences[i]) || clause,
    source: `通知解析草稿${d.fileName ? `（${d.fileName}）` : ""}${d.savedAt ? ` · ${d.savedAt.slice(0, 10)}` : ""}`,
  }));
}
