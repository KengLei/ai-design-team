import type { InstagramPayload, PublishResult } from "./types";

interface InstagramEnv {
  userId: string;
  accessToken: string;
  graphVersion: string;
  pollIntervalMs: number;
  maxWaitMs: number;
  dryRun: boolean;
}

function readEnv(): InstagramEnv {
  return {
    userId: process.env.IG_USER_ID ?? "",
    accessToken: process.env.IG_ACCESS_TOKEN ?? "",
    graphVersion: process.env.META_GRAPH_VERSION ?? "v21.0",
    pollIntervalMs: Number(process.env.IG_STATUS_POLL_INTERVAL_MS ?? 5000),
    maxWaitMs: Number(process.env.IG_STATUS_MAX_WAIT_MS ?? 300000),
    dryRun: process.env.DRY_RUN === "true",
  };
}

function endpoint(env: InstagramEnv, path: string): string {
  return `https://graph.facebook.com/${env.graphVersion}${path}`;
}

async function postJson(url: string, body: Record<string, string>): Promise<unknown> {
  const params = new URLSearchParams(body);
  const res = await fetch(url, { method: "POST", body: params });
  const text = await res.text();
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`IG API non-JSON response (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!res.ok) {
    throw new Error(`IG API error (${res.status}): ${text}`);
  }
  return json;
}

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url);
  const text = await res.text();
  const json = JSON.parse(text);
  if (!res.ok) throw new Error(`IG API error (${res.status}): ${text}`);
  return json;
}

async function createContainer(env: InstagramEnv, body: Record<string, string>): Promise<string> {
  const url = endpoint(env, `/${env.userId}/media`);
  const json = (await postJson(url, { ...body, access_token: env.accessToken })) as { id?: string };
  if (!json.id) throw new Error(`IG create container returned no id: ${JSON.stringify(json)}`);
  return json.id;
}

async function waitForContainerReady(env: InstagramEnv, containerId: string): Promise<void> {
  const start = Date.now();
  const url =
    endpoint(env, `/${containerId}`) +
    `?fields=status_code,status&access_token=${encodeURIComponent(env.accessToken)}`;
  while (Date.now() - start < env.maxWaitMs) {
    const json = (await getJson(url)) as { status_code?: string; status?: string };
    if (json.status_code === "FINISHED") return;
    if (json.status_code === "ERROR") {
      throw new Error(`IG container ${containerId} ERROR: ${json.status ?? "unknown"}`);
    }
    if (json.status_code === "EXPIRED") {
      throw new Error(`IG container ${containerId} EXPIRED`);
    }
    await sleep(env.pollIntervalMs);
  }
  throw new Error(`IG container ${containerId} not FINISHED within ${env.maxWaitMs}ms`);
}

async function publishContainer(env: InstagramEnv, creationId: string): Promise<string> {
  const url = endpoint(env, `/${env.userId}/media_publish`);
  const json = (await postJson(url, {
    creation_id: creationId,
    access_token: env.accessToken,
  })) as { id?: string };
  if (!json.id) throw new Error(`IG publish returned no id: ${JSON.stringify(json)}`);
  return json.id;
}

function singleContainerBody(payload: InstagramPayload): Record<string, string> {
  const body: Record<string, string> = {};
  if (payload.media_type === "IMAGE") {
    body.image_url = payload.image_url;
    if (payload.caption) body.caption = payload.caption;
  } else if (payload.media_type === "REELS") {
    body.media_type = "REELS";
    body.video_url = payload.video_url;
    body.share_to_feed = String(payload.share_to_feed);
    if (payload.caption) body.caption = payload.caption;
    if (payload.cover_url) body.cover_url = payload.cover_url;
  } else if (payload.media_type === "STORIES") {
    body.media_type = "STORIES";
    if (payload.image_url) body.image_url = payload.image_url;
    if (payload.video_url) body.video_url = payload.video_url;
  } else {
    throw new Error("singleContainerBody called with carousel payload");
  }
  return body;
}

export async function publishToInstagram(payload: InstagramPayload): Promise<PublishResult> {
  const env = readEnv();
  if (!env.dryRun && (!env.userId || !env.accessToken)) {
    return {
      platform: "instagram",
      status: "failed",
      error: "Missing IG_USER_ID or IG_ACCESS_TOKEN env var",
    };
  }

  try {
    if (payload.media_type !== "CAROUSEL") {
      const body = singleContainerBody(payload);
      if (env.dryRun) {
        return {
          platform: "instagram",
          status: "dry_run",
          planned_calls: [
            { step: "create_container", endpoint: endpoint(env, `/${env.userId}/media`), body },
            { step: "poll_status_until_finished", interval_ms: env.pollIntervalMs, max_wait_ms: env.maxWaitMs },
            { step: "publish", endpoint: endpoint(env, `/${env.userId}/media_publish`), body: { creation_id: "<container-id>" } },
          ],
        };
      }
      const containerId = await createContainer(env, body);
      await waitForContainerReady(env, containerId);
      const mediaId = await publishContainer(env, containerId);
      return { platform: "instagram", status: "published", media_id: mediaId };
    }

    const itemBodies = payload.children.map((child) => {
      const body: Record<string, string> = {
        is_carousel_item: "true",
        media_type: child.media_type,
      };
      if (child.media_type === "IMAGE") body.image_url = child.image_url;
      if (child.media_type === "VIDEO") body.video_url = child.video_url;
      return body;
    });

    if (env.dryRun) {
      return {
        platform: "instagram",
        status: "dry_run",
        planned_calls: [
          ...itemBodies.map((b) => ({ step: "create_item", endpoint: endpoint(env, `/${env.userId}/media`), body: b })),
          { step: "poll_each_item_until_finished", interval_ms: env.pollIntervalMs },
          {
            step: "create_carousel",
            endpoint: endpoint(env, `/${env.userId}/media`),
            body: {
              media_type: "CAROUSEL",
              children: "<comma-separated item ids>",
              ...(payload.caption ? { caption: payload.caption } : {}),
            },
          },
          { step: "publish", endpoint: endpoint(env, `/${env.userId}/media_publish`), body: { creation_id: "<carousel-id>" } },
        ],
      };
    }

    const itemIds: string[] = [];
    for (const body of itemBodies) {
      const id = await createContainer(env, body);
      await waitForContainerReady(env, id);
      itemIds.push(id);
    }
    const carouselBody: Record<string, string> = {
      media_type: "CAROUSEL",
      children: itemIds.join(","),
    };
    if (payload.caption) carouselBody.caption = payload.caption;
    const carouselId = await createContainer(env, carouselBody);
    const mediaId = await publishContainer(env, carouselId);
    return { platform: "instagram", status: "published", media_id: mediaId };
  } catch (err) {
    return {
      platform: "instagram",
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
