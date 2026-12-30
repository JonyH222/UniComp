// POST /api/parse —— Phase B：赛事通知上传解析（仅服务端）
// 链路：校验 → 本地提取（PDF文本层/Word）→ 扫描件/图片走视觉OCR → qwen-max 结构化 → 逐字段证据校验。
// 安全：密钥只在服务端；响应不含密钥/请求头；OCR 与抽取失败明示，不返回编造内容。
import { NextResponse } from "next/server";
import { chatJson, isConfigured, type ChatMessage, type LlmUsage } from "@/lib/llm/dashscope";
import { detectKind, validateUpload, MAX_VISION_IMAGES } from "@/lib/parse/limits";
import { extractPdf, extractDocx, imageToDataUrl } from "@/lib/parse/extract";
import {
  EXTRACT_SYSTEM_PROMPT,
  OCR_SYSTEM_PROMPT,
  buildUserPrompt,
  verifyEvidence,
  type RawField,
} from "@/lib/parse/schema";

// 实测该 key 可用的视觉模型：qwen3-vl-plus（200，转写准）；
// qwen-vl-max 已不存在、qwen-vl-max-latest 无权限、qwen-vl-ocr 可用但转写有错字，故不选
const VISION_MODEL = "qwen3-vl-plus";
const TEXT_MODEL = "qwen-max";

type OcrImage = { label: string; dataUrl: string };

/** 视觉模型逐页转写；任何一页失败都不产出部分编造内容，全失败即报错 */
async function transcribeImages(images: OcrImage[]): Promise<{ text: string; usages: LlmUsage[] } | { error: string; usages: LlmUsage[] }> {
  const usages: LlmUsage[] = [];
  const chunks: string[] = [];
  for (const img of images.slice(0, MAX_VISION_IMAGES)) {
    const messages: ChatMessage[] = [
      { role: "system", content: OCR_SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: `转录这张${img.label}的全部文字。` },
          { type: "image_url", image_url: { url: img.dataUrl } },
        ],
      },
    ];
    const r = await chatJson<{ text?: string }>(messages, { model: VISION_MODEL, maxTokens: 2000, temperature: 0 });
    usages.push({ ...r.usage, errorMessage: r.ok ? undefined : r.usage.errorMessage });
    if (!r.ok) {
      return { error: `视觉转写失败（${img.label}）：${r.usage.errorMessage ?? "未知错误"}`, usages };
    }
    const t = (r.data?.text ?? "").trim();
    if (!t) return { error: `视觉转写返回空内容（${img.label}）`, usages };
    chunks.push(`【${img.label}】\n${t}`);
  }
  return { text: chunks.join("\n\n"), usages };
}

export async function POST(request: Request) {
  if (!isConfigured()) {
    return NextResponse.json(
      { ok: false, stage: "validate", error: "AI 通道未配置（服务端缺少 DASHSCOPE_API_KEY）" },
      { status: 503 }
    );
  }

  let file: File | null = null;
  try {
    const form = await request.formData();
    const f = form.get("file");
    if (f instanceof File) file = f;
  } catch {
    /* formData 解析失败按无文件处理 */
  }
  if (!file) {
    return NextResponse.json(
      { ok: false, stage: "validate", error: "未收到文件（请使用 file 字段上传）" },
      { status: 400 }
    );
  }

  const check = validateUpload(file.name, file.type, file.size);
  if (!check.ok) {
    return NextResponse.json(
      { ok: false, stage: "validate", error: check.reason },
      { status: 400 }
    );
  }
  const kind = detectKind(file.name, file.type);
  const bytes = new Uint8Array(await file.arrayBuffer());

  // —— 第一阶段：得到可校验证据的“提取文本” ——
  let sourceText = "";
  let truncated = false;
  let pageCount: number | undefined;
  let scanned = false;
  const usages: Record<string, unknown> = {};

  if (kind === "pdf") {
    const pdf = await extractPdf(bytes);
    if (!pdf.ok) {
      return NextResponse.json({ ok: false, stage: "extract", error: pdf.error }, { status: 422 });
    }
    pageCount = pdf.pageCount;
    scanned = pdf.scanned;
    truncated = pdf.truncated ?? false;
    if (pdf.scanned) {
      const tr = await transcribeImages(
        (pdf.pageDataUrls ?? []).map((u, i) => ({ label: `第${i + 1}页（扫描件）`, dataUrl: u }))
      );
      usages.ocr = tr.usages;
      if ("error" in tr) {
        return NextResponse.json({ ok: false, stage: "ocr", error: tr.error, usage: usages }, { status: 502 });
      }
      sourceText = tr.text;
    } else {
      sourceText = pdf.text ?? "";
    }
  } else if (kind === "docx") {
    const doc = await extractDocx(bytes);
    if (!doc.ok) {
      return NextResponse.json({ ok: false, stage: "extract", error: doc.error }, { status: 422 });
    }
    sourceText = doc.text ?? "";
    truncated = doc.truncated ?? false;
  } else {
    // 图片：整图 OCR（转写文本同时作为证据基准）
    const dataUrl = imageToDataUrl(bytes, file.type || "image/png");
    const tr = await transcribeImages([{ label: "上传图片", dataUrl }]);
    usages.ocr = tr.usages;
    if ("error" in tr) {
      return NextResponse.json({ ok: false, stage: "ocr", error: tr.error, usage: usages }, { status: 502 });
    }
    sourceText = tr.text;
  }

  if (!sourceText.trim()) {
    return NextResponse.json(
      { ok: false, stage: "extract", error: "未能从文件中提取到任何文字（可能为空白页或图像质量过低）" },
      { status: 422 }
    );
  }

  // —— 第二阶段：结构化抽取 + 证据校验 ——
  const r = await chatJson<Record<string, RawField>>(
    [
      { role: "system", content: EXTRACT_SYSTEM_PROMPT },
      { role: "user", content: buildUserPrompt(sourceText, { truncated }) },
    ],
    { model: TEXT_MODEL, maxTokens: 2000, temperature: 0 }
  );
  usages.structure = [r.usage];
  if (!r.ok) {
    return NextResponse.json(
      { ok: false, stage: "structure", error: `AI 结构化失败：${r.usage.errorMessage ?? "未知错误"}`, usage: usages },
      { status: 502 }
    );
  }

  const fields = verifyEvidence(r.data ?? {}, sourceText);

  return NextResponse.json({
    ok: true,
    meta: {
      fileName: file.name,
      kind,
      pageCount: pageCount ?? null,
      scanned,
      truncated,
      sourceChars: sourceText.length,
      source: kind === "pdf" ? (scanned ? "ocr" : "text-layer") : kind === "docx" ? "docx" : "ocr",
    },
    fields,
    sourceText,
    usage: usages,
  });
}
