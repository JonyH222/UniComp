import { describe, it, expect } from "vitest";
import {
  recommend,
  scoreCompetition,
  majorMatches,
  inferDomains,
  RULES,
  type UserProfile,
} from "./recommend";
import {
  competitions,
  getCompetition,
  type Competition,
  type VerifyStatus,
} from "@/data/competitions";

// ─────────────────────────────────────────────
// 测试工具
// ─────────────────────────────────────────────

function P(
  major: string,
  grade: UserProfile["grade"],
  interests: string[]
): UserProfile {
  return { school: "测试大学", college: "测试学院", major, grade, interests };
}

function makeComp(over: Partial<Competition>): Competition {
  return {
    slug: "mock-comp",
    name: "Mock 赛事",
    category: "计算机与软件",
    interestTags: ["计算机与软件"],
    suitableMajors: ["计算机"],
    crossDiscipline: false,
    organizer: "测试主办方",
    level: "国家级",
    intro: "测试用",
    participation: null,
    conditions: [],
    editionNote: null,
    officialUrl: null,
    sourceUrl: "https://example.com",
    sourceLabel: "测试来源",
    verifyStatus: "pending",
    ...over,
  };
}

// ─────────────────────────────────────────────
// 一、8 组典型档案：推荐结果合理性
// ─────────────────────────────────────────────

describe("8 组典型档案推荐", () => {
  it("① 软件工程·大一·兴趣[计算机]：蓝桥杯/计算机设计大赛应进前 3，个人赛与门槛友好生效", () => {
    const recs = recommend(P("软件工程", "大一", ["计算机与软件"]));
    expect(recs.length).toBeGreaterThan(0);
    const slugs = recs.slice(0, 3).map((r) => r.competition.slug);
    expect(slugs).toContain("lanqiao-bei");
    const lb = recs.find((r) => r.competition.slug === "lanqiao-bei")!;
    expect(lb.reasons.some((x) => x.text.includes("主力参赛专业"))).toBe(true);
    expect(lb.reasons.some((x) => x.text.includes("门槛友好"))).toBe(true);
  });

  it("② 机械设计·大三·兴趣[机械,创新]：工程实践大赛/机械相关应在前列", () => {
    const recs = recommend(
      P("机械设计制造及其自动化", "大三", ["机械/车辆/航空", "创新创业/综合"])
    );
    expect(recs[0].score).toBeGreaterThanOrEqual(RULES.MIN_SCORE);
    expect(
      recs.slice(0, 4).map((r) => r.competition.slug)
    ).toContain("quanguo-dxs-gongcheng-shijian");
  });

  it("③ 英语·大二·兴趣[外语]：外研社杯/21世纪杯应居前列且为正常推荐", () => {
    const recs = recommend(P("英语", "大二", ["外语/人文"]));
    const top3 = recs.slice(0, 3).map((r) => r.competition.slug);
    expect(top3).toContain("waiyanshe-guocai-bei");
    expect(top3).toContain("21shiji-bei");
    expect(recs[0].fallback).toBe(false);
  });

  it("④ 统计学·研究生·兴趣[统计,经管]：统计建模/市调应居前列", () => {
    const recs = recommend(
      P("统计学", "研究生", ["数学/统计/物理", "经管/金融/财会"])
    );
    const top5 = recs.slice(0, 5).map((r) => r.competition.slug);
    expect(top5).toContain("tongji-jianmo");
    expect(top5).toContain("shichang-diaocha");
  });

  it("⑤ 视觉传达·大一·兴趣[设计]：大广赛应进前列", () => {
    const recs = recommend(P("视觉传达设计", "大一", ["设计/艺术/传媒"]));
    const top5 = recs.slice(0, 5).map((r) => r.competition.slug);
    expect(top5).toContain("daguang-sai");
  });

  it("⑥ 临床医学·大三·兴趣[医学]：医学技术技能大赛应为高分推荐", () => {
    const recs = recommend(P("临床医学", "大三", ["生命/医学/农学"]));
    expect(recs[0].competition.slug).toBe("yixue-keji-jineng");
  });

  it("⑦ 电子商务·大二·兴趣[经管,创业]：三创赛应进前列", () => {
    const recs = recommend(
      P("电子商务", "大二", ["经管/金融/财会", "创新创业/综合"])
    );
    const top3 = recs.slice(0, 3).map((r) => r.competition.slug);
    expect(top3).toContain("sanchuang-sai");
  });

  it("⑧ 法学·大一·兴趣[]：得到推荐结果（含兜底），不报错", () => {
    const recs = recommend(P("法学", "大一", []));
    expect(recs.length).toBeGreaterThan(0);
    expect(recs.length).toBeLessThanOrEqual(RULES.TOP_N);
  });
});

// ─────────────────────────────────────────────
// 二、边界测试（用户指定 5 项）
// ─────────────────────────────────────────────

describe("边界：互斥与防重复计分", () => {
  it("A. 专业匹配与学科大类匹配不重复加分（同一事实只计一次）", () => {
    const comp = makeComp({
      slug: "cs-comp",
      category: "计算机与软件",
      suitableMajors: ["计算机"],
    });
    const { score, reasons } = scoreCompetition(
      P("计算机科学与技术", "大三", []),
      comp
    );
    // 只应有专业匹配的 40 分，不得再叠加学科大类 20 分
    expect(score).toBe(RULES.MAJOR_EXACT);
    expect(reasons.some((r) => r.text.includes("主力参赛专业"))).toBe(true);
    expect(reasons.some((r) => r.text.includes("所属学科"))).toBe(false);
  });

  it("B. 同一赛事多个兴趣标签命中，兴趣维度只计一次", () => {
    const comp = makeComp({
      slug: "multi-tag",
      interestTags: ["计算机与软件", "设计/艺术/传媒"],
    });
    const { score, reasons } = scoreCompetition(
      P("哲学", "大一", ["计算机与软件", "设计/艺术/传媒"]),
      comp
    );
    const interestReasons = reasons.filter((r) =>
      r.text.includes("感兴趣的竞赛方向")
    );
    expect(interestReasons.length).toBe(1);
    expect(score).toBe(RULES.INTEREST);
  });

  it("C. 待核实（pending）赛事不获得已核实赛事的可信度加分", () => {
    const base = { slug: "verify-contrast", suitableMajors: ["天文学"] };
    const pending = makeComp({ ...base, verifyStatus: "pending" as VerifyStatus });
    const verified = makeComp({
      ...base,
      verifyStatus: "official_verified" as VerifyStatus,
    });
    const sPending = scoreCompetition(P("天文学", "大三", []), pending);
    const sVerified = scoreCompetition(P("天文学", "大三", []), verified);
    expect(sPending.reasons.some((r) => r.text.includes("官方来源核验"))).toBe(
      false
    );
    expect(sVerified.reasons.some((r) => r.text.includes("官方来源核验"))).toBe(
      true
    );
    expect(sVerified.score - sPending.score).toBe(RULES.VERIFY_OFFICIAL);
  });

  it("D. 无匹配信号时正确兜底：不含任何编造匹配，兜底项诚实标注", () => {
    const recs = recommend(P("", "大一", []));
    expect(recs.length).toBeGreaterThan(0);
    for (const r of recs) {
      expect(r.competition.verifyStatus).not.toBe("unverified");
      // 空档案不得出现专业匹配 / 学科大类 / 兴趣匹配任何一条"编造"理由
      expect(r.reasons.some((x) => x.text.includes("主力参赛专业"))).toBe(
        false
      );
      expect(r.reasons.some((x) => x.text.includes("所属学科"))).toBe(false);
      expect(r.reasons.some((x) => x.text.includes("感兴趣的竞赛方向"))).toBe(
        false
      );
      // 每项的分值与理由可核对
      expect(r.score).toBe(r.reasons.reduce((s, x) => s + x.points, 0));
    }
    // 非兜底项（如年级门槛友好 + 跨专业凑分）必须给出对应理由；
    // 兜底项必须诚实声明"暂无匹配信号"
    const fallbacks = recs.filter((r) => r.fallback);
    for (const r of fallbacks) {
      expect(r.reasons[0].text).toContain("暂无");
    }
    // 空档案下，低年级门槛友好赛（如蓝桥 15+10=25）允许进入正常推荐，
    // 但兜底池应优先"全专业可参加"类
    if (fallbacks.length > 0) {
      const first = fallbacks[0].competition;
      expect(
        first.suitableMajors.some((m) => m.includes("全专业")) ||
          first.crossDiscipline
      ).toBe(true);
    }
  });

  it("E. 相同档案输入始终产生相同结果（确定性）", () => {
    const profile = P("软件工程", "大一", ["计算机与软件", "数学/统计/物理"]);
    const a = recommend(profile);
    const b = recommend(profile);
    expect(a).toEqual(b);
  });
});

// ─────────────────────────────────────────────
// 三、引擎契约测试
// ─────────────────────────────────────────────

describe("引擎契约", () => {
  it("unverified 赛事绝不进入推荐输出", () => {
    const recs = recommend(P("软件工程", "大三", ["计算机与软件"]));
    expect(recs.every((r) => r.competition.verifyStatus !== "unverified")).toBe(
      true
    );
  });

  it("推荐数量不超过 TOP_N=8，且理由分值与总分一致", () => {
    const recs = recommend(P("机械设计制造及其自动化", "大三", ["机械/车辆/航空"]));
    expect(recs.length).toBeLessThanOrEqual(RULES.TOP_N);
    for (const r of recs) {
      expect(r.score).toBe(r.reasons.reduce((s, x) => s + x.points, 0));
    }
  });

  it("真实数据集：20 项全部有唯一 slug 与四态核验枚举", () => {
    const slugs = competitions.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const allowed: VerifyStatus[] = [
      "official_verified",
      "pending",
      "outdated",
      "unverified",
    ];
    expect(
      competitions.every((c) => allowed.includes(c.verifyStatus))
    ).toBe(true);
  });

  it("专业映射：典型专业推断出正确学科", () => {
    expect(inferDomains("软件工程")).toContain("计算机与软件");
    expect(inferDomains("临床医学")).toContain("生命/医学/农学");
    expect(inferDomains("视觉传达设计")).toContain("设计/艺术/传媒");
    expect(majorMatches("软件工程", getCompetition("lanqiao-bei")!)).toBe(true);
    expect(majorMatches("护理学", getCompetition("lanqiao-bei")!)).toBe(false);
  });
});
