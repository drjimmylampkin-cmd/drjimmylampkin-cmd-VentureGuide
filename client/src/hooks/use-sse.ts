import { useCallback, useRef, useState } from "react";

/**
 * Generic Server-Sent Events reader for `fetch()`-initiated streams.
 *
 * Browsers' built-in EventSource doesn't support POST or custom headers,
 * so the chat widget (and any future streaming surface — live document
 * generation, agent progress, etc.) needs to roll its own SSE parser.
 * This hook centralizes that work.
 *
 * @example
 *   const { stream, isStreaming, content, reset, error } = useSSE<{ content?: string; done?: boolean }>();
 *
 *   const send = async (msg: string) => {
 *     await stream(`/api/conversations/${id}/messages`, {
 *       method: "POST",
 *       headers: { "Content-Type": "application/json" },
 *       body: JSON.stringify({ content: msg }),
 *     }, {
 *       onChunk: (data) => data.content && appendChunk(data.content),
 *       onDone: () => finalize(),
 *     });
 *   };
 */
export interface SSEStreamOptions<TChunk> {
  /** Called once per parsed `data: { ... }` line. */
  onChunk?: (chunk: TChunk) => void;
  /** Called when the stream completes (response body closed). */
  onDone?: () => void;
  /** Called on parse / fetch / network errors. */
  onError?: (error: unknown) => void;
  /** AbortSignal forwarded to fetch. */
  signal?: AbortSignal;
}

export interface UseSSEResult<TChunk> {
  /** Whether a stream is currently open. */
  isStreaming: boolean;
  /** Aggregated `content` field from chunks if they contain one. */
  content: string;
  /** Most recent error, if any. */
  error: unknown;
  /** Open a stream against the given fetch input. */
  stream: (
    input: RequestInfo | URL,
    init: RequestInit,
    options?: SSEStreamOptions<TChunk>,
  ) => Promise<void>;
  /** Clear the aggregated content + error. */
  reset: () => void;
  /** Abort the currently-open stream. */
  abort: () => void;
}

export function useSSE<TChunk extends { content?: string; done?: boolean }>(): UseSSEResult<TChunk> {
  const [isStreaming, setIsStreaming] = useState(false);
  const [content, setContent] = useState("");
  const [error, setError] = useState<unknown>(null);
  const abortRef = useRef<AbortController | null>(null);

  const reset = useCallback(() => {
    setContent("");
    setError(null);
  }, []);

  const abort = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const stream = useCallback(
    async (
      input: RequestInfo | URL,
      init: RequestInit,
      options: SSEStreamOptions<TChunk> = {},
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const signal = options.signal
        ? mergeSignals(controller.signal, options.signal)
        : controller.signal;

      setIsStreaming(true);
      setError(null);
      setContent("");

      try {
        const response = await fetch(input, { ...init, signal });
        if (!response.body) {
          throw new Error("Response has no body — server did not stream.");
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let aggregated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // Split on SSE message boundary (blank line). For our server
          // each message is a single `data:` line followed by \n\n; but
          // we also accept bare `data:` lines for compatibility.
          const lines = buffer.split("\n");
          // Keep the last (possibly partial) line buffered.
          buffer = lines.pop() ?? "";

          for (const raw of lines) {
            const line = raw.trim();
            if (!line || !line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload) continue;
            try {
              const chunk = JSON.parse(payload) as TChunk;
              if (typeof chunk.content === "string") {
                aggregated += chunk.content;
                setContent(aggregated);
              }
              options.onChunk?.(chunk);
              if (chunk.done) {
                options.onDone?.();
              }
            } catch {
              // Malformed SSE chunk — surface via onError but don't kill
              // the stream; servers sometimes interleave heartbeat lines.
              options.onError?.(new Error(`Malformed SSE chunk: ${payload}`));
            }
          }
        }

        options.onDone?.();
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
        setError(err);
        options.onError?.(err);
      } finally {
        setIsStreaming(false);
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [],
  );

  return { isStreaming, content, error, stream, reset, abort };
}

/**
 * Compose two AbortSignals so the stream aborts when either fires.
 */
function mergeSignals(a: AbortSignal, b: AbortSignal): AbortSignal {
  const controller = new AbortController();
  if (a.aborted || b.aborted) {
    controller.abort();
    return controller.signal;
  }
  const onAbort = () => controller.abort();
  a.addEventListener("abort", onAbort, { once: true });
  b.addEventListener("abort", onAbort, { once: true });
  return controller.signal;
}
