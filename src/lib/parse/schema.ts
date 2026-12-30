// Phase B：赛事通知结构化抽取的字段定义与证据校验（纯函数，无网络、无副作用）
//
// 铁律（对应开发要求 5/6/7）：
//   1. 每个字段必须携带来自原文的连续引用（evidence）；
//   2. evidence 在提取文本中找不到 → 该字段判"未提及"，模型给的 value 一并丢弃；
//   3. 没有依据的字段一律 missing，绝不允许模型推测补全。

export type FieldKey =
  | "name"
  | "organizer"
  | "level"
  | "registration"
  | "eligibility"
  | "materials"
  | "awards";

export const FIELD_LABELS: Record<FieldKey, string> = {
  name: "赛事名称",
  organizer: "主办方",
  level: "赛事级别",
  registration: "报名时间",
  eligibility: "参赛资格",
  materials: "提交材料",
  awards: "奖项设置",
};

export const FIELD_KEYS = Object.keys(FIELD_LABELS) as FieldKey[];

/** 模型返回的单字段形态（未校验） */
export interface RawField {
  value?: unknown;
  evidence?: unknown;
}

export type FieldStatus = "ok" | "missing" | "unverified";

export interface VerifiedField {
  key: FieldKey;
  status: FieldStatus;
  /** status=ok 时为经证据确认的值；否则为 null */
  value: string | null;
  /** status=ok 时为原文中真实存在的引用片段 */
  evidence: string | null;
  /** 模型声称但被证据校验拒绝时，保留原声称值供审计（不进入正式结果） */
  rejectedValue?: string;
  rejectReason?: string;
}

/** 校验前字符串清洗：trim + 长度封顶（超长截断并标记） */
const MAX_FIELD_CHARS = 600;

function cleanString(x: unknown): string | null {
  if (typeof x !== "string") return null;
  const t = x.trim();
  if (!t || t === "null" || t === "未提及") return null;
  return t.length > MAX_FIELD_CHARS ? t.slice(0, MAX_FIELD_CHARS) : t;
}

/** 证据匹配用的归一化：去除全部空白字符（PDF/Word 提取常带换行空格差异） */
export function normalizeForMatch(s: string): string {
  return s.replace(/\s+/g, "");
}

/**
 * 逐字段证据校验。
 * sourceText = 服务端本地提取（或 OCR）得到的原始文本。
 * 规则：
 *   - value 缺失 → missing（未提及）
 *   - value 存在但 evidence 缺失/为空 → unverified（按未提及处理）
 *   - evidence 归一化后不在 sourceText 中 → unverified（按未提及处理）
 *   - 其余 → ok
 */
export function verifyEvidence(
  raw: Record<string, RawField | null | undefined>,
  sourceText: string
): VerifiedField[] {
  const sourceNorm = normalizeForMatch(sourceText);
  return FIELD_KEYS.map((key) => {
    const f = raw?.[key];
    const value = cleanString(f?.value);
    const evidence = cleanString(f?.evidence);

    if (value === null) {
      return { key, status: "missing" as FieldStatus, value: null, evidence: null };
    }
    if (evidence === null) {
      return {
        key,
        status: "unverified" as FieldStatus,
        value: null,
        evidence: null,
        rejectedValue: value,
        rejectReason: "模型未提供原文引用，按未提及处理",
      };
    }
    if (!sourceNorm.includes(normalizeForMatch(evidence))) {
      return {
        key,
        status: "unverified" as FieldStatus,
        value: null,
        evidence: null,
        rejectedValue: value,
        rejectReason: "引用在提取文本中不存在，按未提及处理",
      };
    }
    return { key, status: "ok" as FieldStatus, value, evidence };
  });
}

/** 供 /api/parse 使用的系统提示词：强约束 JSON + 逐字引用 + 禁止编造 */
export const EXTRACT_SYSTEM_PROMPT = [
  "你是赛事通知信息抽取器。只允许从用户提供的通知原文中抽取明确出现的信息，禁止推测、补全或使用外部知识。",
  "输出一个 JSON 对象，包含且仅包含以下 7 个键：",
  "name(赛事名称), organizer(主办方), level(赛事级别), registration(报名时间，含起止/截止), eligibility(参赛资格，对象范围与条件), materials(提交材料要求), awards(奖项设置)。",
  "每个键的值为对象：{\"value\": \"<抽取内容>\", \"evidence\": \"<原文引用>\"}。",
  "规则：",
  "1. evidence 必须是通知原文中连续出现的逐字片段（≤120字），不得改写、拼接或翻译；",
  "2. 原文完全没有提到的字段，value 和 evidence 都输出 null；",
  "3. 报名时间只抽取原文出现的时间表述，原文只有截止日期就只写截止日期，不得推算；",
  "4. value 用一句话概括原文内容，不得加入原文没有的条件；",
  "5. 只输出 JSON，不要输出任何解释。",
].join("\n");

export function buildUserPrompt(text: string, meta: { truncated: boolean }): string {
  return [
    "请从以下赛事通知原文中抽取信息。",
    meta.truncated
      ? "注意：原文因长度限制被截断，被截断部分视为不存在，缺失字段按未提及处理。"
      : "",
    "<<<原文开始",
    text,
    "原文结束>>>",
  ]
    .filter(Boolean)
    .join("\n");
}

/** OCR 转写提示词（视觉模型）：只做逐字转录，不做任何抽取或补全 */
export const OCR_SYSTEM_PROMPT =
  "你是文档 OCR 转写器。逐字转录图片中所有可见文字，按原文顺序输出，保留标题与条款编号。" +
  "不要总结、不要补全模糊字迹（无法确认的字用□表示）、不要输出任何图中没有的内容。" +
  '只输出 JSON：{"text": "<转录全文>"}';
