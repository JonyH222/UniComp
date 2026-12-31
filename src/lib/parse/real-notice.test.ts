import { describe, expect, it } from "vitest";
import { verifyEvidence, awardsEvidenceAcceptable, type RawField } from "./schema";
import { REAL_NOTICE_TEXT } from "./real-notice-snapshot";

// 真实通知回归测试（Phase B 针对性修复验收）
// 依据 2026-12-31 对上海工程技术大学真实智能车竞赛通知的实测复盘：
//   旧缺陷A：报名时间/提交材料真实存在，但模型跨段拼接单条引用被整条拒绝 → 假阴性
//   旧缺陷B：原文无奖项，模型引用"晋级规则"且引用真实存在 → 被全文匹配放行 → 假阳性
// 本文件用【确定性模拟的模型输出】验证校验层修复；模型实际行为由服务端真实重跑另行报告。

function raw(over: Record<string, RawField | null> = {}): Record<string, RawField | null> {
  return {
    name: null, organizer: null, level: null, registration: null,
    eligibility: null, materials: null, awards: null, ...over,
  };
}

describe("真实通知·多段证据（修复旧缺陷A）", () => {
  it("断言1+2：预报名(6月5日)与正式报名(6月20日)分别绑定独立证据 → ok 且不混淆", () => {
    const r = verifyEvidence(
      raw({
        registration: {
          value: "校内预选赛预报名：2026年6月5日前；晋级华东赛正式报名：6月20日前",
          evidences: [
            "2026年6月5日前，队伍进行预报名",
            "6月20日前完成正式报名",
          ],
        },
      }),
      REAL_NOTICE_TEXT
    );
    const reg = r.find((f) => f.key === "registration")!;
    expect(reg.status).toBe("ok");
    expect(reg.evidences).toHaveLength(2);
    // 每个节点绑定各自的证据，不混淆
    expect(reg.evidences![0]).toContain("6月5日");
    expect(reg.evidences![0]).not.toContain("6月20日");
    expect(reg.evidences![1]).toContain("6月20日");
    expect(reg.evidences![1]).not.toContain("6月5日");
  });

  it("断言3：提交材料多个事项以独立证据分别验证 → ok", () => {
    const r = verifyEvidence(
      raw({
        materials: {
          value: "在线表格填写队伍基本信息；竞赛网站报名表格填写队伍完整信息",
          evidences: [
            "根据下图二维码进入在线表格链接",
            "填写队伍基本信息",
            "根据竞赛网站报名表格填写队伍完整信息",
          ],
        },
      }),
      REAL_NOTICE_TEXT
    );
    const m = r.find((f) => f.key === "materials")!;
    expect(m.status).toBe("ok");
    expect(m.evidences).toHaveLength(3);
  });

  it("任一段证据不存在 → 整个字段仍被拒绝（不因多段而放宽）", () => {
    const r = verifyEvidence(
      raw({
        registration: {
          value: "6月5日预报名；9月99日补报名",
          evidences: ["2026年6月5日前，队伍进行预报名", "9月99日前可补报名"],
        },
      }),
      REAL_NOTICE_TEXT
    );
    expect(r.find((f) => f.key === "registration")!.status).toBe("unverified");
  });
});

describe("真实通知·拼接引用拒绝（旧缺陷A的直接回归）", () => {
  it("断言5：把原文两处不连续时间拼接为一条伪连续引用 → 必须拒绝", () => {
    const spliced = "2026年6月5日前，队伍进行预报名6月20日前完成正式报名";
    // 前提：两段各自真实存在，拼接体不存在
    const norm = REAL_NOTICE_TEXT.replace(/\s+/g, "");
    expect(norm).toContain("2026年6月5日前，队伍进行预报名");
    expect(norm).toContain("6月20日前完成正式报名");
    expect(norm).not.toContain(spliced.replace(/\s+/g, ""));
    const r = verifyEvidence(
      raw({ registration: { value: "6月5日前预报名，6月20日前正式报名", evidence: spliced } }),
      REAL_NOTICE_TEXT
    );
    expect(r.find((f) => f.key === "registration")!.status).toBe("unverified");
  });

  it("断言6：原文完全没有的信息（凭空编造引用）→ 拒绝；无 value → missing", () => {
    const r = verifyEvidence(
      raw({
        registration: { value: "报名截止2026年8月1日", evidence: "报名截止日期为2026年8月1日" },
        awards: null,
      }),
      REAL_NOTICE_TEXT
    );
    expect(r.find((f) => f.key === "registration")!.status).toBe("unverified");
    expect(r.find((f) => f.key === "registration")!.value).toBeNull();
    expect(r.find((f) => f.key === "awards")!.status).toBe("missing");
  });
});

describe("真实通知·奖项语义门（修复旧缺陷B）", () => {
  it("断言4：晋级规则引用虽真实存在，但无奖项词 → 拒绝，不得标 ok", () => {
    // 该句在原文中逐字存在（旧版会放行——本次真实测试的假阳性）
    expect(REAL_NOTICE_TEXT).toContain("每个组别第1名队伍代表学校参加华东分赛区");
    const r = verifyEvidence(
      raw({
        awards: {
          value: "每个组别第1名代表学校参加华东分赛区，第2名择优晋级",
          evidences: ["每个组别第1名队伍代表学校参加华东分赛区；第2名队伍将根据比赛成绩为主进"],
        },
      }),
      REAL_NOTICE_TEXT
    );
    const aw = r.find((f) => f.key === "awards")!;
    expect(aw.status).toBe("unverified");
    expect(aw.rejectReason).toContain("奖项");
    expect(aw.value).toBeNull();
    // 候选值保留供人工查看
    expect(aw.rejectedValue).toContain("第1名");
  });

  it("正对照：证据确实包含奖项表述时不受语义门影响 → ok", () => {
    const synthetic = "本届大赛设一等奖10名、二等奖20名，奖金分别为5000元和3000元。";
    const r = verifyEvidence(
      raw({ awards: { value: "一等奖10名、二等奖20名，奖金5000/3000元", evidences: ["本届大赛设一等奖10名、二等奖20名"] } }),
      synthetic
    );
    expect(r.find((f) => f.key === "awards")!.status).toBe("ok");
  });

  it("语义门纯函数：无奖项词文本被识别为不可接受", () => {
    expect(awardsEvidenceAcceptable("晋级华东分赛区，择优选拔")).toBe(false);
    expect(awardsEvidenceAcceptable("代表学校参加分区赛")).toBe(false);
    expect(awardsEvidenceAcceptable("设有一等奖与优秀指导教师奖")).toBe(true);
    expect(awardsEvidenceAcceptable("奖金总额十万元")).toBe(true);
  });
});
