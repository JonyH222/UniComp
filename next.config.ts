import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Phase A 起：切换为标准服务端模式（API Routes 承载 AI 调用，密钥仅在服务端环境变量）
  // 如需回退纯静态导出，恢复 output:"export" 并删除 /api 目录即可
  trailingSlash: true,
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
