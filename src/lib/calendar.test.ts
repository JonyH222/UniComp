import { describe, expect, it } from "vitest";
import {
  daysUntil,
  fromISODate,
  groupByDate,
  monthMatrix,
  parseISODate,
  shiftMonth,
  toISODate,
  upcoming,
} from "./calendar";
import { milestones } from "@/data/schedule";
import { competitions } from "@/data/competitions";

describe("toISODate / fromISODate / parseISODate", () => {
  it("往返一致", () => {
    expect(toISODate(fromISODate("2027-01-01"))).toBe("2027-01-01");
    expect(parseISODate("2027-02-30")).toBeNull(); // 2 月无 30 日
    expect(parseISODate("2027-1-5")).toBeNull(); // 格式非法
    expect(parseISODate("2027-04-10")?.getUTCDate()).toBe(10);
  });
});

describe("monthMatrix", () => {
  it("2027 年 1 月：1 日是周五，周一首行，5 周补齐", () => {
    const weeks = monthMatrix(2027, 1);
    const flat = weeks.flat();
    expect(weeks.length).toBe(5);
    expect(flat[0]).toEqual({ date: "2026-12-28", dayNum: 28, inMonth: false });
    expect(flat[4]).toEqual({ date: "2027-01-01", dayNum: 1, inMonth: true });
    expect(flat[flat.length - 1].date).toBe("2027-01-31");
    expect(flat.filter((d) => d.inMonth).length).toBe(31);
  });

  it("月末落在周中时补满整周", () => {
    // 2027-02：28 天，2/1 为周一（无补白头），2/28 为周日
    const weeks = monthMatrix(2027, 2);
    expect(weeks.length).toBe(4);
    expect(weeks.flat()[0].date).toBe("2027-02-01");
    expect(weeks.flat().at(-1)?.date).toBe("2027-02-28");
  });

  it("每个月格子数都是 7 的倍数且连续", () => {
    for (const [y, m] of [
      [2027, 1],
      [2027, 3],
      [2027, 6],
      [2027, 12],
      [2028, 2],
    ] as const) {
      const flat = monthMatrix(y, m).flat();
      expect(flat.length % 7).toBe(0);
      for (let i = 1; i < flat.length; i++) {
        expect(
          daysUntil(flat[i].date, fromISODate(flat[i - 1].date))
        ).toBe(1);
      }
    }
  });
});

describe("daysUntil / shiftMonth", () => {
  it("跨月天数差", () => {
    expect(daysUntil("2027-01-01", fromISODate("2026-12-31"))).toBe(1);
    expect(daysUntil("2026-12-31", fromISODate("2027-01-01"))).toBe(-1);
    expect(daysUntil("2027-03-01", fromISODate("2027-01-31"))).toBe(29);
  });
  it("跨年月份偏移", () => {
    expect(shiftMonth(2027, 1, -1)).toEqual({ y: 2026, m: 12 });
    expect(shiftMonth(2026, 12, 1)).toEqual({ y: 2027, m: 1 });
    expect(shiftMonth(2027, 5, -16)).toEqual({ y: 2026, m: 1 });
  });
});

describe("schedule 数据一致性（红线校验）", () => {
  const slugs = new Set(competitions.map((c) => c.slug));
  const deepSlugs = new Set(
    competitions.filter((c) => c.tier !== "basic").map((c) => c.slug)
  );

  it("节点 id 全局唯一", () => {
    const ids = milestones.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("每项 slug 都在赛事库且属于深度精核层", () => {
    for (const m of milestones) {
      expect(slugs.has(m.slug), m.slug).toBe(true);
      expect(deepSlugs.has(m.slug), `${m.id} -> ${m.slug}`).toBe(true);
    }
  });

  it("日期均为合法 YYYY-MM-DD", () => {
    for (const m of milestones) {
      expect(parseISODate(m.date), `${m.id} date=${m.date}`).not.toBeNull();
    }
  });

  it("official 节点必须带 source；pattern 节点不得伪装成官方", () => {
    for (const m of milestones) {
      if (m.confidence === "official") {
        expect(m.source, m.id).toBeTruthy();
        expect(m.source!.startsWith("http"), m.id).toBe(true);
      } else {
        expect(m.source, `${m.id} pattern 不应带官方来源`).toBeUndefined();
      }
    }
  });

  it("label 非空且 kind 合法", () => {
    const kinds = new Set(["registration", "submission", "provincial", "final"]);
    for (const m of milestones) {
      expect(m.label.length, m.id).toBeGreaterThan(1);
      expect(kinds.has(m.kind), `${m.id} kind=${m.kind}`).toBe(true);
    }
  });

  it("深度 20 项每项至少 1 个节点", () => {
    const covered = new Set(milestones.map((m) => m.slug));
    for (const s of deepSlugs) expect(covered.has(s), s).toBe(true);
  });
});

describe("upcoming / groupByDate", () => {
  const today = fromISODate("2027-01-01");

  it("窗口含边界、排除过去、按日期升序", () => {
    const list = upcoming(milestones, today, 90);
    expect(list.length).toBeGreaterThan(0);
    for (const m of list) {
      const diff = daysUntil(m.date, today);
      expect(diff).toBeGreaterThanOrEqual(0);
      expect(diff).toBeLessThanOrEqual(90);
    }
    for (let i = 1; i < list.length; i++) {
      expect(list[i].date >= list[i - 1].date).toBe(true);
    }
    // 已截止的官方节点（蓝桥杯报名 2026-12-18）不在列表
    expect(list.some((m) => m.id === "lanqiao-reg-close")).toBe(false);
    // 2027-03-22 校赛截止在 90 天窗口内
    expect(list.some((m) => m.id === "shichang-school")).toBe(true);
  });

  it("groupByDate 同日官方在前", () => {
    const grouped = groupByDate([
      { id: "p", slug: "x", kind: "final", label: "预估", date: "2027-04-10", precision: "day", confidence: "pattern" },
      { id: "o", slug: "x", kind: "provincial", label: "官方", date: "2027-04-10", precision: "day", confidence: "official" },
    ]);
    const same = grouped.get("2027-04-10")!;
    expect(same.map((m) => m.id)).toEqual(["o", "p"]);
  });
});
