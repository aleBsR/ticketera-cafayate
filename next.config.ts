import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Comportamiento clasico: las paginas que leen la base o la sesion son
  // dinamicas (no se cachean en build). Mas simple para este proyecto.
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
