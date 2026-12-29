import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-ink-100 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-sm font-bold text-white">
                U
              </span>
              <span className="font-bold text-ink-950">UniComp</span>
            </div>
            <p className="mt-3 text-sm leading-6 text-ink-500">
              大学生智能竞赛情报与备赛助手。
              <br />
              不只是帮你找到比赛，更帮你找到值得参加的比赛。
            </p>
          </div>
          <div className="flex gap-14 text-sm">
            <div>
              <div className="font-semibold text-ink-900">产品</div>
              <ul className="mt-3 space-y-2 text-ink-500">
                <li>
                  <Link href="/competitions" className="hover:text-brand-700">
                    赛事大厅
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-brand-700">
                    产品理念
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <div className="font-semibold text-ink-900">数据来源</div>
              <ul className="mt-3 space-y-2 text-ink-500">
                <li>中国高等教育学会竞赛目录</li>
                <li>各赛事官方通知</li>
              </ul>
            </div>
          </div>
        </div>
        <div className="mt-10 border-t border-ink-100 pt-6 text-xs leading-5 text-ink-400">
          <p>
            版本 V0.1 · 赛事信息均标注来源与核实状态，未核实字段仅供参考，报名请务必以赛事官方通知为准。
          </p>
          <p className="mt-1">© 2026 UniComp · 2026 大学生 AI 生产力挑战赛参赛作品</p>
        </div>
      </div>
    </footer>
  );
}
