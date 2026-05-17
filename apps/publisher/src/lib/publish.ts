import { publishToInstagram } from "./instagram";
import { publishToThreads } from "./threads";
import { publishJobSchema, type PublishJob, type PublishResult } from "./types";

export interface JobExecutionResult {
  job_id: string;
  approved: boolean;
  results: PublishResult[];
}

export async function executeJob(job: PublishJob): Promise<JobExecutionResult> {
  const approved = !job.approval.required || job.approval.approved_at !== null;
  if (!approved) {
    return {
      job_id: job.job_id,
      approved: false,
      results: job.targets.map((t) => ({
        platform: t.platform,
        status: "failed" as const,
        error: "Job requires approval but approved_at is null",
      })),
    };
  }

  const results: PublishResult[] = [];
  for (const target of job.targets) {
    if (target.platform === "threads") {
      results.push(await publishToThreads(target.payload));
    } else {
      results.push(await publishToInstagram(target.payload));
    }
  }
  return { job_id: job.job_id, approved: true, results };
}

export function parseJob(input: unknown): PublishJob {
  return publishJobSchema.parse(input);
}
