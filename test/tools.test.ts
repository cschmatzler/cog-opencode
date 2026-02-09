import { describe, it, expect } from "bun:test";
import { createCogStatusTool } from "../src/tools/cog-status";
import { createCogConsolidateTool } from "../src/tools/cog-consolidate";
import { StateManager } from "../src/state";
import type { Config } from "../src/config";

describe("cog_status tool", () => {
  it("returns JSON with correct fields when state exists", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "escalating",
      softLimit: 3,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const state = stateManager.getOrCreate("test-session");
    state.cogRecallDone = true;
    state.recallViolationCount = 2;
    state.cogWriteCount = 5;
    state.codeToolsSinceLastCogWrite = 3;
    state.consolidationChecked = true;
    state.consolidationActioned = false;
    state.cogToolCalls = [
      { tool: "cog_recall", timestamp: Date.now() },
      { tool: "cog_learn", timestamp: Date.now() },
    ];

    const tool = createCogStatusTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "test-session" } as any);
    const report = JSON.parse(result);

    expect(report.enforcement.mode).toBe("escalating");
    expect(report.enforcement.softLimit).toBe(3);
    expect(report.recall.done).toBe(true);
    expect(report.recall.violationCount).toBe(2);
    expect(report.memory.writesThisSession).toBe(5);
    expect(report.memory.codeToolsSinceLastWrite).toBe(3);
    expect(report.consolidation.checked).toBe(true);
    expect(report.consolidation.actioned).toBe(false);
    expect(report.cogToolsUsed).toEqual(["cog_recall", "cog_learn"]);
    expect(report.sessionAge).toMatch(/^\d+s$/);
  });

  it("returns no session state message when state doesn't exist", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogStatusTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "nonexistent" } as any);
    const report = JSON.parse(result);

    expect(report.message).toBe("No session state found");
  });

  it("reflects config enforcement mode and softLimit in output", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "hard",
      softLimit: 5,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    stateManager.getOrCreate("test-session");

    const tool = createCogStatusTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "test-session" } as any);
    const report = JSON.parse(result);

    expect(report.enforcement.mode).toBe("hard");
    expect(report.enforcement.softLimit).toBe(5);
  });

  it("has non-empty description", () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogStatusTool(config, stateManager);

    expect(tool.description).toBeTruthy();
    expect(tool.description.length).toBeGreaterThan(0);
  });

  it("has empty args object", () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogStatusTool(config, stateManager);

    expect(tool.args).toEqual({});
  });
});

describe("cog_consolidate tool", () => {
  it("returns instructions when memories were created", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const state = stateManager.getOrCreate("test-session");
    state.cogWriteCount = 3;
    state.consolidationActioned = false;

    const tool = createCogConsolidateTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "test-session" } as any);

    expect(result).toContain("Consolidation Guide");
    expect(result).toContain("3 memories");
    expect(result).toContain("cog_list_short_term");
    expect(result).toContain("cog_reinforce");
    expect(result).toContain("cog_flush");
  });

  it("returns no consolidation needed when no memories created", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const state = stateManager.getOrCreate("test-session");
    state.cogWriteCount = 0;

    const tool = createCogConsolidateTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "test-session" } as any);

    expect(result).toBe(
      "No consolidation needed — no memories were created this session."
    );
  });

  it("returns no consolidation needed when state doesn't exist", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogConsolidateTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "nonexistent" } as any);

    expect(result).toBe(
      "No consolidation needed — no memories were created this session."
    );
  });

  it("returns already completed message when consolidation actioned", async () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const state = stateManager.getOrCreate("test-session");
    state.cogWriteCount = 5;
    state.consolidationActioned = true;

    const tool = createCogConsolidateTool(config, stateManager);
    const result = await tool.execute({}, { sessionID: "test-session" } as any);

    expect(result).toBe("Consolidation already completed this session.");
  });

  it("has non-empty description", () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogConsolidateTool(config, stateManager);

    expect(tool.description).toBeTruthy();
    expect(tool.description.length).toBeGreaterThan(0);
  });

  it("has empty args object", () => {
    const config: Config = {
      mcpPrefix: null,
      enforcement: "off",
      softLimit: 1,
      systemPrompt: true,
      queryReformulationHints: true,
      checkpointReminders: true,
      checkpointInterval: 15,
      consolidationReminder: true,
      activeConsolidation: false,
      compactionContext: true,
      resetOnCompaction: true,
      customTools: true,
      additionalCodeTools: [],
      exemptTools: [],
      injectionCooldownMs: 5000,
    };

    const stateManager = new StateManager();
    const tool = createCogConsolidateTool(config, stateManager);

    expect(tool.args).toEqual({});
  });
});
