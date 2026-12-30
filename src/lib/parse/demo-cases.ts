// Phase B 演示实录：2026-12-30 于本机通过真实 DashScope API 调用录制（非模拟数据）。
// 线上静态部署无后端密钥时，/parse 页面展示这些实录；本机 npm run start 仍走真实上传解析。
// 注意：示例通知文本为合成测试内容（虚构赛事名），解析过程与结果均为真实模型输出。
import type { VerifiedField } from "./schema";

export interface DemoUsage { model: string; inputTokens: number | null; outputTokens: number | null; latencyMs: number; status: string }

export interface DemoCase {
  id: string;
  title: string;
  desc: string;
  meta: { fileName: string; kind: string; pageCount: number | null; scanned: boolean; truncated: boolean; sourceChars: number; source: string };
  fields: VerifiedField[];
  sourceText: string;
  usage: Record<string, unknown>;
}

export const DEMO_CAPTURED_AT = "2026-12-30";

export const DEMO_CASES: DemoCase[] = [
  {
    "id": "text-pdf",
    "title": "文本层 PDF",
    "desc": "unpdf 本地提取 → qwen-max 结构化",
    "meta": {
      "fileName": "notice_cn.pdf",
      "kind": "pdf",
      "pageCount": 1,
      "scanned": false,
      "truncated": false,
      "sourceChars": 328,
      "source": "text-layer"
    },
    "fields": [
      {
        "key": "name",
        "status": "ok",
        "value": "第七届全国大学生数字创意设计大赛",
        "evidence": "关于举办2026年第七届全国大学生数字创意设计大赛的通知"
      },
      {
        "key": "organizer",
        "status": "ok",
        "value": "中国设计工业协会",
        "evidence": "中国设计工业协会"
      },
      {
        "key": "level",
        "status": "ok",
        "value": "国家级B类学科竞赛",
        "evidence": "本赛事为国家级B类学科竞赛。"
      },
      {
        "key": "registration",
        "status": "ok",
        "value": "2026年4月10日9:00至2026年5月20日17:00",
        "evidence": "一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不"
      },
      {
        "key": "eligibility",
        "status": "ok",
        "value": "全日制在校本科生、专科生及研究生以团队形式参赛",
        "evidence": "二、参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，"
      },
      {
        "key": "materials",
        "status": "ok",
        "value": "参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员信息",
        "evidence": "三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成"
      },
      {
        "key": "awards",
        "status": "ok",
        "value": "一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖",
        "evidence": "四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖。"
      }
    ],
    "sourceText": "关于举办2026年第七届全国大学生数字创意设计大赛的通知\n各普通高等学校：\n为提升大学生数字创新与设计能力，经教育部高等教育司批准，中国设计工业协会\n全国大学生数字创意设计大赛。本赛事为国家级B类学科竞赛。\n一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不\n二、参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，\n每名队员只能加入一个团队，指导教师不超过2人。\n三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成\n四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，\n另设优秀指导教师奖和最佳组织奖。\n中国设计工业协会\n2026年3月2日",
    "usage": {
      "structure": [
        {
          "model": "qwen-max",
          "inputTokens": 472,
          "outputTokens": 374,
          "latencyMs": 8057,
          "status": "ok"
        }
      ]
    }
  },
  {
    "id": "docx",
    "title": "Word 文档",
    "desc": "mammoth 本地提取 → qwen-max 结构化",
    "meta": {
      "fileName": "notice.docx",
      "kind": "docx",
      "pageCount": null,
      "scanned": false,
      "truncated": false,
      "sourceChars": 363,
      "source": "docx"
    },
    "fields": [
      {
        "key": "name",
        "status": "ok",
        "value": "2026年第七届全国大学生数字创意设计大赛",
        "evidence": "关于举办2026年第七届全国大学生数字创意设计大赛的通知"
      },
      {
        "key": "organizer",
        "status": "ok",
        "value": "中国设计工业协会",
        "evidence": "中国设计工业协会主办第七届全国大学生数字创意设计大赛。"
      },
      {
        "key": "level",
        "status": "ok",
        "value": "国家级B类学科竞赛",
        "evidence": "本赛事为国家级B类学科竞赛。"
      },
      {
        "key": "registration",
        "status": "ok",
        "value": "2026年4月10日9:00至2026年5月20日17:00",
        "evidence": "一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不予受理。"
      },
      {
        "key": "eligibility",
        "status": "ok",
        "value": "全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，每名队员只能加入一个团队，指导教师不超过2人",
        "evidence": "二、参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，每名队员只能加入一个团队，指导教师不超过2人。"
      },
      {
        "key": "materials",
        "status": "ok",
        "value": "参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件",
        "evidence": "三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。"
      },
      {
        "key": "awards",
        "status": "ok",
        "value": "设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖",
        "evidence": "四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖。"
      }
    ],
    "sourceText": "关于举办2026年第七届全国大学生数字创意设计大赛的通知\n\n各普通高等学校：\n\n为提升大学生数字创新与设计能力，经教育部高等教育司批准，中国设计工业协会主办第七届\n\n全国大学生数字创意设计大赛。本赛事为国家级B类学科竞赛。\n\n一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不予受理。\n\n二、参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，\n\n每名队员只能加入一个团队，指导教师不超过2人。\n\n三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。\n\n四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，\n\n另设优秀指导教师奖和最佳组织奖。\n\n中国设计工业协会\n\n2026年3月2日",
    "usage": {
      "structure": [
        {
          "model": "qwen-max",
          "inputTokens": 486,
          "outputTokens": 444,
          "latencyMs": 9432,
          "status": "ok"
        }
      ]
    }
  },
  {
    "id": "scanned",
    "title": "扫描版 PDF",
    "desc": "页面渲染 → qwen3-vl-plus OCR → qwen-max 结构化",
    "meta": {
      "fileName": "notice_scanned.pdf",
      "kind": "pdf",
      "pageCount": 1,
      "scanned": true,
      "truncated": false,
      "sourceChars": 368,
      "source": "ocr"
    },
    "fields": [
      {
        "key": "name",
        "status": "ok",
        "value": "第七届全国大学生数字创意设计大赛",
        "evidence": "中国设计工业协会主办第七届全国大学生数字创意设计大赛。"
      },
      {
        "key": "organizer",
        "status": "ok",
        "value": "中国设计工业协会",
        "evidence": "中国设计工业协会主办第七届全国大学生数字创意设计大赛。"
      },
      {
        "key": "level",
        "status": "ok",
        "value": "国家级B类学科竞赛",
        "evidence": "本赛事为国家级B类学科竞赛。"
      },
      {
        "key": "registration",
        "status": "ok",
        "value": "2026年4月10日9:00至2026年5月20日17:00",
        "evidence": "报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不予受理。"
      },
      {
        "key": "eligibility",
        "status": "ok",
        "value": "全日制在校本科生、专科生及研究生均可组队参赛，每队2至5人",
        "evidence": "参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，每名队员只能加入一个团队，指导教师不超过2人。"
      },
      {
        "key": "materials",
        "status": "ok",
        "value": "参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件",
        "evidence": "提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。"
      },
      {
        "key": "awards",
        "status": "ok",
        "value": "设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖",
        "evidence": "奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖。"
      }
    ],
    "sourceText": "【第1页（扫描件）】\n关于举办2026年第七届全国大学生数字创意设计大赛的通知\n各普通高等学校：\n为提升大学生数字创新与设计能力，经教育部高等教育司批准，\n中国设计工业协会主办第七届\n全国大学生数字创意设计大赛。本赛事为国家级B类学科竞赛。\n一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期\n系统自动关闭，不予受理。\n二、参赛资格：全日制在校本科生、专科生及研究生均可报名，\n以团队形式参赛，每队2至5人，\n每名队员只能加入一个团队，指导教师不超过2人。\n三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设\n计说明书、团队成员学生证扫描件。\n四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发\n证书及奖金，\n另设优秀指导教师奖和最佳组织奖。\n中国设计工业协会\n2026年3月2日",
    "usage": {
      "ocr": [
        {
          "model": "qwen3-vl-plus",
          "inputTokens": 2062,
          "outputTokens": 254,
          "latencyMs": 6250,
          "status": "ok"
        }
      ],
      "structure": [
        {
          "model": "qwen-max",
          "inputTokens": 500,
          "outputTokens": 412,
          "latencyMs": 10279,
          "status": "ok"
        }
      ]
    }
  },
  {
    "id": "image",
    "title": "通知截图（PNG）",
    "desc": "整图 OCR → qwen3-vl-plus → qwen-max 结构化",
    "meta": {
      "fileName": "notice_render.png",
      "kind": "image",
      "pageCount": null,
      "scanned": false,
      "truncated": false,
      "sourceChars": 364,
      "source": "ocr"
    },
    "fields": [
      {
        "key": "name",
        "status": "ok",
        "value": "第七届全国大学生数字创意设计大赛",
        "evidence": "中国设计工业协会主办第七届全国大学生数字创意设计大赛。"
      },
      {
        "key": "organizer",
        "status": "ok",
        "value": "中国设计工业协会",
        "evidence": "中国设计工业协会主办第七届全国大学生数字创意设计大赛。"
      },
      {
        "key": "level",
        "status": "ok",
        "value": "国家级B类学科竞赛",
        "evidence": "本赛事为国家级B类学科竞赛。"
      },
      {
        "key": "registration",
        "status": "ok",
        "value": "2026年4月10日9:00至2026年5月20日17:00",
        "evidence": "报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期系统自动关闭，不予受理。"
      },
      {
        "key": "eligibility",
        "status": "ok",
        "value": "全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，每名队员只能加入一个团队，指导教师不超过2人。",
        "evidence": "参赛资格：全日制在校本科生、专科生及研究生均可报名，以团队形式参赛，每队2至5人，每名队员只能加入一个团队，指导教师不超过2人。"
      },
      {
        "key": "materials",
        "status": "ok",
        "value": "参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。",
        "evidence": "提交材料：参赛作品源文件（PSD或AI格式）、800字以内设计说明书、团队成员学生证扫描件。"
      },
      {
        "key": "awards",
        "status": "ok",
        "value": "设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖。",
        "evidence": "奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发证书及奖金，另设优秀指导教师奖和最佳组织奖。"
      }
    ],
    "sourceText": "【上传图片】\n关于举办2026年第七届全国大学生数字创意设计大赛的通知\n各普通高等学校：\n为提升大学生数字创新与设计能力，经教育部高等教育司批准，\n中国设计工业协会主办第七届\n全国大学生数字创意设计大赛。本赛事为国家级B类学科竞赛。\n一、报名时间：2026年4月10日9:00至2026年5月20日17:00，逾期\n系统自动关闭，不予受理。\n二、参赛资格：全日制在校本科生、专科生及研究生均可报名，\n以团队形式参赛，每队2至5人，\n每名队员只能加入一个团队，指导教师不超过2人。\n三、提交材料：参赛作品源文件（PSD或AI格式）、800字以内设\n计说明书、团队成员学生证扫描件。\n四、奖项设置：设一等奖10名、二等奖30名、三等奖60名，颁发\n证书及奖金，\n另设优秀指导教师奖和最佳组织奖。\n中国设计工业协会\n2026年3月2日",
    "usage": {
      "ocr": [
        {
          "model": "qwen3-vl-plus",
          "inputTokens": 1160,
          "outputTokens": 254,
          "latencyMs": 5541,
          "status": "ok"
        }
      ],
      "structure": [
        {
          "model": "qwen-max",
          "inputTokens": 495,
          "outputTokens": 432,
          "latencyMs": 8778,
          "status": "ok"
        }
      ]
    }
  },
  {
    "id": "partial",
    "title": "信息不全的通知（负向验证）",
    "desc": "原文缺字段 → 如实标记未提及，零编造",
    "meta": {
      "fileName": "notice_partial.docx",
      "kind": "docx",
      "pageCount": null,
      "scanned": false,
      "truncated": false,
      "sourceChars": 83,
      "source": "docx"
    },
    "fields": [
      {
        "key": "name",
        "status": "ok",
        "value": "2026年校园程序设计挑战赛",
        "evidence": "关于举办2026年校园程序设计挑战赛的通知"
      },
      {
        "key": "organizer",
        "status": "missing",
        "value": null,
        "evidence": null
      },
      {
        "key": "level",
        "status": "missing",
        "value": null,
        "evidence": null
      },
      {
        "key": "registration",
        "status": "ok",
        "value": "2026年9月1日至9月15日",
        "evidence": "报名时间：2026年9月1日至9月15日。"
      },
      {
        "key": "eligibility",
        "status": "ok",
        "value": "本校在读本科生，个人参赛",
        "evidence": "参赛资格：本校在读本科生，个人参赛。"
      },
      {
        "key": "materials",
        "status": "ok",
        "value": "源代码压缩包与实验报告",
        "evidence": "提交材料：源代码压缩包与实验报告。"
      },
      {
        "key": "awards",
        "status": "missing",
        "value": null,
        "evidence": null
      }
    ],
    "sourceText": "关于举办2026年校园程序设计挑战赛的通知\n\n报名时间：2026年9月1日至9月15日。\n\n参赛资格：本校在读本科生，个人参赛。\n\n提交材料：源代码压缩包与实验报告。",
    "usage": {
      "structure": [
        {
          "model": "qwen-max",
          "inputTokens": 314,
          "outputTokens": 203,
          "latencyMs": 6375,
          "status": "ok"
        }
      ]
    }
  }
];
