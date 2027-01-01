"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Milestone, MilestoneKind } from "@/data/schedule";
import { milestoneKindLabel } from "@/data/schedule";
import { competitions } from "@/data/competitions";
import {
  WEEKDAY_LABELS,
  daysUntil,
  fromISODate,
  groupByDate,
  monthMatrix,
  shiftMonth,
  toISODate,
  upcoming,
} from "@/lib/calendar";

const kindDot: Record<MilestoneKind, string> = {
  registration: "bg-sky-500",
  submission: "bg-violet-500",
  provincial: "bg-amber-500",
  final: "bg-rose-500",
};

const kindChip: Record<MilestoneKind, string> = {
  registration: "border-sky-200 bg-sky-50 text-sky-800",
  submission: "border-violet-200 bg-violet-50 text-violet-800",
  provincial: "border-amber-200 bg-amber-50 text-amber-800",
  final: "border-rose-200 bg-rose-50 text-rose-800",
};

const nameBySlug = new Map(competitions.map((c) => [c.slug, c.name]));

function formatMonth(y: number, m: number) {
  return `${y} 年 ${m} 月`;
}

export function RaceCalendar({
  milestones,
  anchorISO,
}: {
  milestones: Milestone[];
  /** 服务端渲染锚点（构建日）；客户端挂载后用真实今天校正 */
  anchorISO: string;
}) {
  const [todayISO, setTodayISO] = useState(anchorISO);
  const [view, setView] = useState(() => {
    const d = fromISODate(anchorISO);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
  });
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const iso = toISODate(new Date());
    setTodayISO(iso);
    const d = fromISODate(iso);
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 });
  }, []);

  const today = fromISODate(todayISO);
  const byDate = useMemo(() => groupByDate(milestones), [milestones]);
  const weeks = useMemo(() => monthMatrix(view.y, view.m), [view]);
  const list = useMemo(() => upcoming(milestones, today, 90), [milestones, todayISO]);

  const selectedItems = selected ? byDate.get(selected) ?? [] : [];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      {/* 月历网格 */}
      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="上一月"
            onClick={() => {
              setView(shiftMonth(view.y, view.m, -1));
              setSelected(null);
            }}
            className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-600 hover:border-brand-300 hover:text-brand-700"
          >
            ‹
          </button>
          <div className="text-sm font-semibold text-ink-950">
            {formatMonth(view.y, view.m)}
          </div>
          <button
            type="button"
            aria-label="下一月"
            onClick={() => {
              setView(shiftMonth(view.y, view.m, 1));
              setSelected(null);
            }}
            className="rounded-lg border border-ink-200 px-3 py-1.5 text-sm text-ink-600 hover:border-brand-300 hover:text-brand-700"
          >
            ›
          </button>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-px text-center text-xs font-medium text-ink-400">
          {WEEKDAY_LABELS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="space-y-px">
          {weeks.map((week) => (
            <div key={week[0].date} className="grid grid-cols-7 gap-px">
              {week.map((cell) => {
                const items = byDate.get(cell.date) ?? [];
                const isToday = cell.date === todayISO;
                const isPast = cell.date < todayISO;
                const isSelected = selected === cell.date;
                return (
                  <button
                    type="button"
                    key={cell.date}
                    disabled={items.length === 0}
                    onClick={() => setSelected(isSelected ? null : cell.date)}
                    className={`min-h-[64px] rounded-lg border p-1 text-left align-top transition-colors sm:min-h-[72px] ${
                      isSelected
                        ? "border-brand-400 bg-brand-50"
                        : "border-ink-50 hover:border-brand-200"
                    } ${cell.inMonth ? "bg-white" : "bg-ink-50/60"} ${
                      items.length === 0 ? "cursor-default" : "cursor-pointer"
                    }`}
                  >
                    <span
                      className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-semibold ${
                        isToday
                          ? "bg-brand-600 text-white"
                          : cell.inMonth
                            ? isPast
                              ? "text-ink-300"
                              : "text-ink-700"
                            : "text-ink-300"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <span className="mt-0.5 flex flex-wrap gap-0.5">
                      {items.slice(0, 3).map((m) => (
                        <span
                          key={m.id}
                          title={`${nameBySlug.get(m.slug) ?? m.slug} · ${m.label}${
                            m.confidence === "pattern" ? "（往年预估）" : ""
                          }`}
                          className={`h-1.5 w-1.5 rounded-full ${kindDot[m.kind]} ${
                            m.confidence === "pattern" ? "opacity-50" : ""
                          }`}
                        />
                      ))}
                      {items.length > 3 && (
                        <span className="text-[10px] leading-none text-ink-400">
                          +{items.length - 3}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* 选中日详情 */}
        {selected && (
          <div className="mt-4 rounded-xl border border-brand-100 bg-brand-50/50 p-4">
            <div className="text-sm font-semibold text-ink-950">
              {selected} 节点
            </div>
            <ul className="mt-2 space-y-2">
              {selectedItems.map((m) => (
                <li key={m.id} className="text-sm">
                  <span
                    className={`mr-2 inline-block rounded border px-1.5 py-0.5 text-[11px] ${kindChip[m.kind]}`}
                  >
                    {milestoneKindLabel[m.kind]}
                  </span>
                  <Link
                    href={`/competitions/${m.slug}/`}
                    className="font-medium text-ink-900 hover:text-brand-700"
                  >
                    {nameBySlug.get(m.slug) ?? m.slug}
                  </Link>
                  <span className="mx-1 text-ink-400">·</span>
                  <span className="text-ink-700">{m.label}</span>
                  <ConfidenceTag m={m} />
                  {m.note && (
                    <div className="mt-0.5 text-xs leading-5 text-ink-500">
                      {m.note}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 图例 */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-500">
          {(Object.keys(kindDot) as MilestoneKind[]).map((k) => (
            <span key={k} className="inline-flex items-center gap-1">
              <span className={`h-1.5 w-1.5 rounded-full ${kindDot[k]}`} />
              {milestoneKindLabel[k]}
            </span>
          ))}
          <span className="inline-flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-ink-400 opacity-50" />
            淡化 = 往年预估
          </span>
        </div>
      </div>

      {/* 未来 90 天节点 */}
      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-sm sm:p-6">
        <h3 className="text-sm font-bold text-ink-950">未来 90 天关键节点</h3>
        {list.length === 0 ? (
          <p className="mt-4 text-sm leading-6 text-ink-500">
            近 90 天暂无已收录节点。多数赛事 2027 届通知尚未发布，可用「往年预估」节点先行准备。
          </p>
        ) : (
          <ol className="mt-3 divide-y divide-ink-50">
            {list.map((m) => {
              const diff = daysUntil(m.date, today);
              return (
                <li key={m.id} className="py-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm">
                      <Link
                        href={`/competitions/${m.slug}/`}
                        className="font-medium text-ink-900 hover:text-brand-700"
                      >
                        {nameBySlug.get(m.slug) ?? m.slug}
                      </Link>
                      <div className="mt-0.5 text-xs text-ink-600">{m.label}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                        diff <= 14
                          ? "bg-rose-50 text-rose-700"
                          : "bg-ink-50 text-ink-500"
                      }`}
                    >
                      {m.precision === "day"
                        ? diff === 0
                          ? "今天"
                          : `${diff} 天后`
                        : `${Number(m.date.slice(5, 7))} 月内`}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-400">
                    <span className="text-ink-500">{m.date.slice(5).replace("-", "/")}</span>
                    <ConfidenceTag m={m} />
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <p className="mt-4 rounded-lg bg-ink-50/80 p-3 text-[11px] leading-5 text-ink-500">
          「官方公告」= 当季通知明文时间，附来源；「往年预估」= 历届稳定规律推算，
          具体日期以主办方当年通知为准。基础档案赛事未逐项核实赛程，暂不进入日历。
        </p>
      </div>
    </div>
  );
}

function ConfidenceTag({ m }: { m: Milestone }) {
  return m.confidence === "official" ? (
    <span className="rounded border border-emerald-200 bg-emerald-50 px-1 py-0.5 text-[10px] font-medium text-emerald-700">
      官方公告
    </span>
  ) : (
    <span className="rounded border border-dashed border-ink-300 bg-white px-1 py-0.5 text-[10px] font-medium text-ink-500">
      往年预估
    </span>
  );
}
