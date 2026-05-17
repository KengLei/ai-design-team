import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { executeJob, parseJob } from "../lib/publish";

async function main() {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: tsx src/cli/publish.ts <payload.json>");
    process.exit(2);
  }
  const raw = readFileSync(resolve(file), "utf8");
  const job = parseJob(JSON.parse(raw));
  const result = await executeJob(job);
  console.log(JSON.stringify(result, null, 2));
  const anyFailed = result.results.some((r) => r.status === "failed");
  process.exit(anyFailed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
