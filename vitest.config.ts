import { resolve } from "node:path";
import { defineConfig } from "vitest/config";
import path from "node:path";
import fs from "node:fs";

const resolveExtensions = {
  name: "resolve-ts-extensions",
  enforce: "pre" as const,
  resolveId(id: string, importer: string | undefined): string | null {
    if (!importer || id.startsWith("\0") || !id.startsWith(".")) return null;
    if (path.extname(id) !== "") return null; // already has extension

    const dir = path.dirname(importer.split("?")[0] ?? importer);
    for (const ext of [".ts", ".tsx"]) {
      const full = path.resolve(dir, id + ext);
      if (fs.existsSync(full)) return full;
    }
    // Try index file
    for (const ext of [".ts", ".tsx"]) {
      const full = path.resolve(dir, id, "index" + ext);
      if (fs.existsSync(full)) return full;
    }
    return null;
  },
};

export default defineConfig({
  plugins: [resolveExtensions],
  test: {
    globals: true,
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts", "src/index.ts", "src/**/index.ts"],
      thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
    },
    testTimeout: 10_000,
    hookTimeout: 10_000,
    reporters: ["verbose"],
    retry: 1,
  },
  resolve: {
    alias: { "@codat": resolve(__dirname, "src") },
  },
});
