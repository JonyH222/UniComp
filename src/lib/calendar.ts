// 备赛日历纯函数工具（无副作用，可单测）
import type { Milestone } from "@/data/schedule";

export const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;

export interface CalendarDay {
  /** YYYY-MM-DD */
  date: string;
  dayNum: number;
  inMonth: boolean;
}

/** YYYY-MM-DD（UTC 口径，避免本地时区偏移） */
export function toISODate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "YYYY-MM-DD" → UTC Date（仅日期语义） */
export function fromISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** 解析并校验日期字符串，非法返回 null */
export function parseISODate(s: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = fromISODate(s);
  return toISODate(d) === s ? d : null;
}

/**
 * 月历矩阵：周一为一周首日，含首尾补白周。
 * month 为 1-12。返回按周分组的 CalendarDay。
 */
export function monthMatrix(year: number, month: number): CalendarDay[][] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  // getUTCDay: 0=Sun..6=Sat → 周一首日索引
  const lead = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((lead + daysInMonth) / 7) * 7;

  const cells: CalendarDay[] = [];
  const cur = new Date(Date.UTC(year, month - 1, 1 - lead));
  for (let i = 0; i < total; i++) {
    cells.push({
      date: toISODate(cur),
      dayNum: cur.getUTCDate(),
      inMonth: cur.getUTCMonth() === month - 1,
    });
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  const weeks: CalendarDay[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** date 距 today 的天数（date - today，可为负） */
export function daysUntil(date: string, today: Date): number {
  const d = parseISODate(date);
  if (!d) throw new Error(`invalid date: ${date}`);
  const t = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Math.round((d.getTime() - t) / 86400000);
}

/** 未来 daysAHEAD 天内的节点（含今天），按日期升序 */
export function upcoming(
  list: Milestone[],
  today: Date,
  daysAhead: number
): Milestone[] {
  return list
    .filter((m) => {
      const diff = daysUntil(m.date, today);
      return diff >= 0 && diff <= daysAhead;
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** 按日期分组（升序键） */
export function groupByDate(list: Milestone[]): Map<string, Milestone[]> {
  const map = new Map<string, Milestone[]>();
  for (const m of list) {
    const arr = map.get(m.date) ?? [];
    arr.push(m);
    map.set(m.date, arr);
  }
  for (const arr of map.values()) {
    arr.sort((a, b) =>
      a.confidence === b.confidence ? 0 : a.confidence === "official" ? -1 : 1
    );
  }
  return map;
}

/** 月份偏移：(y, m) 加减 delta 个月，m 为 1-12 */
export function shiftMonth(y: number, m: number, delta: number): { y: number; m: number } {
  const idx = y * 12 + (m - 1) + delta;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}
