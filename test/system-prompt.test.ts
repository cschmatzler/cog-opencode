import { describe, it, expect } from "bun:test";
import { createSystemPromptHook } from "../src/hooks/system-prompt";
import { SYSTEM_PROMPT } from "../src/messages";
import { ConfigSchema } from "../src/config";

describe("createSystemPromptHook", () => {
  it("appends SYSTEM_PROMPT when systemPrompt=true", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual([SYSTEM_PROMPT]);
  });

  it("does not append when systemPrompt=false", async () => {
    const config = ConfigSchema.parse({ systemPrompt: false });
    const hook = createSystemPromptHook(config);

    const output = { system: [] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual([]);
  });

  it("preserves existing system prompt entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: ["existing prompt"] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual(["existing prompt", SYSTEM_PROMPT]);
  });

  it("handles undefined sessionID without crashing", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] };
    await hook({ sessionID: undefined, model: {} }, output);

    expect(output.system).toEqual([SYSTEM_PROMPT]);
  });

  it("appends to empty system array", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(1);
    expect(output.system[0]).toBe(SYSTEM_PROMPT);
  });

  it("uses default systemPrompt=true when not specified", async () => {
    const config = ConfigSchema.parse({});
    const hook = createSystemPromptHook(config);

    const output = { system: [] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual([SYSTEM_PROMPT]);
  });

  it("respects systemPrompt=false with multiple existing entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: false });
    const hook = createSystemPromptHook(config);

    const output = { system: ["prompt1", "prompt2"] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual(["prompt1", "prompt2"]);
  });

  it("appends SYSTEM_PROMPT with multiple existing entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: ["prompt1", "prompt2"] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual(["prompt1", "prompt2", SYSTEM_PROMPT]);
  });
});
