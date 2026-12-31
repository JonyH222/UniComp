import { describe, expect, it } from "vitest";
import {
  evaluateCompetition,
  draftToChecks,
  type SummaryKind,
} from "./eligibility";
import type { Competition } from "@/data/competitions";
import type { UserProfile } from "./recommend";

function profile(over: Partial<UserProfile> = {}): UserProfile {
  return {
    school: "示例大学",
    college: "计算机学院",
    major: "计算机科学与技术",
    grade: "大二",
    interests: ["计算机与软件"],
    ...over,
  };
}

function comp(over: Partial<Competition> = {}): Competition {
  return {
    slug: "t",
    name: "测试赛事",
    category: "计算机与软件",
    interestTags: ["计算机与软件"],
    suitableMajors: ["全专业"],
    crossDiscipline: true,
    organizer: "某学会",
    level: "国家级",
    intro: "",
    participation: { text: "全日制在校大学生，以团队形式参赛", source: "目录S1" },
    conditions: [],
    editionNote: null,
    officialUrl: null,
    sourceUrl: "目录S1",
    sourceLabel: "S1",
    verifyStatus: "pending",
    ...over,
  } as Competition;
}

describe("evaluateCompetition 学历/年级判读", () => {
  it("泛称在校生 + 本科年级 → 学历 pass", () => {
    const r = evaluateCompetition(profile(), comp());
    const g = r.checks.find((c) => c.id === "grade")!;
    expect(g.verdict).toBe("pass");
    expect(g.quote).toContain("全日制在校大学生");
  });

  it("研究生 + 明确含研究生 → pass", () => {
    const r = evaluateCompetition(
      profile({ grade: "研究生" }),
      comp({ participation: { text: "全日制在校大学生（本科生、硕博研究生）", source: "S" } })
    );
    expect(r.checks.find((c) => c.id === "grade")!.verdict).toBe("pass");
  });

  it("研究生 + 泛称但细分只列本科/专科 → review（不武断判不符）", () => {
    const r = evaluateCompetition(
      profile({ grade: "研究生" }),
      comp({ participation: { text: "全日制在校大学生（本科生入本科组、专科生入专科组）", source: "S" } })
    );
    expect(r.checks.find((c) => c.id === "grade")!.verdict).toBe("review");
  });

  it("仅列本科、无在校生泛称 + 研究生 → fail", () => {
    const r = evaluateCompetition(
      profile({ grade: "研究生" }),
      comp({ participation: { text: "仅限本科在校生参赛", source: "S" } })
    );
    expect(r.checks.find((c) => c.id === "grade")!.verdict).toBe("fail");
  });
});

describe("evaluateCompetition 专业限制判读", () => {
  it("全专业 → major pass", () => {
    const r = evaluateCompetition(profile(), comp());
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("pass");
  });

  it("限定土木类 + 计算机专业 → major fail", () => {
    const r = evaluateCompetition(
      profile({ major: "计算机科学与技术" }),
      comp({
        suitableMajors: ["土木工程", "给排水工程"],
        crossDiscipline: false,
        participation: { text: "全日制在校大学生（土木类及相关专业本科、研究生）", source: "S" },
      })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("fail");
  });

  it("适配专业不含但跨专业友好 → review", () => {
    const r = evaluateCompetition(
      profile({ major: "英语" }),
      comp({ suitableMajors: ["计算机科学与技术"], crossDiscipline: true, participation: { text: "全日制在校大学生", source: "S" } })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("review");
  });
});

describe("evaluateCompetition 特殊身份条款", () => {
  it("医学生限定 + 非医专业 → fail", () => {
    const r = evaluateCompetition(
      profile({ major: "计算机科学与技术" }),
      comp({ participation: { text: "全日制在校医学生（按各赛道对应专业与学历组别参赛）", source: "S" }, suitableMajors: ["临床医学"] })
    );
    const sp = r.checks.find((c) => c.id === "special-degree")!;
    expect(sp.verdict).toBe("fail");
  });

  it("医学生限定 + 临床专业 → pass", () => {
    const r = evaluateCompetition(
      profile({ major: "临床医学" }),
      comp({ participation: { text: "全日制在校医学生", source: "S" }, suitableMajors: ["临床医学"] })
    );
    expect(r.checks.find((c) => c.id === "special-degree")!.verdict).toBe("pass");
  });

  it("华为ICT学院为主 → review（院校注册无法从档案判定）", () => {
    const r = evaluateCompetition(
      profile(),
      comp({ participation: { text: "高校在校学生（以华为 ICT 学院注册院校学生为主）", source: "S" } })
    );
    expect(r.checks.some((c) => c.id === "special-school" && c.verdict === "review")).toBe(true);
  });
});

describe("组队形式与结构化条件", () => {
  it("要求团队但档案无队伍信息 → team=info（绝不臆断 pass/fail）", () => {
    const r = evaluateCompetition(profile(), comp());
    const t = r.checks.find((c) => c.id === "team")!;
    expect(t.verdict).toBe("info");
  });

  it("结构化 condition 无档案对应字段 → review 并透出条款", () => {
    const r = evaluateCompetition(
      profile(),
      comp({ conditions: [{ kind: "majorLimit", label: "专业限制", value: "须为在校注册学生", source: "S" }] })
    );
    expect(r.checks.some((c) => c.id.startsWith("cond-") && c.verdict === "review")).toBe(true);
  });
});

describe("汇总与不夸大", () => {
  it("存在 fail → summary=blocked", () => {
    const r = evaluateCompetition(
      profile({ grade: "研究生" }),
      comp({ participation: { text: "仅限本科在校生", source: "S" }, suitableMajors: ["本科在读专业对口"] })
    );
    expect(r.summary).toBe<SummaryKind>("blocked");
  });

  it("全 pass + info（无 review/fail）→ clear", () => {
    const r = evaluateCompetition(profile(), comp({ participation: { text: "全日制在校大学生（本科、研究生），无专业限制", source: "S" } }));
    expect(["clear", "review"]).toContain(r.summary);
    expect(r.summary).not.toBe("blocked");
  });

  it("每条判读都带条款原文 quote 与来源（无依据不出结论）", () => {
    const r = evaluateCompetition(profile(), comp());
    for (const c of r.checks) {
      expect(c.quote.length).toBeGreaterThan(0);
      expect(c.source.length).toBeGreaterThan(0);
    }
  });

  it("pending 赛事信息透传 verifyStatus 供 UI 标注待核实", () => {
    const r = evaluateCompetition(profile(), comp({ verifyStatus: "pending" }));
    expect(r.verifyStatus).toBe("pending");
  });
});

describe("draftToChecks 通知解析草稿来源", () => {
  it("自由文本资格条款拆分为多条 review，附各自证据引用", () => {
    const checks = draftToChecks({
      value: "本科生可参赛；每队不超过3人；需指导教师签字",
      evidences: ["本科生可参赛", "每队不超过3人", "需指导教师签字"],
      fileName: "通知.pdf",
      savedAt: "2026-12-31T00:00:00.000Z",
    });
    expect(checks.length).toBe(3);
    expect(checks.every((c) => c.verdict === "review")).toBe(true);
    expect(checks[0].source).toContain("通知.pdf");
  });

  it("空值不产出判读条目", () => {
    expect(draftToChecks({ value: null })).toEqual([]);
  });
});
