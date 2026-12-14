"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  confirmLivePublish,
  livePublishMessage,
  type LivePublishResult,
} from "@/features/admin/live-publish/live-publish-check";

export type LiveCheckStatus =
  | { phase: "idle" }
  | { phase: "checking"; message: string }
  | { phase: "done"; result: LivePublishResult; message: string };

/** Runs the post-publish live check; the latest run wins. */
export function useLivePublishCheck() {
  const [status, setStatus] = useState<LiveCheckStatus>({ phase: "idle" });
  const runId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (paths: string[], settleMs?: number) => {
    const id = ++runId.current;
    const alive = () => mounted.current && id === runId.current;
    setStatus({ phase: "checking", message: "Published. Checking the live site…" });
    const result = await confirmLivePublish(paths, {
      settleMs,
      onProgress: (message) => {
        if (alive()) setStatus({ phase: "checking", message });
      },
    });
    if (alive()) setStatus({ phase: "done", result, message: livePublishMessage(result) });
    return result;
  }, []);

  const reset = useCallback(() => {
    runId.current += 1;
    setStatus({ phase: "idle" });
  }, []);

  return { status, run, reset };
}
