import Link from "next/link";
import { notFound } from "next/navigation";
import { competitions, getCompetition } from "@/data/competitions";
import VerifyBadge from "@/components/verify-badge";

export function generateStaticParams() {
  return competitions.map((c) => ({ id: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const c = getCompetition(id);
  return { title: c ? c.name : "赛事不存在" };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] gap-4 border-b border-ink-100 py-4 text-sm sm:grid-cols-[140px_1fr]">
      <dt className="font-medium text-ink-500">{label}</dt>
      <dd className="text-ink-900">{children}</dd>
    </div>
  );
}

export default async function CompetitionDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const c = getCompetition(id);
  if (!c) notFound();

  const statusText: Record<string, string> = {
    official_verified: "已核实——官方来源与关键信息已逐条核验",
    pending: "待核实——收录于权威目录，关键条款尚未对照当年官方通知逐条核验",
    outdated: "已过期——本届赛程结束，等待下届信息更新",
    unverified: "未能核实——请勿直接作为参赛依据",
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link
        href="/competitions"
        className="text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        ← 返回赛事大厅
      </Link>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="rounded-md bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700">
          {c.category}
        </span>
        <span className="rounded-md bg-ink-50 px-2.5 py-1 text-xs font-medium text-ink-600">
          {c.level}
        </span>
        <span
          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
            c.tier === "basic"
              ? "bg-ink-50 text-ink-600"
              : "bg-emerald-50 text-emerald-700"
          }`}
        >
          {c.tier === "basic" ? "目录基础档案" : "深度精核档案"}
        </span>
        <VerifyBadge status={c.verifyStatus} />
      </div>

      <h1 className="mt-4 text-2xl font-bold leading-snug tracking-tight text-ink-950 sm:text-3xl">
        {c.name}
      </h1>
      <p className="mt-4 text-base leading-8 text-ink-700">{c.intro}</p>

      {/* 核验状态说明 */}
      {c.verifyStatus !== "official_verified" && (
        <div className="mt-8 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 text-lg">⚠️</span>
            <div className="text-sm leading-6 text-amber-800">
              <span className="font-semibold">信息核验状态：{statusText[c.verifyStatus]}。</span>
              报名时间、组别限制、参赛资格等关键条款，
              <span className="font-semibold">请务必以主办方最新官方通知及你所在学校教务处公告为准</span>
              。UniComp 后续版本将上线 AI 通知解析，把官方文件自动拆解成结构化要点。
            </div>
          </div>
        </div>
      )}

      <dl className="mt-8 rounded-xl border border-ink-100 bg-white px-5 shadow-sm sm:px-7">
        <Row label="主办方">
          {c.organizer ?? (
            <span className="text-ink-400">待核实（详见来源目录原文）</span>
          )}
        </Row>
        <Row label="参赛对象">
          {c.participation ? (
            <div>
              <span>{c.participation.text}</span>
              <div className="mt-1 text-xs text-ink-400">
                依据：{c.participation.source}
              </div>
            </div>
          ) : (
            <span className="text-ink-400">待核实（以官方通知为准）</span>
          )}
        </Row>
        <Row label="参赛条件">
          {c.conditions.length > 0 ? (
            <ul className="space-y-1.5">
              {c.conditions.map((k) => (
                <li key={k.label} className="flex flex-wrap items-baseline gap-2">
                  <span className="rounded bg-brand-50 px-1.5 py-0.5 text-xs text-brand-700">
                    {k.label}
                  </span>
                  <span>{k.value}</span>
                  <span className="text-xs text-ink-400">依据：{k.source}</span>
                </li>
              ))}
            </ul>
          ) : (
            <span className="text-ink-400">
              结构化条件待核实——报名前请对照官方通知确认组队、年级与专业限制
            </span>
          )}
        </Row>
        <Row label="适合专业">
          <div className="flex flex-wrap gap-1.5">
            {c.suitableMajors.map((m) => (
              <span
                key={m}
                className="rounded bg-ink-50 px-2 py-0.5 text-xs text-ink-700"
              >
                {m}
              </span>
            ))}
          </div>
        </Row>
        <Row label="跨专业参与">
          {c.crossDiscipline ? (
            <span className="font-medium text-emerald-700">
              适合跨专业组队参加
            </span>
          ) : (
            <span className="text-ink-600">主要面向对口专业学生</span>
          )}
        </Row>
        <Row label="最近届次备注">
          {c.editionNote ?? (
            <span className="text-ink-400">暂无已核实的赛程信息</span>
          )}
        </Row>
        <Row label="官方网站">
          {c.officialUrl ? (
            <a
              href={c.officialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-brand-600 hover:text-brand-700"
            >
              {c.officialUrl} ↗
            </a>
          ) : (
            <span className="text-ink-400">目录页未附链接，待核实</span>
          )}
          <div className="mt-1 text-xs text-ink-400">
            {c.officialUrl
              ? c.officialUrlNote ?? "链接来自中国高等教育学会竞赛目录所载官网地址，可达性已检测；以站点实际内容为准"
              : null}
          </div>
        </Row>
        <Row label="数据来源">
          <a
            href={c.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand-600 hover:text-brand-700"
          >
            {c.sourceLabel} ↗
          </a>
        </Row>
        <Row label="核验状态">
          <span className="text-ink-700">{statusText[c.verifyStatus]}</span>
        </Row>
      </dl>

      <div className="mt-10 rounded-xl border border-ink-100 bg-ink-50/60 p-6">
        <h2 className="font-semibold text-ink-950">下一步</h2>
        <p className="mt-2 text-sm leading-6 text-ink-600">
          在 UniComp 的完整流程里：建档 → 推荐 → 上传赛事通知解析 →
          资格评估 → 生成备赛计划 → 工作台跟进。当前 V0.2 正在开放用户建档与个性化推荐。
        </p>
        <Link
          href="/competitions"
          className="mt-4 inline-block rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          继续浏览其他赛事
        </Link>
      </div>
    </div>
  );
}
