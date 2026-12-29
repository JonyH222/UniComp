import type { VerifyStatus } from "@/data/competitions";

const map: Record<
  VerifyStatus,
  { label: string; cls: string; title: string }
> = {
  "official-verified": {
    label: "已核实",
    cls: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    title: "已核验赛事官方来源",
  },
  "catalog-listed": {
    label: "目录在册 · 官网待核",
    cls: "bg-amber-50 text-amber-700 ring-amber-200",
    title: "收录于权威竞赛目录，官网信息待逐条核验，报名以官方通知为准",
  },
  pending: {
    label: "待核实",
    cls: "bg-ink-100 text-ink-600 ring-ink-200",
    title: "信息尚未核验，请勿直接作为参赛依据",
  },
};

export default function VerifyBadge({ status }: { status: VerifyStatus }) {
  const v = map[status];
  return (
    <span
      title={v.title}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${v.cls}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {v.label}
    </span>
  );
}
