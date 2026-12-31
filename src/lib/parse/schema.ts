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

/**
 * 模型返回的单字段形态（未校验）。
 * v2：evidences 为独立证据片段数组（每段必须逐字连续出现在原文）；
 * 兼容旧版单条 evidence 字符串——单条拼接伪连续引用会被逐段校验拒绝。
 */
export interface RawField {
  value?: unknown;
  evidence?: unknown;
  evidences?: unknown;
}

export type FieldStatus = "ok" | "missing" | "unverified";

export interface VerifiedField {
  key: FieldKey;
  status: FieldStatus;
  /** status=ok 时为经证据确认的值；否则为 null */
  value: string | null;
  /** 兼容字段：首条通过校验的证据（新代码优先使用 evidences 列表） */
  evidence: string | null;
  /** status=ok 时全部通过校验的独立证据片段；每段单独在原文中匹配 */
  evidences?: string[];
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
 * 奖项字段的语义门（真实通知误判复盘产物）：
 * 原文没有奖项时，模型可能把"晋级/代表学校/分赛区"等表述当作奖项，
 * 且引用真实存在能通过全文匹配——因此奖项字段额外要求证据文本含奖项词。
 * 不含奖项词 → 直接拒绝（unverified），绝不放行。
 */
const AWARD_TOKEN = /[奖勛勎]|一等奖|二等奖|三等奖|特等奖|冠(?:军|亚|季)|金银铜牌|表彰|奖金|奖牌|奖杯/;

export function awardsEvidenceAcceptable(joinedEvidence: string): boolean {
  return AWARD_TOKEN.test(joinedEvidence);
}

/**
 * 逐字段证据校验（v2：多段独立证据）。
 * sourceText = 服务端本地提取（或 OCR）得到的原始文本。
 * 规则：
 *   - value 缺失 → missing（原文未提取到相关信息）
 *   - 证据片段来源：优先 evidences 数组，兼容单条 evidence；全部片段分别清洗
 *   - 无任何证据片段 → unverified（需人工查看）
 *   - 任一片段归一化后不在 sourceText 中 → 整个字段 unverified（拼接伪连续引用必然在此被拒）
 *   - 奖项字段：通过位置校验后还需通过语义门
 *   - 全部片段通过 → ok，evidences 保留每段原文
 */
export function verifyEvidence(
  raw: Record<string, RawField | null | undefined>,
  sourceText: string
): VerifiedField[] {
  const sourceNorm = normalizeForMatch(sourceText);
  return FIELD_KEYS.map((key) => {
    const f = raw?.[key];
    const value = cleanString(f?.value);

    if (value === null) {
      return { key, status: "missing" as FieldStatus, value: null, evidence: null };
    }

    // 收集证据片段：数组优先，兼容旧单条
    const fragments: string[] = [];
    if (Array.isArray(f?.evidences)) {
      for (const e of f!.evidences as unknown[]) {
        const c = cleanString(e);
        if (c) fragments.push(c);
      }
    }
    if (fragments.length === 0) {
      const single = cleanString(f?.evidence);
      if (single) fragments.push(single);
    }

    const reject = (reason: string): VerifiedField => ({
      key,
      status: "unverified" as FieldStatus,
      value: null,
      evidence: null,
      rejectedValue: value,
      rejectReason: reason,
    });

    if (fragments.length === 0) {
      return reject("模型未提供原文引用，需人工查看");
    }
    // 每段单独匹配：任一段不存在（含"两段拼一段"的伪连续引用）→ 整字段拒绝
    const badIdx = fragments.findIndex((e) => !sourceNorm.includes(normalizeForMatch(e)));
    if (badIdx >= 0) {
      return reject(
        fragments.length > 1
          ? `第${badIdx + 1}段引用在提取文本中不存在（疑似跨段拼接或改写），需人工查看`
          : "引用在提取文本中不存在，需人工查看"
      );
    }
    // 奖项语义门
    if (key === "awards" && !awardsEvidenceAcceptable(fragments.join(""))) {
      return reject("证据中无任何奖项相关原文表述（晋级/代表参赛等不算奖项），需人工查看");
    }

    return { key, status: "ok" as FieldStatus, value, evidence: fragments[0], evidences: fragments };
  });
}

/** 供 /api/parse 使用的系统提示词：强约束 JSON + 多段逐字引用 + 禁止编造（v2） */
export const EXTRACT_SYSTEM_PROMPT = [
  "你是赛事通知信息抽取器。只允许从用户提供的通知原文中抽取明确出现的信息，禁止推测、补全或使用外部知识。",
  "输出一个 JSON 对象，包含且仅包含以下 7 个键：",
  "name(赛事名称), organizer(主办方), level(赛事级别), registration(报名时间，含起止/截止), eligibility(参赛资格，对象范围与条件), materials(提交材料要求), awards(奖项设置)。",
  '每个键的值为对象：{"value": "<抽取内容>", "evidences": ["<原文引用1>", "<原文引用2>", ...]}，evidences 是数组。',
  "规则：",
  "1. 每条 evidence 必须是通知原文中【连续出现】的逐字片段（≤120字），不得改写、翻译，严禁把原文中不连续的两段拼成一条——不同小节、不相邻的文字必须分成多条 evidence；",
  "2. 一个字段的多个事实分别绑定各自的 evidence：报名时间若有预报名、正式报名、截止等多个节点，每个节点的时间表述单独作为一条 evidence，value 中按顺序列出各节点；提交材料有多个事项时同理；",
  "3. awards(奖项设置) 仅指原文明确出现的奖项/奖金/奖品/表彰设置（如一等奖、特等奖、优秀指导教师奖、奖金数额）。原文没有奖项表述时 value 和 evidences 输出 null；「代表学校参赛、分赛区晋级、择优晋级、选拔名额」等晋级或选拔规则【不是奖项】，绝不能填入 awards；",
  "4. 原文完全没有提到的字段，value 和 evidences 都输出 null；",
  "5. 报名时间只抽取原文出现的时间表述，原文只有截止日期就只写截止日期，不得推算；",
  "6. value 用一句话概括原文内容，不得加入原文没有的条件；",
  "7. 只输出 JSON，不要输出任何解释。",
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
