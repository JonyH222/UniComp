import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// 单测全部 mock fetch —— 不烧钱、不依赖网络、CI 可重复。
// 真实调用冒烟由 /api/health + 手动触发一次完成（见阶段验收）。

const validResponse = {
  ok: true,
  json: async () => ({
    choices: [{ message: { content: '{"answer":"ok"}' } }],
    usage: { prompt_tokens: 10, completion_tokens: 5 },
  }),
};

describe("dashscope chat()", () => {
  it("未配置密钥：返回错误且不发起网络请求", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    delete process.env.DASHSCOPE_API_KEY;
    const { chat } = await import("./dashscope");
    const r = await chat([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.usage.errorMessage).toContain("未配置");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("已配置密钥：正常调用并返回内容与用量", async () => {
    process.env.DASHSCOPE_API_KEY = "test-key-123";
    const fetchMock = vi.fn(async () => validResponse);
    vi.stubGlobal("fetch", fetchMock);
    const { chat } = await import("./dashscope");
    const r = await chat([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.content).toBe('{"answer":"ok"}');
      expect(r.usage.model).toBe("qwen-max");
      expect(r.usage.inputTokens).toBe(10);
      expect(r.usage.status).toBe("ok");
    }
    // 授权头携带密钥
    const call = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(call[1].headers).toMatchObject({ Authorization: "Bearer test-key-123" });
  });

  it("5xx 触发一次透明重试后成功", async () => {
    process.env.DASHSCOPE_API_KEY = "test-key-123";
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls++;
        if (calls === 1) {
          return {
            ok: false,
            status: 503,
            json: async () => ({ error: { message: "server busy" } }),
          };
        }
        return validResponse;
      })
    );
    const { chat } = await import("./dashscope");
    const r = await chat([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(true);
    expect(calls).toBe(2);
  });

  it("4xx 错误不重试直接返回错误信息", async () => {
    process.env.DASHSCOPE_API_KEY = "bad-key";
    let calls = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        calls++;
        return {
          ok: false,
          status: 401,
          json: async () => ({ error: { message: "InvalidApiKey" } }),
        };
      })
    );
    const { chat } = await import("./dashscope");
    const r = await chat([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.usage.errorMessage).toContain("InvalidApiKey");
    }
    expect(calls).toBe(1);
  });
});

describe("dashscope chatJson()", () => {
  it("合法 JSON 解析成功", async () => {
    process.env.DASHSCOPE_API_KEY = "test-key-123";
    vi.stubGlobal("fetch", vi.fn(async () => validResponse));
    const { chatJson } = await import("./dashscope");
    const r = await chatJson<{ answer: string }>([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data).toEqual({ answer: "ok" });
    }
  });

  it("非合法 JSON：返回错误，绝不返回编造数据", async () => {
    process.env.DASHSCOPE_API_KEY = "test-key-123";
    const bad = {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: "这不是JSON" } }],
        usage: { prompt_tokens: 3, completion_tokens: 4 },
      }),
    };
    vi.stubGlobal("fetch", vi.fn(async () => bad));
    const { chatJson } = await import("./dashscope");
    const r = await chatJson<{ answer: string }>([{ role: "user", content: "hi" }]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.usage.errorMessage).toContain("JSON");
    }
  });
});
