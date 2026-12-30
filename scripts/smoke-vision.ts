// Vision model availability smoke (server-side only script).
// Usage: npx tsx scripts/smoke-vision.ts <imagePath> [model]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

async function main() {
  const envPath = resolve(process.cwd(), ".env.local");
  const raw = readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const i = line.indexOf("=");
    if (i > 0) {
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      if (k && v && !process.env[k]) process.env[k] = v;
    }
  }

  const imgPath = process.argv[2];
  const model = process.argv[3] ?? "qwen-vl-max";
  if (!imgPath) {
    console.log("usage: npx tsx scripts/smoke-vision.ts <imagePath> [model]");
    process.exitCode = 1;
    return;
  }

  const buf = readFileSync(imgPath);
  const ext = imgPath.toLowerCase().endsWith(".png") ? "png" : "jpeg";
  const dataUrl = `data:image/${ext};base64,${buf.toString("base64")}`;

  const { chatJson } = await import("../src/lib/llm/dashscope");
  const result = await chatJson<{ text: string }>(
    [
      {
        role: "system",
        content: 'Transcribe ALL visible Chinese text in the image. Return ONLY JSON: {"text":"..."}',
      },
      {
        role: "user",
        content: [{ type: "text", text: "Transcribe all text in this image." }, { type: "image_url", image_url: { url: dataUrl } }],
      },
    ],
    { model, maxTokens: 512 }
  );

  if (result.ok) {
    console.log("VISION PASS model=" + result.usage.model + " http=200 latencyMs=" + result.usage.latencyMs +
      " in=" + result.usage.inputTokens + " out=" + result.usage.outputTokens);
    console.log("transcribed:", JSON.stringify(result.data).slice(0, 300));
  } else {
    console.log("VISION FAIL model=" + model + " latencyMs=" + result.usage.latencyMs + " error=" + result.usage.errorMessage);
    process.exitCode = 1;
  }
}

main();
