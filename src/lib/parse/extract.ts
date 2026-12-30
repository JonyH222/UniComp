// Phase B：上传文件的服务端文本提取（仅服务端运行）
// 优先本地提取（零成本、零泄露）；仅当 PDF 无文本层（疑似扫描件）时渲染页面图片交给视觉模型。
import "server-only";
import { getDocumentProxy, extractText, renderPageAsImage } from "unpdf";
import * as mammoth from "mammoth";
import {
  MAX_PDF_PAGES,
  MAX_VISION_PAGES,
  MIN_PDF_TEXT_CHARS,
  truncateText,
} from "./limits";

export interface TextExtractResult {
  ok: boolean;
  /** 本地提取到的文本（未截断） */
  text?: string;
  truncated?: boolean;
  error?: string;
}

export interface PdfExtractOutcome {
  ok: boolean;
  /** 文本层提取结果（扫描件时基本为空） */
  text?: string;
  truncated?: boolean;
  pageCount: number;
  /** 文本层字数低于阈值 → 判定疑似扫描件，需要 OCR */
  scanned: boolean;
  /** 需要 OCR 时渲染好的页面 data URL（前 MAX_VISION_PAGES 页） */
  pageDataUrls?: string[];
  error?: string;
}

/** PDF：unpdf 文本层提取；页数封顶；无文本层时渲染前几页供视觉 OCR */
export async function extractPdf(bytes: Uint8Array): Promise<PdfExtractOutcome> {
  let doc: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    doc = await getDocumentProxy(bytes);
  } catch {
    return { ok: false, pageCount: 0, scanned: false, error: "PDF 无法解析（文件可能损坏或加密）" };
  }
  const pageCount = doc.numPages;
  const wanted = Array.from({ length: Math.min(pageCount, MAX_PDF_PAGES) }, (_, i) => i + 1);
  let text = "";
  try {
    const r = await extractText(doc, { pages: wanted });
    text = r.text.join("\n").trim();
  } catch {
    return { ok: false, pageCount, scanned: false, error: "PDF 文本提取失败" };
  }
  const scanned = text.length < MIN_PDF_TEXT_CHARS;
  if (!scanned) {
    const t = truncateText(text);
    return { ok: true, text: t.text, truncated: t.truncated, pageCount, scanned: false };
  }
  // 扫描件：渲染前 N 页为 PNG（交给视觉模型转写）
  const pageDataUrls: string[] = [];
  for (const p of wanted.slice(0, MAX_VISION_PAGES)) {
    try {
      const dataUrl = (await renderPageAsImage(doc, p, {
        toDataURL: true,
        scale: 2,
        // Node 环境无 DOM canvas，必须显式提供服务端 canvas 适配器
        canvasImport: () => import("@napi-rs/canvas"),
      })) as string;
      pageDataUrls.push(dataUrl);
    } catch {
      if (pageDataUrls.length === 0) {
        return { ok: false, pageCount, scanned: true, error: "扫描版 PDF 页面渲染失败，无法 OCR" };
      }
      break;
    }
  }
  return { ok: true, text: "", pageCount, scanned: true, pageDataUrls };
}

/** Word (.docx)：mammoth 提取纯文本 */
export async function extractDocx(bytes: Uint8Array): Promise<TextExtractResult> {
  try {
    const r = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    const text = (r.value ?? "").trim();
    if (!text) return { ok: false, error: "Word 文档中没有可提取的文本" };
    const t = truncateText(text);
    return { ok: true, text: t.text, truncated: t.truncated };
  } catch {
    return { ok: false, error: "Word 文档解析失败（请确认为 .docx 格式）" };
  }
}

/** 图片文件 → data URL（交给视觉模型转写；原始字节不出服务端） */
export function imageToDataUrl(bytes: Uint8Array, mime: string): string {
  const b64 = Buffer.from(bytes).toString("base64");
  const clean = mime.startsWith("image/") ? mime : "image/png";
  return `data:${clean};base64,${b64}`;
}
