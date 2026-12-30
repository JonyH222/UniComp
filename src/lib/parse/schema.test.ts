import { describe, expect, it } from "vitest";
import { normalizeForMatch, verifyEvidence, buildUserPrompt, EXTRACT_SYSTEM_PROMPT, type RawField } from "./schema";
import { validateUpload, truncateText, MAX_FILE_BYTES, MAX_TEXT_CHARS } from "./limits";

const SOURCE = [
  "关于举办第九届全国大学生智能汽车竞赛的通知",
  "各高校：本赛事由教育部高等学校自动化类专业教学指导委员会主办，属于国家级A类赛事。",
  "报名时间：2026年3月1日至2026年4月30日，逾期不予受理。",
  "参赛对象：全日制在校本科生及研究生，以团队形式报名，每队不超过3人。",
  "提交材料：报名表、作品设计说明书、演示视频。",
].join("\n");

function fields(over: Record<string, RawField | null> = {}): Record<string, RawField | null> {
  return {
    name: null, organizer: null, level: null, registration: null,
    eligibility: null, materials: null, awards: null, ...over,
  };
}

describe("verifyEvidence 证据校验", () => {
  it("引用真实存在 → ok，值与引用保留", () => {
    const r = verifyEvidence(
      fields({ name: { value: "第九届全国大学生智能汽车竞赛", evidence: "第九届全国大学生智能汽车竞赛" } }),
      SOURCE
    );
    const name = r.find((f) => f.key === "name")!;
    expect(name.status).toBe("ok");
    expect(name.value).toBe("第九届全国大学生智能汽车竞赛");
    expect(name.evidence).toContain("智能汽车竞赛");
  });

  it("引用跨空白差异（换行/空格）仍能匹配", () => {
    const r = verifyEvidence(
      fields({
        organizer: { value: "教育部自动化教指委", evidence: "由教育部高等学校自动化类专业 教学指导委员会主办" },
      }),
      SOURCE
    );
    expect(r.find((f) => f.key === "organizer")!.status).toBe("ok");
  });

  it("引用在原文中不存在（模型编造）→ unverified，值丢弃、保留审计字段", () => {
    const r = verifyEvidence(
      fields({ registration: { value: "2026年3月1日至4月30日", evidence: "报名截止日期为2026年5月1日" } }),
      SOURCE
    );
    const reg = r.find((f) => f.key === "registration")!;
    expect(reg.status).toBe("unverified");
    expect(reg.value).toBeNull(); // 正式结果按未提及处理
    expect(reg.rejectedValue).toBe("2026年3月1日至4月30日"); // 审计可查
    expect(reg.rejectReason).toContain("不存在");
  });

  it("有值无引用 → unverified（无依据即不可信）", () => {
    const r = verifyEvidence(fields({ awards: { value: "一等奖若干" } }), SOURCE);
    expect(r.find((f) => f.key === "awards")!.status).toBe("unverified");
  });

  it("原文未提及 → missing", () => {
    const r = verifyEvidence(fields({ awards: null }), SOURCE);
    const awards = r.find((f) => f.key === "awards")!;
    expect(awards.status).toBe("missing");
    expect(awards.value).toBeNull();
  });

  it("字面量 null/未提及 字符串也归为 missing，不算有值", () => {
    const r = verifyEvidence(fields({ level: { value: "null", evidence: "国家级A类赛事" } }), SOURCE);
    expect(r.find((f) => f.key === "level")!.status).toBe("missing");
  });

  it("7 个字段全部返回，顺序与定义一致", () => {
    const r = verifyEvidence(fields(), SOURCE);
    expect(r.map((f) => f.key)).toEqual([
      "name", "organizer", "level", "registration", "eligibility", "materials", "awards",
    ]);
  });

  it("超长值截断到 600 字以内", () => {
    const long = "a".repeat(800);
    const r = verifyEvidence(fields({ eligibility: { value: long, evidence: "全日制在校本科生及研究生" } }), SOURCE);
    const el = r.find((f) => f.key === "eligibility")!;
    expect(el.status).toBe("ok");
    expect(el.value!.length).toBeLessThanOrEqual(600);
  });
});

describe("提示词构建", () => {
  it("系统提示包含禁止推测与逐字引用要求", () => {
    expect(EXTRACT_SYSTEM_PROMPT).toContain("禁止推测");
    expect(EXTRACT_SYSTEM_PROMPT).toContain("逐字片段");
  });
  it("截断标记会注入用户提示", () => {
    expect(buildUserPrompt("abc", { truncated: true })).toContain("截断");
    expect(buildUserPrompt("abc", { truncated: false })).not.toContain("截断");
  });
});

describe("normalizeForMatch", () => {
  it("去除所有空白", () => {
    expect(normalizeForMatch("  报名\时间 \n")).toBe("报名时间");
  });
});

describe("validateUpload 限制", () => {
  it("接受白名单类型", () => {
    expect(validateUpload("通知.pdf", "application/pdf", 1024).ok).toBe(true);
    expect(validateUpload("n.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", 1024).ok).toBe(true);
    expect(validateUpload("scan.png", "image/png", 1024).ok).toBe(true);
  });
  it("拒绝超大文件", () => {
    const r = validateUpload("big.pdf", "application/pdf", MAX_FILE_BYTES + 1);
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("MB");
  });
  it("拒绝旧版 .doc 与未知类型", () => {
    expect(validateUpload("old.doc", "application/msword", 1024).ok).toBe(false);
    expect(validateUpload("x.exe", "application/octet-stream", 1024).ok).toBe(false);
  });
  it("拒绝空文件", () => {
    expect(validateUpload("empty.pdf", "application/pdf", 0).ok).toBe(false);
  });
});

describe("truncateText", () => {
  it("超限截断并标记", () => {
    const r = truncateText("x".repeat(MAX_TEXT_CHARS + 10));
    expect(r.truncated).toBe(true);
    expect(r.text.length).toBe(MAX_TEXT_CHARS);
  });
  it("未超限原样返回", () => {
    const r = truncateText("short");
    expect(r).toEqual({ text: "short", truncated: false });
  });
});
