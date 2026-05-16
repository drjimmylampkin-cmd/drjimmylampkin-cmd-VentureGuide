import { beforeEach, describe, expect, it } from "vitest";
import type OpenAI from "openai";
import {
  meteredChat,
  meteredChatStream,
  getOpenAICostSnapshot,
  resetOpenAICostSnapshot,
} from "../server/lib/openai-metering";

function makeFakeClient(): OpenAI {
  // We only exercise the call(client) callback so a minimal stub is fine.
  return {} as OpenAI;
}

beforeEach(() => {
  resetOpenAICostSnapshot();
});

describe("meteredChat", () => {
  it("records token usage and computes cost for known models", async () => {
    await meteredChat({
      model: "gpt-4.1",
      caller: "test.unit",
      client: makeFakeClient(),
      call: async () =>
        ({
          usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 },
          choices: [],
          id: "x",
          model: "gpt-4.1",
          object: "chat.completion",
          created: 0,
        }) as unknown as OpenAI.Chat.Completions.ChatCompletion,
    });

    const snap = getOpenAICostSnapshot();
    expect(snap.totalCalls).toBe(1);
    expect(snap.totalPromptTokens).toBe(1000);
    expect(snap.totalCompletionTokens).toBe(500);
    // gpt-4.1: input $2/M, output $8/M → (1000/1M)*2 + (500/1M)*8 = 0.002 + 0.004 = 0.006
    expect(snap.totalCostUsd).toBeCloseTo(0.006, 6);
    expect(snap.byCaller["test.unit"]?.calls).toBe(1);
  });

  it("falls back to the default rate for unknown models", async () => {
    await meteredChat({
      model: "future-model-9000",
      caller: "test.unknown",
      client: makeFakeClient(),
      call: async () =>
        ({
          usage: { prompt_tokens: 100, completion_tokens: 100, total_tokens: 200 },
          choices: [],
          id: "y",
          model: "future-model-9000",
          object: "chat.completion",
          created: 0,
        }) as unknown as OpenAI.Chat.Completions.ChatCompletion,
    });

    const snap = getOpenAICostSnapshot();
    // default: input $5/M, output $15/M → 0.0005 + 0.0015 = 0.002
    expect(snap.totalCostUsd).toBeCloseTo(0.002, 6);
  });

  it("aggregates across callers", async () => {
    for (const caller of ["a", "b", "a"]) {
      await meteredChat({
        model: "gpt-4o-mini",
        caller,
        client: makeFakeClient(),
        call: async () =>
          ({
            usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
            choices: [],
            id: caller,
            model: "gpt-4o-mini",
            object: "chat.completion",
            created: 0,
          }) as unknown as OpenAI.Chat.Completions.ChatCompletion,
      });
    }
    const snap = getOpenAICostSnapshot();
    expect(snap.byCaller.a?.calls).toBe(2);
    expect(snap.byCaller.b?.calls).toBe(1);
    expect(snap.totalCalls).toBe(3);
  });

  it("uses longest-prefix match for variants", async () => {
    await meteredChat({
      model: "gpt-4.1-mini-2026-01-01",
      caller: "test.variant",
      client: makeFakeClient(),
      call: async () =>
        ({
          usage: { prompt_tokens: 1_000_000, completion_tokens: 0, total_tokens: 1_000_000 },
          choices: [],
          id: "v",
          model: "gpt-4.1-mini-2026-01-01",
          object: "chat.completion",
          created: 0,
        }) as unknown as OpenAI.Chat.Completions.ChatCompletion,
    });
    const snap = getOpenAICostSnapshot();
    // gpt-4.1-mini: input $0.40/M → 0.40 for 1M prompt tokens
    expect(snap.totalCostUsd).toBeCloseTo(0.4, 6);
  });
});

describe("meteredChatStream", () => {
  it("observes the final usage chunk and records cost", async () => {
    async function* fakeStream() {
      yield { choices: [{ delta: { content: "Hello" } }] } as any;
      yield { choices: [{ delta: { content: " world" } }] } as any;
      yield {
        choices: [{ delta: {} }],
        usage: { prompt_tokens: 200, completion_tokens: 50, total_tokens: 250 },
      } as any;
    }

    const out: unknown[] = [];
    for await (const c of meteredChatStream({
      model: "gpt-4o",
      caller: "test.stream",
      stream: fakeStream(),
    })) {
      out.push(c);
    }

    expect(out).toHaveLength(3);
    const snap = getOpenAICostSnapshot();
    // gpt-4o: input $2.5/M, output $10/M → 200/1M*2.5 + 50/1M*10 = 0.0005 + 0.0005 = 0.001
    expect(snap.totalCostUsd).toBeCloseTo(0.001, 6);
    expect(snap.byCaller["test.stream"]?.completionTokens).toBe(50);
  });
});
