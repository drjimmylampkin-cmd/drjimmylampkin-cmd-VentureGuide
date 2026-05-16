/**
 * @vitest-environment jsdom
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, act, waitFor } from "@testing-library/react";
import { useSSE } from "../client/src/hooks/use-sse";

interface Chunk {
  content?: string;
  done?: boolean;
}

function Harness({
  onReady,
}: {
  onReady: (api: ReturnType<typeof useSSE<Chunk>>) => void;
}) {
  const api = useSSE<Chunk>();
  React.useEffect(() => {
    onReady(api);
  }, [api, onReady]);
  return <div data-testid="content">{api.content}</div>;
}

// Build a ReadableStream from a list of SSE-formatted strings.
function mkSseResponse(chunks: string[]): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const c of chunks) controller.enqueue(encoder.encode(c));
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("useSSE", () => {
  it("aggregates `content` fields across chunks and fires onChunk per parse", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        mkSseResponse([
          `data: ${JSON.stringify({ content: "Hello" })}\n\n`,
          `data: ${JSON.stringify({ content: ", world" })}\n\n`,
          `data: ${JSON.stringify({ done: true })}\n\n`,
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    const onChunk = vi.fn();
    const onDone = vi.fn();
    let api!: ReturnType<typeof useSSE<Chunk>>;
    render(<Harness onReady={(a) => (api = a)} />);

    await act(async () => {
      await api.stream("/x", { method: "POST" }, { onChunk, onDone });
    });

    expect(onChunk).toHaveBeenCalledTimes(3);
    expect(onDone).toHaveBeenCalled();
    await waitFor(() => {
      expect(api.content).toBe("Hello, world");
    });

    vi.unstubAllGlobals();
  });

  it("surfaces parse failures via onError without killing the stream", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        mkSseResponse([
          `data: {not-json}\n\n`,
          `data: ${JSON.stringify({ content: "ok" })}\n\n`,
        ]),
      );
    vi.stubGlobal("fetch", fetchMock);

    const errors: unknown[] = [];
    let api!: ReturnType<typeof useSSE<Chunk>>;
    render(<Harness onReady={(a) => (api = a)} />);

    await act(async () => {
      await api.stream(
        "/x",
        { method: "POST" },
        { onError: (e) => errors.push(e) },
      );
    });

    expect(errors.length).toBeGreaterThanOrEqual(1);
    expect(api.content).toBe("ok");
    vi.unstubAllGlobals();
  });

  it("reset() clears aggregated state", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        mkSseResponse([`data: ${JSON.stringify({ content: "x" })}\n\n`]),
      );
    vi.stubGlobal("fetch", fetchMock);

    let api!: ReturnType<typeof useSSE<Chunk>>;
    render(<Harness onReady={(a) => (api = a)} />);
    await act(async () => {
      await api.stream("/x", { method: "POST" });
    });
    expect(api.content).toBe("x");
    await act(async () => api.reset());
    expect(api.content).toBe("");
    vi.unstubAllGlobals();
  });
});
