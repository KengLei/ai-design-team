import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { executeJob, parseJob } from "@/lib/publish";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  let job;
  try {
    job = parseJob(body);
  } catch (err) {
    if (err instanceof ZodError) {
      return NextResponse.json({ error: "Invalid payload", issues: err.issues }, { status: 422 });
    }
    throw err;
  }

  const result = await executeJob(job);
  const anyFailed = result.results.some((r) => r.status === "failed");
  return NextResponse.json(result, { status: anyFailed ? 207 : 200 });
}
