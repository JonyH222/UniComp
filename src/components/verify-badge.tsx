import type { VerifyStatus } from "@/data/competitions";

// 统一枚举（v0.2）：official_verified / pending / outdated / unverified
const map: Record<
  VerifyStatus,
  { label: string; cls: string; title: string }
> = {
  official_verified: {
    label: "已核实",
    cls: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    title: "已核验赛事官方来源与关键信息",
  },
  pending: {
    label: "待核实",
    cls: "bg-amber-50 text-amber-700 ring-amber-200",
    title: "收录于权威竞赛目录、官网链接已收录，但关键信息尚未逐条对照官方通知核验，报名以官方通知为准",
  },
  outdated: {
    label: "已过期",
    cls: "bg-orange-50 text-orange-700 ring-orange-200",
    title: "本届赛程已结束或信息已过期，等待下届更新",
  },
  unverified: {
    label: "未能核实",
    cls: "bg-ink-100 text-ink-600 ring-ink-200",
    title: "信息未能核验，请勿直接作为参赛依据",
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
