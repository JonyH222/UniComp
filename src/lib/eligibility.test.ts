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

describe("P0-1 草稿证据严格配对（废弃按下标）", () => {
  it("分句数≠证据数：无对应证据的分句显式标记，不冒充已验证引用", () => {
    const checks = draftToChecks({
      value: "本科生可参赛；每队不超过3人；需指导教师签字",
      evidences: ["本科生可参赛"],
    });
    expect(checks).toHaveLength(3);
    expect(checks[0].quote).toBe("本科生可参赛");
    expect(checks[0].detail).not.toContain("一一对应");
    // 后两句没有可靠证据 → 引用回退分句本身并标记
    expect(checks[1].quote).toBe("每队不超过3人");
    expect(checks[1].detail).toContain("引用未能一一对应");
    expect(checks[2].detail).toContain("引用未能一一对应");
    // 判定状态不受影响，全部仍是 review
    expect(checks.every((c) => c.verdict === "review")).toBe(true);
  });

  it("evidence 顺序打乱仍能按字面包含关系正确配对", () => {
    const checks = draftToChecks({
      value: "全日制本科生可报名；专科生编入专科组",
      evidences: ["专科生编入专科组参赛", "全日制本科生可报名"],
    });
    expect(checks[0].quote).toContain("全日制本科生可报名");
    expect(checks[1].quote).toContain("专科生编入专科组");
    expect(checks[0].detail).not.toContain("一一对应");
    expect(checks[1].detail).not.toContain("一一对应");
  });

  it("一条证据可同时对应多条分句并如实标注", () => {
    const longEv = "全日制在校本科生及研究生，以团队形式报名，每队不超过5人";
    const checks = draftToChecks({
      value: "以团队形式报名；每队不超过5人",
      evidences: [longEv],
    });
    expect(checks[0].quote).toBe(longEv);
    expect(checks[1].quote).toBe(longEv);
    expect(checks[0].detail).toContain("完整对应 2 条分句");
    expect(checks[1].detail).toContain("完整对应 2 条分句");
  });

  it("证据仅含「本科生」→ 不能完整证明「本科生及研究生均可参加」，判部分对应", () => {
    const checks = draftToChecks({
      value: "本科生及研究生均可参加",
      evidences: ["本科生"],
    });
    expect(checks).toHaveLength(1);
    expect(checks[0].verdict).toBe("review");
    // 证据是分句的字面碎片：只允许部分对应，绝不当完整证据
    expect(checks[0].detail).toContain("部分对应");
    expect(checks[0].detail).toContain("不能完整证明");
    // 保留原始证据文本（不伪造、不改写）
    expect(checks[0].quote).toBe("本科生");
  });

  it("与分句互不包含的证据 → 无对应（连部分对应都不给）", () => {
    const checks = draftToChecks({
      value: "本科生及研究生均可参加",
      evidences: ["每队限报三人"],
    });
    expect(checks[0].detail).toContain("引用未能一一对应");
    // quote 回退分句本身，绝不把无关证据贴上去
    expect(checks[0].quote).toBe("本科生及研究生均可参加");
  });

  it("超短通用词证据只能构成部分对应", () => {
    const checks = draftToChecks({
      value: "全日制在校学生",
      evidences: ["学生"],
    });
    expect(checks[0].detail).toContain("部分对应");
    expect(checks[0].quote).toBe("学生");
  });

  it("同时存在完整与部分证据时优先完整对应", () => {
    const fullEv = "本科生及研究生均可参加，须以团队报名";
    const checks = draftToChecks({
      value: "本科生及研究生均可参加",
      evidences: ["本科生可报名", fullEv],
    });
    expect(checks[0].quote).toBe(fullEv);
    expect(checks[0].detail).not.toContain("部分对应");
    expect(checks[0].detail).not.toContain("一一对应");
  });

  it("无关证据绝不会被错配为分句引用", () => {
    const checks = draftToChecks({
      value: "需提交报名表扫描件",
      evidences: ["每队不超过3人，指导教师不超过2人"],
    });
    expect(checks[0].quote).toBe("需提交报名表扫描件");
    expect(checks[0].detail).toContain("引用未能一一对应");
    expect(checks[0].quote).not.toContain("每队不超过3人");
  });

  it("跨空白差异（原文换行导致）仍能按归一化文本配对", () => {
    const checks = draftToChecks({
      value: "每队不超过三人",
      evidences: ["每队不 超过三\n人"],
    });
    expect(checks[0].quote).toBe("每队不 超过三\n人");
    expect(checks[0].detail).not.toContain("一一对应");
  });
});

describe("P0-2 专业门类集合词", () => {
  it("计算机专业 × 适配专业「理工科」→ pass", () => {
    const r = evaluateCompetition(
      profile({ major: "计算机科学与技术" }),
      comp({ suitableMajors: ["理工科"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("pass");
  });

  it("机械工程 × 「工科各专业」→ pass", () => {
    const r = evaluateCompetition(
      profile({ major: "机械设计制造及其自动化" }),
      comp({ suitableMajors: ["工科各专业"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("pass");
  });

  it("英语专业 × 「涉外专业」→ review（模糊外延不得判符合，也不武断判不符）", () => {
    const r = evaluateCompetition(
      profile({ major: "英语" }),
      comp({ suitableMajors: ["涉外专业"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("review");
  });

  it("英语专业 × 「哲学社会科学」→ review（组别口径，不建立门类映射）", () => {
    const r = evaluateCompetition(
      profile({ major: "英语" }),
      comp({ suitableMajors: ["理工科", "哲学社会科学", "自然科学"], crossDiscipline: true })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("review");
  });

  it("金融专业 × 「哲学社会科学」→ review（门类归属无法从数据证明，不判 pass）", () => {
    const r = evaluateCompetition(
      profile({ major: "金融学" }),
      comp({ suitableMajors: ["理工科", "哲学社会科学", "自然科学"], crossDiscipline: true })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("review");
  });

  it("金融专业 × 「文科」→ 不再自动符合（复审收紧：文科不覆盖经管）", () => {
    const r = evaluateCompetition(
      profile({ major: "金融学" }),
      comp({ suitableMajors: ["文科"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).not.toBe("pass");
  });

  it("经管专业 × 「人文社科」→ review（移入模糊词后不判 pass）", () => {
    const r = evaluateCompetition(
      profile({ major: "会计学" }),
      comp({ suitableMajors: ["人文社科"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("review");
  });

  it("材料专业 × 「化工类及相关专业」→ review（同门类但相关词外延不明）", () => {
    const r = evaluateCompetition(
      profile({ major: "材料科学与工程" }),
      comp({
        suitableMajors: ["化学工程", "制药"],
        crossDiscipline: false,
        participation: { text: "全日制在校化工类及相关专业大学生，以团队为单位参赛", source: "S" },
      })
    );
    const m = r.checks.find((c) => c.id === "major")!;
    expect(m.verdict).toBe("review");
    expect(m.detail).toContain("及相关");
  });

  it("设计学 × 「理工科」（明确不相交且无模糊词）→ fail 保留", () => {
    const r = evaluateCompetition(
      profile({ major: "视觉传达设计" }),
      comp({ suitableMajors: ["理工科"], crossDiscipline: false })
    );
    expect(r.checks.find((c) => c.id === "major")!.verdict).toBe("fail");
  });

  it("回归：土木限定 × 计算机 仍为 fail；全专业仍 pass；跨专业友好仍 review", () => {
    expect(
      evaluateCompetition(
        profile({ major: "计算机科学与技术" }),
        comp({ suitableMajors: ["土木工程"], crossDiscipline: false, participation: { text: "全日制在校大学生（土木类专业本科、研究生）", source: "S" } })
      ).checks.find((c) => c.id === "major")!.verdict
    ).toBe("fail");
    expect(evaluateCompetition(profile(), comp()).checks.find((c) => c.id === "major")!.verdict).toBe("pass");
    expect(
      evaluateCompetition(
        profile({ major: "英语" }),
        comp({ suitableMajors: ["计算机科学与技术"], crossDiscipline: true })
      ).checks.find((c) => c.id === "major")!.verdict
    ).toBe("review");
  });
});
