import { isIndexNowKeyFile, readIndexNowKey } from "@/lib/seo/indexnow";

/**
 * Phase 43 (C3): serves https://<site>/<INDEXNOW_KEY>.txt (next.config rewrite)
 * so search engines can confirm the IndexNow key. Any other name is a 404.
 */
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  if (!isIndexNowKeyFile(key)) {
    return new Response("Not found", { status: 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
  }
  return new Response(readIndexNowKey() as string, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-robots-tag": "noindex",
    },
  });
}
