import { describe, it, expect } from "bun:test";
import { createSystemPromptHook } from "../src/hooks/system-prompt";
import { ConfigSchema } from "../src/config";

describe("createSystemPromptHook", () => {
  it("appends system prompt when systemPrompt=true", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] as string[] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(1);
    expect(output.system[0]).toContain("# Cog Memory System");
  });

  it("does not append when systemPrompt=false", async () => {
    const config = ConfigSchema.parse({ systemPrompt: false });
    const hook = createSystemPromptHook(config);

    const output = { system: [] as string[] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual([]);
  });

  it("preserves existing system prompt entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: ["existing prompt"] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(2);
    expect(output.system[0]).toBe("existing prompt");
    expect(output.system[1]).toContain("# Cog Memory System");
  });

  it("handles undefined sessionID without crashing", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] as string[] };
    await hook({ sessionID: undefined, model: {} }, output);

    expect(output.system.length).toBe(1);
    expect(output.system[0]).toContain("# Cog Memory System");
  });

  it("appends to empty system array", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: [] as string[] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(1);
    expect(output.system[0]).toContain("# Cog Memory System");
  });

  it("uses default systemPrompt=true when not specified", async () => {
    const config = ConfigSchema.parse({});
    const hook = createSystemPromptHook(config);

    const output = { system: [] as string[] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(1);
    expect(output.system[0]).toContain("# Cog Memory System");
  });

  it("respects systemPrompt=false with multiple existing entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: false });
    const hook = createSystemPromptHook(config);

    const output = { system: ["prompt1", "prompt2"] };
    await hook({ model: {} }, output);

    expect(output.system).toEqual(["prompt1", "prompt2"]);
  });

  it("appends system prompt with multiple existing entries", async () => {
    const config = ConfigSchema.parse({ systemPrompt: true });
    const hook = createSystemPromptHook(config);

    const output = { system: ["prompt1", "prompt2"] };
    await hook({ model: {} }, output);

    expect(output.system.length).toBe(3);
    expect(output.system[0]).toBe("prompt1");
    expect(output.system[1]).toBe("prompt2");
    expect(output.system[2]).toContain("# Cog Memory System");
  });
});
