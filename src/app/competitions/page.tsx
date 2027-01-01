"use client";

import { useMemo, useState } from "react";
import {
  competitions,
  categories,
  type Competition,
} from "@/data/competitions";
import CompetitionCard from "@/components/competition-card";

export default function CompetitionsPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("全部");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return competitions.filter((c: Competition) => {
      const inCategory = category === "全部" || c.category === category;
      if (!inCategory) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.intro.toLowerCase().includes(q) ||
        c.suitableMajors.some((m) => m.toLowerCase().includes(q)) ||
        (c.organizer ?? "").toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-2xl">
        <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
          赛事大厅
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-500">
          {competitions.length} 项赛事收录自中国高等教育学会全国普通高校大学生竞赛目录（含观察目录）：
          {competitions.filter((c) => c.tier !== "basic").length} 项深度精核 +{" "}
          {competitions.filter((c) => c.tier === "basic").length} 项基础档案，
          覆盖 {categories.length} 个学科领域。标记为「目录在册 · 官网待核」的信息以赛事官方通知为准。
        </p>
      </div>

      {/* 搜索 */}
      <div className="mt-8">
        <label htmlFor="search" className="sr-only">
          搜索赛事
        </label>
        <div className="relative max-w-xl">
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="21" y1="21" x2="16.5" y2="16.5" />
          </svg>
          <input
            id="search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索赛事名称、专业方向或主办方…"
            className="w-full rounded-xl border border-ink-200 bg-white py-3 pl-11 pr-4 text-sm outline-none ring-brand-200 transition placeholder:text-ink-400 focus:border-brand-400 focus:ring-4"
          />
        </div>
      </div>

      {/* 学科筛选 */}
      <div className="mt-5 flex flex-wrap gap-2">
        {["全部", ...categories].map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategory(cat)}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${
              category === cat
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:border-brand-300 hover:text-brand-700"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* 结果统计 */}
      <div className="mt-6 text-sm text-ink-500">
        共找到 <span className="font-semibold text-ink-900">{filtered.length}</span> 项赛事
        {query.trim() && (
          <>
            ，关键词「<span className="text-brand-700">{query.trim()}</span>」
          </>
        )}
      </div>

      {/* 卡片网格 */}
      {filtered.length > 0 ? (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((c) => (
            <CompetitionCard key={c.slug} c={c} />
          ))}
        </div>
      ) : (
        <div className="mt-16 flex flex-col items-center rounded-xl border border-dashed border-ink-200 bg-white py-16 text-center">
          <div className="text-4xl">🔍</div>
          <p className="mt-4 font-medium text-ink-800">没有匹配的赛事</p>
          <p className="mt-1 text-sm text-ink-500">
            试试更换关键词，或清除学科筛选条件
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setCategory("全部");
            }}
            className="mt-5 rounded-lg border border-ink-200 px-4 py-2 text-sm font-medium text-ink-700 hover:border-brand-300 hover:text-brand-700"
          >
            重置筛选
          </button>
        </div>
      )}
    </div>
  );
}
