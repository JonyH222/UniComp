// Phase C：解析草稿读取层（unicomp.parse.draft.v1，localStorage）
// 澄清：草稿仍是浏览器本地存储，不是数据库；本模块只读不写，容错降级。

export interface DraftField {
  key: string;
  value: string | null;
  evidences?: string[];
}

export interface ParseDraft {
  savedAt?: string;
  meta?: { fileName?: string; source?: string; scanned?: boolean };
  fields?: DraftField[];
}

const KEY = "unicomp.parse.draft.v1";

/** 读取解析草稿；无草稿/损坏/存储不可用一律返回 null + 说明，不抛异常 */
export function loadParseDraft(): { draft: ParseDraft | null; error: string | null } {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return { draft: null, error: null };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || !Array.isArray((parsed as ParseDraft).fields)) {
      return { draft: null, error: "解析草稿格式不正确，本次已忽略" };
    }
    return { draft: parsed as ParseDraft, error: null };
  } catch {
    return { draft: null, error: "本地存储不可用或草稿数据损坏，本次已忽略" };
  }
}

export function draftEligibility(draft: ParseDraft | null): DraftField | null {
  return draft?.fields?.find((f) => f.key === "eligibility" && f.value) ?? null;
}
