// DashScope（通义千问）服务端客户端 — Phase A
//
// 安全约定：
//   1. 本模块只能在服务端（API Route / server component）导入，禁止出现在客户端组件；
//   2. 密钥只读 process.env.DASHSCOPE_API_KEY，绝不写入任何 NEXT_PUBLIC_ 变量、
//      响应体、日志或客户端可见的产物；
//   3. 未配置密钥时返回明确错误（供 /api/health 报告），不静默降级成假 AI；
//   4. 响应日志只记录模型名、用量、耗时、状态——不记录 prompt 内容（可能含用户档案）。

export interface LlmUsage {
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
  status: "ok" | "error";
  errorMessage?: string;
}

/** 多模态内容片段（图片仅支持 data URL，服务端→DashScope 单向使用） */
export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

interface DashScopeResponse {
  choices?: Array<{ message?: { content?: string } }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; code?: string };
}

const BASE_URL = "https://dashscope.aliyuncs.com/compatible-mode/v1";
const TIMEOUT_MS = 60_000;
const MAX_RETRIES = 1;

function getApiKey(): string | null {
  const key = process.env.DASHSCOPE_API_KEY;
  return key && key.trim().length > 0 ? key.trim() : null;
}

export function isConfigured(): boolean {
  return getApiKey() !== null;
}

/**
 * 调用通义千问（OpenAI 兼容模式）。
 * 只做一次透明重试（网络错误/5xx/429），其余错误直接返回。
 */
export async function chat(
  messages: ChatMessage[],
  options: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    /** 传 response_format json_object 时模型返回 JSON 文本 */
    jsonMode?: boolean;
  } = {}
): Promise<{ ok: true; content: string; usage: LlmUsage } | { ok: false; usage: LlmUsage }> {
  const apiKey = getApiKey();
  const model = options.model ?? "qwen-max";
  const start = Date.now();

  if (!apiKey) {
    return {
      ok: false,
      usage: {
        model,
        inputTokens: null,
        outputTokens: null,
        latencyMs: 0,
        status: "error",
        errorMessage: "DASHSCOPE_API_KEY 未配置（请填入 .env.local，仅本人操作）",
      },
    };
  }

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      const res = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: options.temperature ?? 0.3,
          max_tokens: options.maxTokens ?? 1500,
          ...(options.jsonMode ? { response_format: { type: "json_object" } } : {}),
        }),
      });
      clearTimeout(timer);

      const data = (await res.json()) as DashScopeResponse;

      if (!res.ok || data.error) {
        const msg = data.error?.message ?? `HTTP ${res.status}`;
        const retryable = res.status >= 500 || res.status === 429;
        if (retryable && attempt < MAX_RETRIES) continue;
        return {
          ok: false,
          usage: {
            model,
            inputTokens: data.usage?.prompt_tokens ?? null,
            outputTokens: data.usage?.completion_tokens ?? null,
            latencyMs: Date.now() - start,
            status: "error",
            errorMessage: msg,
          },
        };
      }

      const content = data.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.length === 0) {
        if (attempt < MAX_RETRIES) continue;
        return {
          ok: false,
          usage: {
            model,
            inputTokens: data.usage?.prompt_tokens ?? null,
            outputTokens: data.usage?.completion_tokens ?? null,
            latencyMs: Date.now() - start,
            status: "error",
            errorMessage: "模型返回了空内容",
          },
        };
      }

      return {
        ok: true,
        content,
        usage: {
          model,
          inputTokens: data.usage?.prompt_tokens ?? null,
          outputTokens: data.usage?.completion_tokens ?? null,
          latencyMs: Date.now() - start,
          status: "ok",
        },
      };
    } catch (e) {
      if (attempt < MAX_RETRIES) continue;
      return {
        ok: false,
        usage: {
          model,
          inputTokens: null,
          outputTokens: null,
          latencyMs: Date.now() - start,
          status: "error",
          errorMessage: e instanceof Error ? e.message : String(e),
        },
      };
    }
  }

  return {
    ok: false,
    usage: {
      model,
      inputTokens: null,
      outputTokens: null,
      latencyMs: Date.now() - start,
      status: "error",
      errorMessage: "unreachable",
    },
  };
}

/** jsonMode 辅助：调用并解析 JSON；解析失败返回错误（不返回编造数据） */
export async function chatJson<T>(
  messages: ChatMessage[],
  options: Parameters<typeof chat>[1] = {}
): Promise<{ ok: true; data: T; usage: LlmUsage } | { ok: false; usage: LlmUsage }> {
  const r = await chat(messages, { ...options, jsonMode: true });
  if (!r.ok) return { ok: false, usage: r.usage };
  try {
    return { ok: true, data: JSON.parse(r.content) as T, usage: r.usage };
  } catch {
    return {
      ok: false,
      usage: {
        ...r.usage,
        status: "error",
        errorMessage: "模型输出不是合法 JSON（已放弃，不使用编造内容）",
      },
    };
  }
}
