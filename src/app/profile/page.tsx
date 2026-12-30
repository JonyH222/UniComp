"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { categories, competitions } from "@/data/competitions";
import { loadProfile, saveProfile, clearProfile } from "@/lib/profile";
import type { Grade } from "@/lib/recommend";

const grades: Grade[] = ["大一", "大二", "大三", "大四", "研究生"];

export default function ProfilePage() {
  const [school, setSchool] = useState("");
  const [college, setCollege] = useState("");
  const [major, setMajor] = useState("");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "saved" | "loadError">("idle");
  const [storageError, setStorageError] = useState<string | null>(null);

  // 进入页面时恢复本地档案
  useEffect(() => {
    const { profile, error } = loadProfile();
    if (profile) {
      setSchool(profile.school);
      setCollege(profile.college);
      setMajor(profile.major);
      setGrade(profile.grade);
      setInterests(profile.interests);
    }
    if (error) {
      setStorageError(error);
      setStatus("loadError");
    }
  }, []);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!school.trim()) e.school = "请填写学校名称";
    else if (school.trim().length > 30) e.school = "学校名称过长（≤30 字）";
    if (!college.trim()) e.college = "请填写学院名称";
    else if (college.trim().length > 30) e.college = "学院名称过长（≤30 字）";
    if (!major.trim()) e.major = "请填写专业名称";
    else if (major.trim().length > 30) e.major = "专业名称过长（≤30 字）";
    if (!grade) e.grade = "请选择年级";
    if (interests.length === 0) e.interests = "请至少选择 1 个感兴趣的竞赛方向";
    else if (interests.length > 3) e.interests = "最多选择 3 个方向，聚焦更好";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSave() {
    if (!validate() || !grade) return;
    const r = saveProfile({
      school: school.trim(),
      college: college.trim(),
      major: major.trim(),
      grade,
      interests,
    });
    if (!r.ok) {
      setStorageError(r.error);
      return;
    }
    setStorageError(null);
    setStatus("saved");
  }

  function handleClear() {
    const r = clearProfile();
    setStorageError(r.ok ? null : r.error);
    setSchool("");
    setCollege("");
    setMajor("");
    setGrade(null);
    setInterests([]);
    setStatus("idle");
  }

  const inputCls = (k: string) =>
    `w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm outline-none transition placeholder:text-ink-400 focus:ring-4 ${
      errors[k]
        ? "border-red-300 focus:border-red-400 focus:ring-red-100"
        : "border-ink-200 focus:border-brand-400 focus:ring-brand-100"
    }`;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl">
        我的参赛档案
      </h1>
      <p className="mt-2 text-sm leading-6 text-ink-500">
        档案用于生成个性化赛事推荐。信息只用于本产品的推荐计算，不用于其他用途。
      </p>

      {/* 本地模式说明 */}
      <div className="mt-6 flex items-start gap-2 rounded-lg border border-brand-100 bg-brand-50 px-4 py-3 text-xs leading-5 text-brand-800">
        <span className="mt-0.5">ℹ️</span>
        <span>
          <strong>当前为本地存储模式</strong>：档案保存在当前浏览器中，刷新后自动恢复；
          换设备或换浏览器数据不跟随，也<strong>不代表云端同步</strong>
          。云端账号同步将在后续版本接入。
        </span>
      </div>

      {storageError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs leading-5 text-red-700">
          ⚠️ {storageError}
        </div>
      )}

      <div className="mt-8 space-y-6">
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="school" className="mb-1.5 block text-sm font-medium text-ink-800">
              学校 <span className="text-red-500">*</span>
            </label>
            <input
              id="school"
              className={inputCls("school")}
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="如：山东大学"
            />
            {errors.school && (
              <p className="mt-1.5 text-xs text-red-600">{errors.school}</p>
            )}
          </div>
          <div>
            <label htmlFor="college" className="mb-1.5 block text-sm font-medium text-ink-800">
              学院 <span className="text-red-500">*</span>
            </label>
            <input
              id="college"
              className={inputCls("college")}
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="如：计算机科学与技术学院"
            />
            {errors.college && (
              <p className="mt-1.5 text-xs text-red-600">{errors.college}</p>
            )}
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <label htmlFor="major" className="mb-1.5 block text-sm font-medium text-ink-800">
              专业 <span className="text-red-500">*</span>
            </label>
            <input
              id="major"
              className={inputCls("major")}
              value={major}
              onChange={(e) => setMajor(e.target.value)}
              placeholder="如：软件工程"
            />
            {errors.major && (
              <p className="mt-1.5 text-xs text-red-600">{errors.major}</p>
            )}
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-ink-800">
              年级 <span className="text-red-500">*</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {grades.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`rounded-lg border px-3.5 py-2 text-sm font-medium transition ${
                    grade === g
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-ink-200 bg-white text-ink-600 hover:border-brand-300"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            {errors.grade && (
              <p className="mt-1.5 text-xs text-red-600">{errors.grade}</p>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-ink-800">
            感兴趣的竞赛方向 <span className="text-red-500">*</span>
            <span className="ml-2 text-xs font-normal text-ink-400">
              （选 1–3 个；当前收录 {competitions.length} 项赛事，共 {categories.length} 个方向）
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const active = interests.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setInterests((prev) =>
                      active ? prev.filter((x) => x !== cat) : [...prev, cat]
                    )
                  }
                  className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                    active
                      ? "border-brand-600 bg-brand-600 text-white"
                      : "border-ink-200 bg-white text-ink-600 hover:border-brand-300 hover:text-brand-700"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
          {errors.interests && (
            <p className="mt-2 text-xs text-red-600">{errors.interests}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-ink-100 pt-6">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-brand-600 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            保存档案
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="rounded-lg border border-ink-200 px-5 py-2.5 text-sm font-medium text-ink-600 transition-colors hover:border-red-300 hover:text-red-600"
          >
            清除本地档案
          </button>
          {status === "saved" && (
            <span className="text-sm font-medium text-emerald-600">
              已保存到本地 ✓
            </span>
          )}
        </div>

        {status === "saved" && (
          <Link
            href="/recommendations/"
            className="inline-flex items-center gap-2 rounded-lg bg-ink-950 px-5 py-2.5 text-sm font-semibold text-white"
          >
            去看我的推荐 →
          </Link>
        )}
      </div>
    </div>
  );
}
