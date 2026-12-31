"use client";

// Phase C：赛事资格智能评估页（纯规则引擎，0 API 调用）
// 输入 = 本地档案（unicomp.profile.v1）+ 目录赛事条款 / 通知解析草稿（unicomp.parse.draft.v1）
// 输出 = 逐条判读（符合/不符合/需核实/提示），每条附条款原文与来源；判不了就明说。

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { competitions } from "@/data/competitions";
import { loadProfile, type UserProfileInput } from "@/lib/profile";
import { loadParseDraft, draftEligibility, type ParseDraft } from "@/lib/parse-draft";
import {
  evaluateCompetition,
  draftToChecks,
  type EligibilityReport,
  type RuleCheck,
  type Verdict,
} from "@/lib/eligibility";
import type { UserProfile } from "@/lib/recommend";

const VERDICT_UI: Record<Verdict, { label: string; cls: string }> = {
  pass: { label: "符合", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  fail: { label: "不符合", cls: "bg-red-50 text-red-700 border-red-200" },
  review: { label: "需核实", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  info: { label: "提示", cls: "bg-ink-50 text-ink-500 border-ink-200" },
};

const SUMMARY_UI = {
  clear: { text: "目录所载条件与你的档案不冲突", cls: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  review: { text: "未见直接冲突，但有事项需核实后才能确认资格", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  blocked: { text: "存在与你档案直接冲突的条款", cls: "border-red-200 bg-red-50 text-red-800" },
} as const;

function CheckCard({ c }: { c: RuleCheck }) {
  const v = VERDICT_UI[c.verdict];
  return (
    <div className="rounded-xl border border-ink-100 bg-white p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-semibold text-ink-900">{c.label}</span>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${v.cls}`}>{v.label}</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-ink-800">{c.detail}</p>
      <blockquote className="mt-2 rounded-lg bg-ink-50 border-l-2 border-ink-300 px-3 py-2 text-xs leading-5 text-ink-500">
        条款原文：“{c.quote.length > 160 ? c.quote.slice(0, 160) + "…" : c.quote}”
        <span className="mt-1 block text-ink-400">来源：{c.source}</span>
      </blockquote>
    </div>
  );
}

export default function EligibilityPage() {
  const [profile, setProfile] = useState<UserProfileInput | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [draft, setDraft] = useState<ParseDraft | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [slug, setSlug] = useState<string>("");
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const p = loadProfile();
    setProfile(p.profile);
    setProfileError(p.error);
    const d = loadParseDraft();
    setDraft(d.draft);
    setDraftError(d.error);
    setReady(true);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return competitions;
    return competitions.filter((c) => c.name.includes(q) || c.category.includes(q));
  }, [query]);

  const report: EligibilityReport | null = useMemo(() => {
    if (!profile || !slug) return null;
    const c = competitions.find((x) => x.slug === slug);
    if (!c) return null;
    return evaluateCompetition(profile as UserProfile, c);
  }, [profile, slug]);

  const draftChecks = useMemo(() => {
    const el = draftEligibility(draft);
    if (!el) return [];
    return draftToChecks({
      value: el.value,
      evidences: el.evidences,
      fileName: draft?.meta?.fileName,
      savedAt: draft?.savedAt,
    });
  }, [draft]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-ink-950">赛事资格评估</h1>
      <p className="mt-2 text-sm leading-6 text-ink-500">
        基于你的档案对赛事参赛条款做<strong className="font-semibold text-ink-800">本地规则判读</strong>
        （未调用任何 AI/网络接口）。判读结果仅供参考，参赛资格最终<strong className="font-semibold text-ink-800">以赛事当年官方规程为准</strong>。
      </p>

      {/* 档案状态 */}
      {ready && !profile && (
        <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm leading-6 text-brand-900">
          尚未建立个人档案（学校/专业/年级），无法判读资格。
          <Link href="/profile/" className="ml-1 font-semibold underline">先去创建档案 →</Link>
          {profileError && <p className="mt-1 text-xs text-amber-700">{profileError}</p>}
        </div>
      )}
      {profileError && profile && <p className="mt-3 text-xs text-amber-700">{profileError}</p>}

      {profile && (
        <>
          {/* 档案摘要 */}
          <div className="mt-6 rounded-xl border border-ink-100 bg-white p-4 text-sm text-ink-700">
            <span className="font-semibold text-ink-900">当前档案：</span>
            {profile.school} · {profile.major} · {profile.grade}
            {profile.interests.length > 0 && <> · 兴趣：{profile.interests.join("、")}</>}
            <Link href="/profile/" className="ml-2 text-xs text-brand-600 underline">修改</Link>
          </div>

          {/* 赛事选择 */}
          <div className="mt-6">
            <label className="text-sm font-semibold text-ink-900" htmlFor="elig-q">选择要评估的赛事</label>
            <input
              id="elig-q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="输入赛事名称或类别筛选…"
              className="mt-2 w-full rounded-lg border border-ink-200 px-3 py-2 text-sm outline-none focus:border-brand-400"
            />
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {filtered.map((c) => (
                <button
                  key={c.slug}
                  type="button"
                  onClick={() => setSlug(c.slug)}
                  className={`rounded-xl border p-3 text-left text-sm transition-colors ${
                    slug === c.slug ? "border-brand-400 bg-brand-50" : "border-ink-200 bg-white hover:border-brand-300"
                  }`}
                >
                  <div className="font-medium text-ink-900">{c.name}</div>
                  <div className="mt-1 text-xs text-ink-500">{c.category}</div>
                </button>
              ))}
              {filtered.length === 0 && <p className="text-sm text-ink-400">没有匹配的赛事</p>}
            </div>
          </div>

          {/* 判读结果 */}
          {report && (
            <section className="mt-8">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-lg font-bold text-ink-950">{report.name}</h2>
                {report.verifyStatus !== "official_verified" && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
                    目录信息待核实
                  </span>
                )}
              </div>
              <div className={`mt-3 rounded-xl border p-4 text-sm font-medium ${SUMMARY_UI[report.summary].cls}`}>
                {report.headline}
              </div>
              <div className="mt-4 space-y-3">
                {report.checks.map((c) => <CheckCard key={c.id} c={c} />)}
              </div>
            </section>
          )}

          {/* 通知解析草稿联动 */}
          {(draftChecks.length > 0 || draftError) && (
            <section className="mt-10">
              <h2 className="text-lg font-bold text-ink-950">来自通知解析草稿的条款</h2>
              <p className="mt-1 text-xs leading-5 text-ink-500">
                以下条款解析自你此前上传的赛事通知（本地草稿，非官方核验数据）。纯规则层不对自由文本自动判定符合与否，请对照原文引用人工核对。
              </p>
              {draftError && <p className="mt-2 text-xs text-amber-700">{draftError}</p>}
              <div className="mt-3 space-y-3">
                {draftChecks.map((c) => <CheckCard key={c.id} c={c} />)}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
