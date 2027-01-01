import Link from "next/link";
import { competitions, categories } from "@/data/competitions";
import { milestones } from "@/data/schedule";
import { RaceCalendar } from "@/components/race-calendar";
import { toISODate } from "@/lib/calendar";

const features = [
  {
    title: "赛事大厅",
    desc: "按学科领域检索权威竞赛目录，每项赛事标注来源与核实状态。",
    status: "已上线",
    href: "/competitions",
    ready: true,
  },
  {
    title: "用户档案与个性化推荐",
    desc: "填写专业、年级与兴趣方向，规则引擎即时推荐并给出逐条理由。",
    status: "已上线",
    href: "/profile/",
    ready: true,
  },
  {
    title: "AI 赛事解析",
    desc: "上传 PDF / Word / 图片通知，提取名称、主办方、报名、资格、材料、奖项，逐字段附原文证据。",
    status: "已上线",
    href: "/parse/",
    ready: true,
  },
  {
    title: "AI 资格评估",
    desc: "对照官方参赛条件逐条判断能否参赛，每条结论附原文依据。",
    status: "即将上线",
    href: null,
    ready: false,
  },
  {
    title: "AI 备赛规划",
    desc: "按截止时间和作品要求，自动生成阶段任务清单与时间安排。",
    status: "即将上线",
    href: null,
    ready: false,
  },
  {
    title: "备赛工作台",
    desc: "收藏、评估、计划、任务进度集中管理，陪你走到提交那天。",
    status: "即将上线",
    href: null,
    ready: false,
  },
];

export default function Home() {
  const crossCount = competitions.filter((c) => c.crossDiscipline).length;

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(50% 60% at 80% 10%, #e7edff 0%, transparent 60%), radial-gradient(40% 50% at 10% 0%, #eef6ff 0%, transparent 70%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 pb-16 pt-16 sm:px-6 sm:pb-24 sm:pt-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              2026 大学生 AI 生产力挑战赛参赛作品 · V0.1
            </span>
            <h1 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-ink-950 sm:text-5xl">
              UniComp
              <span className="mt-2 block text-2xl font-semibold text-brand-700 sm:text-3xl">
                大学生智能竞赛情报与备赛助手
              </span>
            </h1>
            <p className="mt-6 text-lg leading-8 text-ink-600">
              不只是帮你找到比赛，
              <span className="font-semibold text-ink-950">
                更帮你找到值得参加的比赛。
              </span>
              <br className="hidden sm:block" />
              信息获取、赛事选择、规则解读到备赛规划，一个工具完成参赛全过程。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/competitions"
                className="rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700"
              >
                进入赛事大厅
              </Link>
              <Link
                href="/about"
                className="rounded-lg border border-ink-200 bg-white px-6 py-3 text-sm font-semibold text-ink-700 transition-colors hover:border-brand-300 hover:text-brand-700"
              >
                了解产品理念
              </Link>
            </div>
            <div className="mt-12 grid max-w-lg grid-cols-3 gap-6">
              <div>
                <div className="text-3xl font-bold text-brand-700">
                  {competitions.length}
                </div>
                <div className="mt-1 text-xs text-ink-500">收录赛事（目录在册）</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-brand-700">
                  {categories.length}
                </div>
                <div className="mt-1 text-xs text-ink-500">学科领域覆盖</div>
              </div>
              <div>
                <div className="text-3xl font-bold text-brand-700">
                  {crossCount}
                </div>
                <div className="mt-1 text-xs text-ink-500">跨专业友好</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Pain → Value */}
      <section className="border-t border-ink-100 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              {
                t: "找不到",
                d: "报名通知散落在学校官网、公众号和 20 多个网站里，等发现时往往已经截止。",
              },
              {
                t: "看不懂",
                d: "红头文件动辄十几页，组别限制、资格条款、作品要求藏在附件里，误读一步前功尽弃。",
              },
              {
                t: "选不对",
                d: "「水赛」收费发证却不被学校认可，一个错误选择浪费一学期时间和报名费。",
              },
            ].map((x) => (
              <div
                key={x.t}
                className="rounded-xl border border-ink-100 bg-ink-50/40 p-6"
              >
                <div className="text-lg font-bold text-ink-950">{x.t}</div>
                <p className="mt-2 text-sm leading-6 text-ink-600">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 备赛日历 */}
      <section className="border-t border-ink-100 bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
              备赛日历：谁在这一天截止
            </h2>
            <p className="mt-3 text-base leading-7 text-ink-600">
              深度精核 {competitions.filter((c) => c.tier !== "basic").length}{" "}
              项赛事的报名、提交与决赛节点集中标注。官方公告附来源链接；
              未公布届次的按历届规律预估并明确标记，绝不用假日期填空。
            </p>
          </div>
          <div className="mt-8">
            <RaceCalendar milestones={milestones} anchorISO={toISODate(new Date())} />
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t border-ink-100 bg-ink-50/50 py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
              从「知道比赛」到「完成比赛」
            </h2>
            <p className="mt-3 text-base leading-7 text-ink-600">
              UniComp 覆盖参赛全过程。V0.1 已开放赛事情报能力，AI
              能力正在按模块上线——我们宁慢勿假，每个结论都会带着出处出现。
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <div
                key={f.title}
                className="relative flex flex-col rounded-xl border border-ink-100 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-ink-950">{f.title}</h3>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      f.ready
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-ink-100 text-ink-500"
                    }`}
                  >
                    {f.status}
                  </span>
                </div>
                <p className="mt-3 flex-1 text-sm leading-6 text-ink-500">
                  {f.desc}
                </p>
                {f.ready && f.href && (
                  <Link
                    href={f.href}
                    className="mt-4 text-sm font-medium text-brand-600 hover:text-brand-700"
                  >
                    立即使用 →
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust */}
      <section className="border-t border-ink-100 bg-white py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-2xl bg-brand-950 px-8 py-10 text-white sm:px-12 sm:py-12">
            <h2 className="text-xl font-bold sm:text-2xl">
              我们对数据诚实：每条赛事信息都带着「核实状态」
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-7 text-brand-100">
              赛事库现收录 {competitions.length} 项：{competitions.filter((c) => c.tier !== "basic").length} 项深度精核档案
              （参赛条款对照公开章程逐条录入）+ {competitions.filter((c) => c.tier === "basic").length} 项中国高等教育学会竞赛目录基础档案。
              我们不编造未核实的报名时间与主办方信息——未核验字段会明确标记「目录在册 · 官网待核」，
              后续版本将逐条核验官方来源并上线带原文出处的 AI 分析。
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/competitions"
                className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-brand-900 transition-colors hover:bg-brand-50"
              >
                浏览全部赛事
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
