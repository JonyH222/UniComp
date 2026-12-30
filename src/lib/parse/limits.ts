// Phase B：解析限制与输入校验（纯函数，可单测）

export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB
export const MAX_PDF_PAGES = 20;
export const MAX_TEXT_CHARS = 24_000; // 送入模型的提取文本上限
export const MIN_PDF_TEXT_CHARS = 40; // 低于此值判定为疑似扫描件
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_VISION_PAGES = 3; // 扫描件 PDF 最多 OCR 前 3 页
export const MAX_VISION_IMAGES = 4; // 单次请求最多送入视觉模型的图片数

export type FileKind = "pdf" | "docx" | "image" | "doc-legacy" | "unknown";

const IMAGE_EXT = ["png", "jpg", "jpeg", "webp"];

export function detectKind(fileName: string, mime: string): FileKind {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  if (mime === "application/pdf" || ext === "pdf") return "pdf";
  if (mime.includes("officedocument.wordprocessingml") || ext === "docx") return "docx";
  if (ext === "doc" || mime === "application/msword") return "doc-legacy";
  if (IMAGE_EXT.includes(ext) || mime.startsWith("image/")) return "image";
  return "unknown";
}

export interface FileCheck {
  ok: boolean;
  reason?: string;
}

/** 校验上传文件：类型白名单 + 大小上限。拒绝一切不在名单内的文件。 */
export function validateUpload(fileName: string, mime: string, size: number): FileCheck {
  if (!fileName) return { ok: false, reason: "缺少文件名" };
  if (size <= 0) return { ok: false, reason: "文件为空" };
  if (size > MAX_FILE_BYTES) {
    return { ok: false, reason: `文件超过 ${MAX_FILE_BYTES / 1024 / 1024}MB 上限（当前 ${(size / 1024 / 1024).toFixed(1)}MB）` };
  }
  const kind = detectKind(fileName, mime);
  if (kind === "unknown") return { ok: false, reason: "仅支持 PDF、Word(.docx)、图片(png/jpg/webp)" };
  if (kind === "doc-legacy") return { ok: false, reason: "不支持旧版 .doc，请转存为 .docx 后上传" };
  return { ok: true };
}

/** 提取文本的统一截断：返回截断后文本与是否发生截断。 */
export function truncateText(text: string, limit = MAX_TEXT_CHARS): { text: string; truncated: boolean } {
  if (text.length <= limit) return { text, truncated: false };
  return { text: text.slice(0, limit), truncated: true };
}
