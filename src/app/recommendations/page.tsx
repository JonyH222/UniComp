"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { loadProfile } from "@/lib/profile";
import { recommend, RULES, type Recommendation } from "@/lib/recommend";
import VerifyBadge from "@/components/verify-badge";

type Phase = "loading" | "ready" | "no-profile" | "error";

export default function RecommendationsPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [profile, setProfile] = useState<Parameters<typeof recommend>[0] | null>(
    null
  );
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const { profile: p, error } = loadProfile();
      if (error) setStorageError(error);
      if (!p) {
        setPhase("no-profile");
        return;
      }
      // 档案变更后推荐即时重算（recommend 为纯函数）
      setProfile(p);
      setRecs(recommend(p));
      setPhase("ready");
    } catch (e) {
      console.error(e);
      setPhase("error");
    }
  }, []);

  if (phase === "loading") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="flex items-center gap-3 text-ink-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
          正在读取你的档案…
        </div>
      </div>
    );
  }

  if (phase === "no-profile") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-ink-100 bg-white px-8 py-14 text-center shadow-sm">
          <div className="text-4xl">📋</div>
          <h1 className="mt-4 text-xl font-bold text-ink-950">
            还没有参赛档案
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-ink-500">
            先花 60 秒完成建档（学校、专业、年级、兴趣方向），推荐会基于档案生成，
            每一项都给出可解释的理由。
          </p>
          <Link
            href="/profile/"
            className="mt-6 inline-block rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
          >
            去建档 →
          </Link>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="rounded-xl border border-red-200 bg-red-50 px-6 py-8 text-center">
          <div className="text-3xl">⚠️</div>
          <p className="mt-3 text-sm font-medium text-red-700">
            推荐生成出现未知错误，请刷新重试
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700"
          >
            刷新页面
          </button>
        </div>
      </div>
    );
  }

  const normal = recs.filter((r) => !r.fallback);
  const fallback = recs.filter((r) => r.fallback);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
            为你推荐的赛事
          </h1>
          <p className="mt-2 text-sm text-ink-500">
            档案：{profile!.major} · {profile!.grade}
            {profile!.interests.length > 0 &&
              ` · 兴趣 ${profile!.interests.join("、")}`}
          </p>
        </div>
        <Link
          href="/profile/"
          className="rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-600 hover:border-brand-300 hover:text-brand-700"
        >
          修改档案
        </Link>
      </div>

      {/* 规则引擎（非 AI）标注 */}
      <div className="mt-6 flex items-start gap-2 rounded-lg border border-ink-200 bg-ink-50 px-4 py-3 text-xs leading-5 text-ink-600">
        <span className="mt-0.5">⚙️</span>
        <span>
          本页推荐由<strong>确定性规则引擎</strong>计算（非 AI）：
          同一档案永远得到同一结果，每项分数可拆解为下方列出的计分理由。
          AI 推荐与解析将在后续版本接入并单独标注。
          {storageError && (
            <strong className="ml-1 text-amber-700">（{storageError}）</strong>
          )}
        </span>
      </div>

      {normal.length === 0 && (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm leading-6 text-amber-800">
          <strong>暂无匹配信号</strong>：当前档案下没有任何赛事命中专业/学科/兴趣等信号，
          以下仅为<strong>通用备选</strong>，不构成精准匹配建议；可尝试
          <Link href="/profile/" className="mx-1 font-medium underline">
            调整档案
          </Link>
          或补充兴趣方向后再看推荐。
        </div>
      )}

      {normal.length > 0 && (
        <div className="mt-8 space-y-4">
          {normal.map((r, i) => (
            <RecommendationCard key={r.competition.slug} r={r} rank={i + 1} />
          ))}
        </div>
      )}

      {fallback.length > 0 && (
        <div className="mt-10">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">
            通用备选（暂无匹配信号，非精准推荐）
          </h2>
          <div className="mt-3 space-y-4">
            {fallback.map((r) => (
              <RecommendationCard key={r.competition.slug} r={r} fallback />
            ))}
          </div>
        </div>
      )}

      <p className="mt-10 text-xs leading-5 text-ink-400">
        规则引擎计分参数：专业匹配 {RULES.MAJOR_EXACT} · 学科/开放报名 {RULES.DOMAIN_MATCH} ·
        兴趣 {RULES.INTEREST} · 跨专业 {RULES.CROSS_DISCIPLINE} · 年级适配 {RULES.GRADE_LOW}/
        {RULES.GRADE_HIGH} · 官方核验 {RULES.VERIFY_OFFICIAL}；Top {RULES.TOP_N}，
        分差小于 {RULES.TIE_BAND} 视为同档。待核实赛事不参与可信度加分。
      </p>
    </div>
  );
}

function RecommendationCard({
  r,
  rank,
  fallback = false,
}: {
  r: Recommendation;
  rank?: number;
  fallback?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border bg-white p-5 shadow-sm ${
        fallback ? "border-dashed border-ink-200 bg-ink-50/30" : "border-ink-100"
      }`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {rank && (
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
              rank <= 3 ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600"
            }`}
          >
            {rank}
          </span>
        )}
        <span className="rounded-md bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700">
          {r.competition.category}
        </span>
        <VerifyBadge status={r.competition.verifyStatus} />
        <span className="ml-auto flex items-baseline gap-1">
          <span className="text-xl font-bold text-ink-950">{r.score}</span>
          <span className="text-xs text-ink-400">分</span>
        </span>
      </div>

      <Link
        href={`/competitions/${r.competition.slug}/`}
        className="mt-3 block text-lg font-semibold leading-snug text-ink-950 hover:text-brand-700"
      >
        {r.competition.name}
      </Link>

      <ul className="mt-3 space-y-1.5">
        {r.reasons.map((reason, idx) => (
          <li
            key={idx}
            className="flex items-baseline gap-2 text-sm leading-6 text-ink-600"
          >
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 text-xs font-medium ${
                reason.points > 0
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-ink-100 text-ink-500"
              }`}
            >
              +{reason.points}
            </span>
            <span>{reason.text}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 flex items-center justify-between border-t border-ink-50 pt-3 text-xs text-ink-400">
        <span>{r.competition.organizer ?? "主办方待核实"}</span>
        <Link
          href={`/competitions/${r.competition.slug}/`}
          className="font-medium text-brand-600 hover:text-brand-700"
        >
          查看详情与核验状态 →
        </Link>
      </div>
    </div>
  );
}
