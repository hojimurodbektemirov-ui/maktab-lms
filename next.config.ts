import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Har bir sahifa foydalanuvchiga bog'liq (sessiya, rol), shuning uchun
  // klassik dinamik render ishlatiladi.
  cacheComponents: false,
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
