import { describe, it, expect } from "bun:test";
import { createCompactionHook } from "../src/hooks/compaction";
import { StateManager } from "../src/state";
import { ConfigSchema } from "../src/config";


describe("createCompactionHook", () => {
  it("appends context when compactionContext=true and state exists", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-1";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;
    state.cogWriteCount = 2;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context.length).toBe(1);
    expect(output.context[0]).toContain("[cog-opencode]");
  });

  it("does not append when compactionContext=false", async () => {
    const config = ConfigSchema.parse({ compactionContext: false });
    const stateManager = new StateManager();
    const sessionID = "test-session-2";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context).toEqual([]);
  });

  it("does not append when no state exists for session", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "nonexistent-session";

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context).toEqual([]);
  });

  it("includes recall status in context", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-3";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("cog_recall called: yes");
  });

  it("includes recall status as no when cogRecallDone=false", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-4";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = false;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("cog_recall called: no");
  });

  it("includes tool calls in context", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-5";

    const state = stateManager.getOrCreate(sessionID);
    state.cogToolCalls = [
      { tool: "cog_learn", timestamp: Date.now() },
      { tool: "cog_recall", timestamp: Date.now() },
    ];

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("cog_learn");
    expect(output.context[0]).toContain("cog_recall");
  });

  it("includes memory count in context", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-6";

    const state = stateManager.getOrCreate(sessionID);
    state.cogWriteCount = 5;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("5");
  });

  it("includes consolidation status when actioned", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-7";

    const state = stateManager.getOrCreate(sessionID);
    state.consolidationActioned = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("reinforced");
  });

  it("includes consolidation status when checked but not actioned", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-8";

    const state = stateManager.getOrCreate(sessionID);
    state.consolidationChecked = true;
    state.consolidationActioned = false;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("checked but not actioned");
  });

  it("preserves existing context entries", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-9";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: ["existing"] };

    await hook({ sessionID }, output);

    expect(output.context.length).toBe(2);
    expect(output.context[0]).toBe("existing");
    expect(output.context[1]).toContain("[cog-opencode]");
  });

  it("does not modify output.prompt", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-10";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [], prompt: "original prompt" };

    await hook({ sessionID }, output);

    expect(output.prompt).toBe("original prompt");
  });

  it("uses default compactionContext=true when not specified", async () => {
    const config = ConfigSchema.parse({});
    const stateManager = new StateManager();
    const sessionID = "test-session-11";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context.length).toBe(1);
  });

  it("handles empty cogToolCalls array", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-12";

    const state = stateManager.getOrCreate(sessionID);
    state.cogToolCalls = [];

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("none");
  });

  it("handles cogWriteCount=0", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-13";

    const state = stateManager.getOrCreate(sessionID);
    state.cogWriteCount = 0;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("Memories created: no");
  });

  it("generates context with expected fields", async () => {
    const config = ConfigSchema.parse({ compactionContext: true });
    const stateManager = new StateManager();
    const sessionID = "test-session-14";

    const state = stateManager.getOrCreate(sessionID);
    state.cogRecallDone = true;
    state.cogToolCalls = [{ tool: "cog_learn", timestamp: Date.now() }];
    state.cogWriteCount = 3;
    state.consolidationChecked = true;
    state.consolidationActioned = false;

    const hook = createCompactionHook(config, stateManager);
    const output = { context: [] };

    await hook({ sessionID }, output);

    expect(output.context[0]).toContain("cog_recall called: yes");
    expect(output.context[0]).toContain("cog_learn");
    expect(output.context[0]).toContain("3");
    expect(output.context[0]).toContain("checked but not actioned");
  });
});
