import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["sql.js", "onnxruntime-node", "sherpa-onnx-node"],
  // Konva's Node entry tries to load the optional "canvas" package; the editor is browser-only.
  webpack: (config) => {
    config.resolve.alias = { ...config.resolve.alias, canvas: false };
    return config;
  },
};

export default nextConfig;
