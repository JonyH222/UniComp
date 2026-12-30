// Phase A smoke test: real DashScope qwen-max call (server-side only script).
// Usage: npx tsx scripts/smoke-dashscope.ts
// Safety: reads .env.local itself; prints no key / no Authorization header.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

async function main() {
  const model = process.argv[2] ?? "qwen-max";
  const envPath = resolve(process.cwd(), ".env.local");
  if (existsSync(envPath)) {
    for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
      const i = line.indexOf("=");
      if (i > 0 && !line.trimStart().startsWith("#")) {
        const k = line.slice(0, i).trim();
        const v = line.slice(i + 1).trim();
        if (k && v && !process.env[k]) process.env[k] = v;
      }
    }
  }

  // Record real HTTP status only (no headers/body logged).
  let httpStatus = 0;
  const origFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await origFetch(input as never, init);
    httpStatus = res.status;
    return res;
  }) as typeof fetch;

  const { chatJson } = await import("../src/lib/llm/dashscope");

  const result = await chatJson<{ status: string; message: string }>(
    [
      {
        role: "system",
        content:
          'You are a connectivity test assistant. Return ONLY this JSON object: {"status":"ok","message":"DashScope connected"}',
      },
      { role: "user", content: "Return the JSON above." },
    ],
    { model, maxTokens: 64, temperature: 0 }
  );

  if (result.ok) {
    console.log("SMOKE PASS");
    console.log("httpStatus:", httpStatus);
    console.log("model:", result.usage.model);
    console.log("latencyMs:", result.usage.latencyMs);
    console.log("inputTokens:", result.usage.inputTokens);
    console.log("outputTokens:", result.usage.outputTokens);
    console.log("parsed data:", JSON.stringify(result.data));
  } else {
    console.log("SMOKE FAIL");
    console.log("httpStatus:", httpStatus || "n/a");
    console.log("model:", result.usage.model);
    console.log("latencyMs:", result.usage.latencyMs);
    console.log("error:", result.usage.errorMessage);
    process.exitCode = 1;
  }
}

main();
