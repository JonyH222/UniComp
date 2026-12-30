import { NextResponse } from "next/server";
import { isConfigured, chatJson, type LlmUsage } from "@/lib/llm/dashscope";

// GET /api/health/            —— 服务端与 AI 通道状态
// GET /api/health/?smoke=1    —— 真实调用一次 qwen-max（仅验证通道，返回安全脱敏信息）
// 安全：绝不回显密钥、请求头或 prompt 内容；usage 只含模型名/token 数/耗时/状态。
export async function GET(request: Request) {
  const configured = isConfigured();
  const url = new URL(request.url);

  if (url.searchParams.get("smoke") === "1") {
    if (!configured) {
      return NextResponse.json({ status: "error", reason: "key-not-configured" });
    }
    const r = await chatJson<{ status?: string; message?: string }>(
      [
        {
          role: "system",
          content: "你是连通性测试。只输出一个 JSON 对象，不要输出其他任何内容。",
        },
        {
          role: "user",
          content: '请返回 JSON：{"status":"ok","message":"DashScope connected"}',
        },
      ],
      { maxTokens: 60, temperature: 0 }
    );
    // 只回传脱敏信息：模型、耗时、token、成败、模型返回的消息文本
    return NextResponse.json({
      ok: r.ok,
      usage: r.usage, // {model, inputTokens, outputTokens, latencyMs, status, errorMessage?}
      parsed: r.ok ? r.data : null, // 验证 chatJson 解析成功
    });
  }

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

export type { LlmUsage };
