import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  build: {
    outDir: "../dist/web",
    emptyOutDir: true
  },
  server: {
    port: Number(process.env.VITE_PORT ?? 5173),
    strictPort: true
  }
});
