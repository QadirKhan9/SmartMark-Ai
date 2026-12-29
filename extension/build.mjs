import { build } from "esbuild";
import { cpSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const distDir = resolve("dist");
mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: {
    "service-worker": "src/background/service-worker.ts",
    popup: "src/popup/popup.ts",
    "dashboard-bridge": "src/messaging/bridge.ts",
  },
  bundle: true,
  outdir: distDir,
  format: "esm",
  target: "chrome120",
  platform: "browser",
  sourcemap: false,
});

cpSync("manifest.json", resolve(distDir, "manifest.json"));
cpSync("src/popup/popup.html", resolve(distDir, "popup.html"));
cpSync("src/popup/popup.css", resolve(distDir, "popup.css"));

console.log("Built SmartMark AI extension into extension/dist");
