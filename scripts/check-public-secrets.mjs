import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
if (fs.existsSync(".env")) process.loadEnvFile(".env");
const secrets = ["GROQ_API_KEY", "USDA_API_KEY"]
  .map((k) => process.env[k])
  .filter((v) => v && v.length >= 16);
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, item.name);
    if (item.isDirectory()) walk(file);
    else files.push(file);
  }
}
walk("build-check");
walk("dist");
const leaked = files.filter(
  (file) =>
    fs.existsSync(file) &&
    secrets.some((s) => fs.readFileSync(file).includes(Buffer.from(s))),
);
if (leaked.length) {
  console.error("Secret detected in public files:", ...leaked);
  process.exitCode = 1;
} else
  console.log(
    `Checked ${files.length} tracked/build files: no configured secret value embedded.`,
  );
