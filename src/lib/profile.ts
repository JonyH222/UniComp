// 用户档案：数据访问层（V0.2 Stage 3 = localStorage 模式）
// 设计约定：UI 只通过本模块读写档案，不散落存储逻辑；
// Stage 4 将在此层之下接入 Supabase（anonymous sign-in + profiles 表 + RLS），
// UI 层接口保持不变。

import type { Grade } from "./recommend";

export interface UserProfileInput {
  school: string;
  college: string;
  major: string;
  grade: Grade;
  interests: string[];
}

const STORAGE_KEY = "unicomp.profile.v1";

export type StorageMode = "local" | "supabase";

export interface ProfileStore {
  mode: StorageMode;
  profile: UserProfileInput | null;
  error: string | null; // 读取异常说明（存储被禁/数据损坏）
}

// ─────────────────────────────────────────────
// localStorage 实现
// ─────────────────────────────────────────────

function isProfileShape(v: unknown): v is UserProfileInput {
  if (typeof v !== "object" || v === null) return false;
  const x = v as Record<string, unknown>;
  return (
    typeof x.school === "string" &&
    typeof x.college === "string" &&
    typeof x.major === "string" &&
    typeof x.grade === "string" &&
    Array.isArray(x.interests) &&
    x.interests.every((i) => typeof i === "string")
  );
}

/** 读取档案：localStorage 不可用/损坏时返回 error 并降级为 null，不抛异常 */
export function loadProfile(): { profile: UserProfileInput | null; error: string | null } {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { profile: null, error: null };
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // 数据损坏：不使用、不删除（保留现场供排查），视作无档案
      return {
        profile: null,
        error: "本地档案数据已损坏，本次已忽略（未自动清除，可重新保存覆盖）",
      };
    }
    if (!isProfileShape(parsed)) {
      return {
        profile: null,
        error: "本地档案格式不正确，本次已忽略（可重新保存覆盖）",
      };
    }
    return { profile: parsed, error: null };
  } catch {
    // 隐私模式 / 存储被禁用 / 配额超限
    return {
      profile: null,
      error: "当前浏览器不允许本地存储（隐私模式或已禁用），档案无法保存",
    };
  }
}

/** 保存档案：失败时返回错误说明 */
export function saveProfile(
  profile: UserProfileInput
): { ok: boolean; error: string | null } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: "保存失败：浏览器本地存储不可用（隐私模式或存储空间已满）",
    };
  }
}

/** 清除档案 */
export function clearProfile(): { ok: boolean; error: string | null } {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return { ok: true, error: null };
  } catch {
    return { ok: false, error: "清除失败：本地存储不可用" };
  }
}
