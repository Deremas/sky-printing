import { existsSync, readdirSync, statSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const distDir = path.join(projectRoot, process.env.NEXT_DIST_DIR || ".next");

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!existsSync(path.join(distDir, "BUILD_ID"))) {
  fail(`Production build is missing ${path.relative(projectRoot, distDir)}/BUILD_ID. Run npm run build, then restart the server.`);
}

const required = [
  "required-server-files.json",
  path.join("server", "pages", "500.html"),
  path.join("server", "app-paths-manifest.json"),
];

for (const relative of required) {
  if (!existsSync(path.join(distDir, relative))) {
    fail(`Production build is incomplete: missing ${relative}. Run npm run build, then restart the server.`);
  }
}

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const appDir = path.join(projectRoot, "app");
const pages = walk(appDir).filter((file) => file.endsWith(`${path.sep}page.tsx`) || file.endsWith(`${path.sep}page.ts`));
const missing = [];

for (const page of pages) {
  const relative = path.relative(appDir, path.dirname(page));
  const manifest = path.join(distDir, "server", "app", relative, "page_client-reference-manifest.js");
  const serverPage = path.join(distDir, "server", "app", relative, "page.js");
  if (!existsSync(manifest) || !existsSync(serverPage)) missing.push(relative.replaceAll("\\", "/") || "/");
}

if (missing.length) {
  fail(`Production build is incomplete for: ${missing.join(", ")}. Run npm run build, then restart the server.`);
}

console.log(`Production build ${path.relative(projectRoot, distDir)} is complete.`);
