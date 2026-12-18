import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const root = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const appVersion = String(pkg.version || "").trim();

export default defineConfig({
  plugins: [react()],
  define: {
    // Single source of truth for login "Sign in … · vX.Y.Z" — must match package.json / APK tag.
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  server: {
    port: 5174,
    host: true,
  },
  build: {
    outDir: "dist",
  },
});
