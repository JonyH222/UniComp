import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Phase A 起：切换为标准服务端模式（API Routes 承载 AI 调用，密钥仅在服务端环境变量）
  // 如需回退纯静态导出，恢复 output:"export" 并删除 /api 目录即可
  // 发布线上演示版时设 NEXT_OUTPUT=export（配合临时移出 /api 路由）
  ...(process.env.NEXT_OUTPUT === "export" ? { output: "export" as const } : {}),
  trailingSlash: true,
  // 文件提取链（PDF/Word/图片）只在服务端 API Route 运行，含原生二进制与 non-ecmascript 资源，
  // 不能让 Turbopack 打进 bundle——交给 Node 运行时直接加载
  serverExternalPackages: ["unpdf", "@napi-rs/canvas", "mammoth", "pdfjs-dist"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
