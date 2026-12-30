"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { VerifiedField, FieldStatus } from "@/lib/parse/schema";
import { DEMO_CASES, DEMO_CAPTURED_AT, type DemoCase } from "@/lib/parse/demo-cases";

const FIELD_LABELS: Record<string, string> = {
  name: "赛事名称",
  organizer: "主办方",
  level: "赛事级别",
  registration: "报名时间",
  eligibility: "参赛资格",
  materials: "提交材料",
  awards: "奖项设置",
};

interface ParseResponse {
  ok: boolean;
  meta?: {
    fileName: string;
    kind: string;
    pageCount: number | null;
    scanned: boolean;
    truncated: boolean;
    sourceChars: number;
    source: string;
  };
  fields?: VerifiedField[];
  sourceText?: string;
  usage?: Record<string, unknown>;
  error?: string;
  stage?: string;
}

type Phase = "idle" | "parsing" | "done" | "error";

const STATUS_BADGE: Record<FieldStatus, { label: string; cls: string }> = {
  ok: { label: "已提取", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  missing: { label: "未提及", cls: "bg-ink-50 text-ink-500 border-ink-200" },
  unverified: { label: "未提及（引用未通过校验）", cls: "bg-amber-50 text-amber-700 border-amber-200" },
};

/** 字段结果卡片（真实解析与演示实录共用） */
function FieldCards({ fields }: { fields: VerifiedField[] }) {
  return (
    <div className="space-y-3">
      {fields.map((f) => {
        const badge = STATUS_BADGE[f.status];
        return (
          <div key={f.key} className="rounded-xl border border-ink-100 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-ink-900">{FIELD_LABELS[f.key] ?? f.key}</span>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>{badge.label}</span>
            </div>
            {f.status === "ok" ? (
              <>
                <p className="mt-2 text-sm leading-6 text-ink-800">{f.value}</p>
                <blockquote className="mt-2 rounded-lg bg-ink-50 border-l-2 border-ink-300 px-3 py-2 text-xs leading-5 text-ink-500">
                  原文：“{f.evidence}”
                </blockquote>
              </>
            ) : (
              <p className="mt-2 text-sm text-ink-400">
                {f.status === "missing"
                  ? "通知原文中未提及该信息"
                  : `模型给出的内容未通过证据校验（${f.rejectReason ?? "引用不存在"}），按未提及处理`}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function usageSummary(usage: Record<string, unknown> | undefined): string {
  const parts: string[] = [];
  const seen = new Set<string>();
  const lists = [usage?.ocr, usage?.structure].filter(Array.isArray) as Array<Record<string, unknown>[]>;
  for (const list of lists) {
    for (const u of list) {
      if (typeof u.model === "string" && !seen.has(u.model)) {
        seen.add(u.model);
        const io = [u.inputTokens, u.outputTokens].every((t) => typeof t === "number")
          ? ` in ${u.inputTokens}/out ${u.outputTokens} tokens`
          : "";
        const ms = typeof u.latencyMs === "number" ? ` · ${u.latencyMs}ms` : "";
        parts.push(`${u.model}${io}${ms}`);
      }
    }
  }
  return parts.join("； ");
}

export default function ParsePage() {
  const [mode, setMode] = useState<"checking" | "live" | "demo">("checking");
  const [demoCase, setDemoCase] = useState<DemoCase | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ParseResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  // 探测后端：有服务端且密钥已配置 → 真实上传解析；否则 → 演示实录模式（不报错、不假装可用）
  useEffect(() => {
    let cancelled = false;
    fetch("/api/health/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { ai?: { configured?: boolean } } | null) => {
        if (!cancelled) setMode(d?.ai?.configured ? "live" : "demo");
      })
      .catch(() => {
        if (!cancelled) setMode("demo");
      });
    return () => { cancelled = true; };
  }, []);

  function pick(f: File | null | undefined) {
    if (!f) return;
    setFile(f);
    setResult(null);
    setErrorMsg(null);
    setConfirmed(false);
  }

  async function handleParse() {
    if (!file) return;
    setPhase("parsing");
    setResult(null);
    setErrorMsg(null);
    setConfirmed(false);
    setElapsed(0);
    const t0 = Date.now();
    timerRef.current = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/parse/", { method: "POST", body: form });
      const data = (await res.json()) as ParseResponse;
      if (data.ok) {
        setResult(data);
        setPhase("done");
      } else {
        setErrorMsg(data.error ?? `服务端返回异常（HTTP ${res.status}）`);
        setPhase("error");
      }
    } catch (e) {
      setErrorMsg(`网络请求失败：${e instanceof Error ? e.message : String(e)}`);
      setPhase("error");
    } finally {
      if (timerRef.current) clearInterval(timerRef.current);
    }
  }

  function handleConfirm() {
    if (!result?.fields) return;
    try {
      localStorage.setItem(
        "unicomp.parse.draft.v1",
        JSON.stringify({
          savedAt: new Date().toISOString(),
          meta: result.meta,
          fields: result.fields.map((f) => ({ key: f.key, value: f.value })),
        })
      );
      setConfirmed(true);
    } catch {
      setErrorMsg("本地存储不可用，未能保存草稿");
    }
  }

  function reset() {
    setPhase("idle");
    setFile(null);
    setResult(null);
    setErrorMsg(null);
    setConfirmed(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const okCount = result?.fields?.filter((f) => f.status === "ok").length ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950">AI 赛事通知解析</h1>
        <p className="mt-2 text-sm leading-6 text-ink-600">
          上传赛事通知（PDF / Word / 图片），系统在服务器本地提取文字，通义千问逐字段抽取关键信息。
          每个字段都必须附原文引用并通过证据校验——<strong className="font-semibold text-ink-900">找不到依据的信息一律显示为"未提及"，不会编造</strong>。
        </p>
      </div>

      {mode === "checking" && (
        <p className="rounded-xl bg-ink-50 px-4 py-6 text-center text-sm text-ink-500">正在检测 AI 通道…</p>
      )}

      {/* —— 演示实录模式（线上无后端密钥时的真实调用回放） —— */}
      {mode === "demo" && (
        <div>
          <div className="mb-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm leading-6 text-brand-900">
            <strong className="font-bold">演示实录模式。</strong>
            以下 5 组结果来自 {DEMO_CAPTURED_AT} 在本机对通义千问 API 的
            <strong className="font-semibold"> 真实调用录制</strong>（非模拟、非手写数据）。
            线上静态环境不携带模型密钥，故不开放自行上传；本机运行完整服务时可上传任意通知实测。
            示例通知文本本身为合成测试内容（虚构赛事），解析过程与证据均为真实模型输出。
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DEMO_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setDemoCase(c)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  demoCase?.id === c.id
                    ? "border-brand-400 bg-brand-50"
                    : "border-ink-200 bg-white hover:border-brand-300"
                }`}
              >
                <div className="text-sm font-semibold text-ink-900">{c.title}</div>
                <div className="mt-1 text-xs text-ink-500">{c.desc}</div>
                <div className="mt-2 text-xs text-ink-400">
                  {c.meta.sourceChars} 字符 · {c.meta.source}
                </div>
              </button>
            ))}
          </div>

          {demoCase && (
            <div className="mt-6">
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-bold text-ink-950">{demoCase.title} · 解析实录</h2>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                  演示实录 · 真实 API 调用
                </span>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                  {demoCase.fields.filter((f) => f.status === "ok").length}/{demoCase.fields.length} 字段有证据支持
                </span>
              </div>
              <FieldCards fields={demoCase.fields} />
              <details className="mt-4 rounded-xl border border-ink-100 bg-white">
                <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-ink-500">
                  查看提取原文（{demoCase.meta.sourceChars} 字符 · {demoCase.meta.source}）
                </summary>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t border-ink-100 px-4 py-3 text-xs leading-5 text-ink-600">
                  {demoCase.sourceText}
                </pre>
              </details>
              <p className="mt-3 text-xs text-ink-400">
                调用实录：{usageSummary(demoCase.usage) || "—"}
              </p>
              <button
                type="button"
                onClick={() => setDemoCase(null)}
                className="mt-4 rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-600 hover:bg-ink-50"
              >
                返回案例列表
              </button>
            </div>
          )}
        </div>
      )}

      {/* —— 上传区（仅本机服务模式） —— */}
      {mode === "live" && (phase === "idle" || phase === "parsing") && (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); if (phase === "idle") pick(e.dataTransfer.files?.[0]); }}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition-colors ${
            dragOver ? "border-brand-400 bg-brand-50" : "border-ink-200 bg-white"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.png,.jpg,.jpeg,.webp,application/pdf,image/*"
            className="hidden"
            onChange={(e) => pick(e.target.files?.[0])}
            disabled={phase === "parsing"}
          />
          <p className="text-sm font-medium text-ink-900">
            {file ? `已选择：${file.name}（${(file.size / 1024 / 1024).toFixed(1)} MB）` : "拖拽文件到此处，或"}
          </p>
          {!file && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              选择文件
            </button>
          )}
          {file && phase === "idle" && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleParse}
                className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                开始解析
              </button>
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-ink-200 px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-50"
              >
                重新选择
              </button>
            </div>
          )}
          <p className="mt-4 text-xs text-ink-400">
            限制：≤10MB · PDF 最多 20 页 · 扫描件/图片自动走 OCR（前 3 页）· 旧版 .doc 请先转存 .docx
          </p>

          {phase === "parsing" && (
            <div className="mt-6 rounded-xl bg-brand-50 p-5">
              <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
              <p className="text-sm font-medium text-brand-800">
                正在解析：提取文本 → AI 结构化 → 证据校验
              </p>
              <p className="mt-1 text-xs text-brand-600">已用时 {elapsed}s，扫描件 OCR 会更慢，请稍候…</p>
            </div>
          )}
        </div>
      )}

      {/* —— 失败 —— */}
      {mode === "live" && phase === "error" && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
          <h2 className="text-sm font-bold text-red-800">解析失败</h2>
          <p className="mt-2 text-sm leading-6 text-red-700">{errorMsg}</p>
          <p className="mt-2 text-xs text-red-500">失败不会产生任何已抽取内容；系统不会用假数据填充结果。</p>
          <button
            type="button"
            onClick={reset}
            className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
          >
            返回重试
          </button>
        </div>
      )}

      {/* —— 结果确认 —— */}
      {mode === "live" && phase === "done" && result?.fields && (
        <div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-bold text-ink-950">解析结果确认</h2>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              {okCount}/7 字段有证据支持
            </span>
            {result.meta?.scanned && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                扫描件 · OCR 转写
              </span>
            )}
            {result.meta?.truncated && (
              <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                文本过长已截断
              </span>
            )}
          </div>

          <div className="space-y-3">
            {result.fields.map((f) => {
              const badge = STATUS_BADGE[f.status];
              return (
                <div key={f.key} className="rounded-xl border border-ink-100 bg-white p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-ink-900">{FIELD_LABELS[f.key] ?? f.key}</span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.cls}`}>{badge.label}</span>
                  </div>
                  {f.status === "ok" ? (
                    <>
                      <p className="mt-2 text-sm leading-6 text-ink-800">{f.value}</p>
                      <blockquote className="mt-2 rounded-lg bg-ink-50 border-l-2 border-ink-300 px-3 py-2 text-xs leading-5 text-ink-500">
                        原文：“{f.evidence}”
                      </blockquote>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-ink-400">
                      {f.status === "missing"
                        ? "通知原文中未提及该信息"
                        : `模型给出的内容未通过证据校验（${f.rejectReason ?? "引用不存在"}），按未提及处理`}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <details className="mt-4 rounded-xl border border-ink-100 bg-white">
            <summary className="cursor-pointer px-4 py-3 text-xs font-medium text-ink-500">
              查看提取原文（{result.meta?.sourceChars ?? 0} 字符 · {result.meta?.source}）
            </summary>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap border-t border-ink-100 px-4 py-3 text-xs leading-5 text-ink-600">
              {result.sourceText}
            </pre>
          </details>

          {errorMsg && <p className="mt-3 text-sm text-red-600">{errorMsg}</p>}

          <div className="mt-5 flex flex-wrap gap-3">
            {confirmed ? (
              <span className="rounded-lg bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-700">
                ✓ 已确认并保存到本地草稿
              </span>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                确认无误，保存草稿
              </button>
            )}
            <button
              type="button"
              onClick={reset}
              className="rounded-lg border border-ink-200 px-5 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-50"
            >
              解析另一份通知
            </button>
            <Link
              href="/competitions/"
              className="rounded-lg border border-ink-200 px-5 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-50"
            >
              返回赛事大厅
            </Link>
          </div>
          <p className="mt-3 text-xs text-ink-400">
            草稿仅保存在你的浏览器本地（localStorage），后续阶段将用于备赛工作台。
          </p>
        </div>
      )}
    </main>
  );
}
