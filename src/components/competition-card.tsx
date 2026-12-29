import Link from "next/link";
import type { Competition } from "@/data/competitions";
import VerifyBadge from "./verify-badge";

export default function CompetitionCard({ c }: { c: Competition }) {
  return (
    <Link
      href={`/competitions/${c.slug}`}
      className="group flex flex-col rounded-xl border border-ink-100 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="rounded-md bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">
          {c.category}
        </span>
        <VerifyBadge status={c.verifyStatus} />
      </div>

      <h3 className="mt-3 line-clamp-2 text-base font-semibold leading-snug text-ink-950 group-hover:text-brand-700">
        {c.name}
      </h3>

      <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-500">
        {c.intro}
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {c.crossDiscipline && (
          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">
            跨专业友好
          </span>
        )}
        {c.suitableMajors.slice(0, 3).map((m) => (
          <span
            key={m}
            className="rounded bg-ink-50 px-1.5 py-0.5 text-xs text-ink-600"
          >
            {m}
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-ink-50 pt-3 text-xs text-ink-400">
        <span className="truncate">{c.organizer ?? "主办方待核实"}</span>
        <span className="ml-2 shrink-0 font-medium text-brand-600 opacity-0 transition-opacity group-hover:opacity-100">
          查看详情 →
        </span>
      </div>
    </Link>
  );
}
