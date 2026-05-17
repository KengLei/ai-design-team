import type { PublishResult, ThreadsPayload } from "./types";

interface ThreadsEnv {
  userId: string;
  accessToken: string;
  graphVersion: string;
  publishDelayMs: number;
  dryRun: boolean;
}

function readEnv(): ThreadsEnv {
  return {
    userId: process.env.THREADS_USER_ID ?? "",
    accessToken: process.env.THREADS_ACCESS_TOKEN ?? "",
    graphVersion: process.env.THREADS_GRAPH_VERSION ?? "v1.0",
    publishDelayMs: Number(process.env.THREADS_PUBLISH_DELAY_MS ?? 30000),
    dryRun: process.env.DRY_RUN === "true",
  };
}

function endpoint(env: ThreadsEnv, path: string): string {
  return `https://graph.threads.net/${env.graphVersion}${path}`;
}

async function postJson(url: string, body: Record<string, string>): Promise<unknown> {
  const params = new URLSearchParams(body);
  const res = await fetch(url, {
    method: "POST",
    body: params,
  });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`Threads API non-JSON response (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    throw new Error(`Threads API error (${res.status}): ${text}`);
  }
  return json;
}

async function createContainer(
  env: ThreadsEnv,
  body: Record<string, string>,
): Promise<string> {
  const url = endpoint(env, `/${env.userId}/threads`);
  const json = (await postJson(url, { ...body, access_token: env.accessToken })) as { id?: string };
  if (!json.id) throw new Error(`Threads create container returned no id: ${JSON.stringify(json)}`);
  return json.id;
}

async function publishContainer(env: ThreadsEnv, creationId: string): Promise<string> {
  const url = endpoint(env, `/${env.userId}/threads_publish`);
  const json = (await postJson(url, {
    creation_id: creationId,
    access_token: env.accessToken,
  })) as { id?: string };
  if (!json.id) throw new Error(`Threads publish returned no id: ${JSON.stringify(json)}`);
  return json.id;
}

function planTextOrSingleMedia(
  env: ThreadsEnv,
  payload: Extract<ThreadsPayload, { media_type: "TEXT" | "IMAGE" | "VIDEO" }>,
): Record<string, string> {
  const body: Record<string, string> = { media_type: payload.media_type };
  if (payload.media_type === "IMAGE") body.image_url = payload.image_url;
  if (payload.media_type === "VIDEO") body.video_url = payload.video_url;
  if ("text" in payload && payload.text) body.text = payload.text;
  return body;
}

export async function publishToThreads(payload: ThreadsPayload): Promise<PublishResult> {
  const env = readEnv();
  if (!env.dryRun) {
    if (!env.userId || !env.accessToken) {
      return {
        platform: "threads",
        status: "failed",
        error: "Missing THREADS_USER_ID or THREADS_ACCESS_TOKEN env var",
      };
    }
  }

  try {
    if (payload.media_type !== "CAROUSEL") {
      const containerBody = planTextOrSingleMedia(env, payload);
      if (env.dryRun) {
        return {
          platform: "threads",
          status: "dry_run",
          planned_calls: [
            { step: "create_container", endpoint: endpoint(env, `/${env.userId}/threads`), body: containerBody },
            { step: "wait_ms", value: env.publishDelayMs },
            { step: "publish", endpoint: endpoint(env, `/${env.userId}/threads_publish`), body: { creation_id: "<from-step-1>" } },
          ],
        };
      }
      const containerId = await createContainer(env, containerBody);
      await sleep(env.publishDelayMs);
      const mediaId = await publishContainer(env, containerId);
      return { platform: "threads", status: "published", media_id: mediaId };
    }

    const itemBodies = payload.children.map((child) => {
      const body: Record<string, string> = {
        media_type: child.media_type,
        is_carousel_item: "true",
      };
      if (child.media_type === "IMAGE") body.image_url = child.image_url;
      if (child.media_type === "VIDEO") body.video_url = child.video_url;
      return body;
    });

    if (env.dryRun) {
      return {
        platform: "threads",
        status: "dry_run",
        planned_calls: [
          ...itemBodies.map((b) => ({ step: "create_item", endpoint: endpoint(env, `/${env.userId}/threads`), body: b })),
          {
            step: "create_carousel",
            endpoint: endpoint(env, `/${env.userId}/threads`),
            body: {
              media_type: "CAROUSEL",
              children: "<comma-separated item ids>",
              ...(payload.text ? { text: payload.text } : {}),
            },
          },
          { step: "wait_ms", value: env.publishDelayMs },
          { step: "publish", endpoint: endpoint(env, `/${env.userId}/threads_publish`), body: { creation_id: "<carousel-id>" } },
        ],
      };
    }

    const itemIds: string[] = [];
    for (const body of itemBodies) {
      itemIds.push(await createContainer(env, body));
    }
    const carouselBody: Record<string, string> = {
      media_type: "CAROUSEL",
      children: itemIds.join(","),
    };
    if (payload.text) carouselBody.text = payload.text;
    const carouselId = await createContainer(env, carouselBody);
    await sleep(env.publishDelayMs);
    const mediaId = await publishContainer(env, carouselId);
    return { platform: "threads", status: "published", media_id: mediaId };
  } catch (err) {
    return {
      platform: "threads",
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
