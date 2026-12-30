import { NextResponse } from "next/server";
import { isConfigured, type LlmUsage } from "@/lib/llm/dashscope";

// GET /api/health —— 服务端与 AI 通道状态
// 安全：只报告密钥"是否已配置"与模型名，绝不回显密钥值或任何环境变量内容。
export async function GET() {
  const configured = isConfigured();
  return NextResponse.json({
    status: "ok",
    server: "next-server",
    ai: {
      provider: "dashscope (qwen)",
      configured,
      note: configured
        ? "DASHSCOPE_API_KEY 已在服务端环境变量中配置"
        : "DASHSCOPE_API_KEY 未配置：请在 .env.local 填入（仅本人操作，不进聊天/仓库）",
    },
    time: new Date().toISOString(),
  } satisfies { status: string; server: string; ai: { provider: string; configured: boolean; note: string }; time: string });
}

// 保留给后续阶段统一记录用量（TypeScript 引用避免未用告警）
export type { LlmUsage };
