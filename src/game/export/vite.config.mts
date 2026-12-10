import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const exportRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: exportRoot,
  base: "./",
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../../", import.meta.url)),
    },
  },
  build: {
    outDir: fileURLToPath(new URL("../../../public/whisker-runner-html5", import.meta.url)),
    emptyOutDir: true,
    assetsInlineLimit: 100_000,
  },
});
