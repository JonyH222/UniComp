import Link from "next/link";

export const metadata = { title: "产品理念" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight text-ink-950">
        为什么做 UniComp
      </h1>

      <div className="mt-8 space-y-6 text-base leading-8 text-ink-700">
        <p>
          全国普通高校大学生竞赛目录收录了 84
          项赛事，加上观察目录和各校自定目录，一个普通大学生面前其实有
          <strong>上百种选择</strong>——但绝大多数人的真实状态是：
          不知道有什么比赛、看不懂十几页的报名通知、分不清哪些比赛学校认可。
        </p>
        <p>
          市面上的赛事平台解决了「信息聚合」，却没有解决「信息判断」：
          它们不会告诉你这个比赛你们学校认不认、报名费值不值、你的条件够不够。
          而通用 AI 聊天工具恰好相反——看起来很能答，但赛事信息经常是编的。
        </p>
        <div className="rounded-xl border border-brand-100 bg-brand-50 p-6">
          <p className="font-semibold text-brand-900">
            UniComp 的立场：做「有出处的 AI 竞赛情报官」。
          </p>
          <p className="mt-2 text-sm leading-7 text-brand-800/90">
            每一条推荐理由、每一个资格判断、每一段备赛计划，都必须绑定可定位的原始出处——
            官方文件页码、目录来源链接。查不到依据的内容，我们宁可直接说「无法判断」，
            也不让 AI 编一个答案给你。这也是本产品的底线设计：证据链 AI。
          </p>
        </div>
        <h2 className="pt-4 text-xl font-bold text-ink-950">路线图</h2>
        <ul className="space-y-3 text-sm leading-7">
          <li className="flex gap-3">
            <span className="mt-0.5 shrink-0 rounded bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
              V0.1 现在
            </span>
            <span>
              赛事大厅：权威目录数据 + 学科筛选 + 搜索 + 核实状态标识。
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 shrink-0 rounded bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600">
              V0.2
            </span>
            <span>用户建档与个性化赛事推荐（含推荐理由与出处）。</span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 shrink-0 rounded bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600">
              V0.3
            </span>
            <span>
              AI 赛事通知解析（PDF/Word/图片）与备赛工作台、资格评估、备赛规划。
            </span>
          </li>
          <li className="flex gap-3">
            <span className="mt-0.5 shrink-0 rounded bg-ink-100 px-2 py-0.5 text-xs font-medium text-ink-600">
              后续
            </span>
            <span>
              作品模拟评审（V1.5）、校本竞赛政策智能推荐（V2.0，已列入路线图，不删除）。
            </span>
          </li>
        </ul>
        <Link
          href="/competitions"
          className="inline-block rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white hover:bg-brand-700"
        >
          先去赛事大厅看看 →
        </Link>
      </div>
    </div>
  );
}
