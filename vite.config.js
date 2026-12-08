import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const publicDir = fileURLToPath(new URL("./public", import.meta.url));

export default defineConfig({
  base: "/",
  plugins: [react()],
  server: {
    port: 3000,
    open: true,
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.{test,spec}.{js,jsx}"],
    // Images imported by their public path ("/PCL_Logo.png") do not resolve in
    // tests on Windows, so point them at the real files in public/
    alias: [
      {
        find: /^\/(PCL_Logo\.png|brand\/.+)$/,
        replacement: `${publicDir}/$1`,
      },
    ],
    // The 300-random-auction bid limit check needs more than the default 5s
    // on slower laptops
    testTimeout: 20000,
  },
});
