import { describe, test, expect, beforeEach } from "bun:test";
import { createToolBeforeHook } from "../src/hooks/tool-before.js";
import { StateManager } from "../src/state.js";
import type { Config } from "../src/config.js";

describe("createToolBeforeHook", () => {
  let stateManager: StateManager;
  let config: Config;
  let hook: ReturnType<typeof createToolBeforeHook>;

  const createDefaultConfig = (overrides?: Partial<Config>): Config => ({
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
    ...overrides,
  });

  beforeEach(() => {
    stateManager = new StateManager();
    config = createDefaultConfig();
    hook = createToolBeforeHook(config, stateManager);
  });

  describe("Cog recall tools", () => {
    test("sets cogRecallDone to true", async () => {
      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(true);
      expect(state?.cogToolCalls).toHaveLength(1);
      expect(state?.cogToolCalls[0].tool).toBe("cog_recall");
    });

    test("recognizes cog_bulk_recall", async () => {
      const input = { tool: "cog_bulk_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { queries: ["test"] } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(true);
    });

    test("recognizes MCP-prefixed recall tools", async () => {
      config.mcpPrefix = "cog";
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "cog_cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(true);
    });
  });

  describe("Cog write tools", () => {
    test("increments cogWriteCount and resets codeToolsSinceLastCogWrite", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "cog_learn", sessionID: "test-session", callID: "call-1" };
      const output = { args: { term: "test", definition: "test def" } };

      await hook(input, output);

      expect(state.cogWriteCount).toBe(1);
      expect(state.codeToolsSinceLastCogWrite).toBe(0);
      expect(state.cogToolCalls).toHaveLength(1);
    });

    test("cog_learn updates lastCogLearnAt", async () => {
      const state = stateManager.getOrCreate("test-session");
      const before = Date.now();

      const input = { tool: "cog_learn", sessionID: "test-session", callID: "call-1" };
      const output = { args: { term: "test", definition: "test def" } };

      await hook(input, output);

      const after = Date.now();
      expect(state.lastCogLearnAt).toBeGreaterThanOrEqual(before);
      expect(state.lastCogLearnAt).toBeLessThanOrEqual(after);
    });

    test("cog_bulk_learn updates lastCogLearnAt", async () => {
      const state = stateManager.getOrCreate("test-session");
      const before = Date.now();

      const input = { tool: "cog_bulk_learn", sessionID: "test-session", callID: "call-1" };
      const output = { args: { items: [{ term: "test", definition: "test def" }] } };

      await hook(input, output);

      const after = Date.now();
      expect(state.lastCogLearnAt).toBeGreaterThanOrEqual(before);
      expect(state.lastCogLearnAt).toBeLessThanOrEqual(after);
    });

    test("recognizes all write tools", async () => {
      const writeTools = [
        "cog_learn",
        "cog_associate",
        "cog_update",
        "cog_unlink",
        "cog_reinforce",
        "cog_flush",
        "cog_verify",
        "cog_bulk_learn",
        "cog_bulk_associate",
      ];

      for (const tool of writeTools) {
        stateManager = new StateManager();
        hook = createToolBeforeHook(config, stateManager);

        const input = { tool, sessionID: "test-session", callID: "call-1" };
        const output = { args: {} };

        await hook(input, output);

        const state = stateManager.get("test-session");
        expect(state?.cogWriteCount).toBe(1);
      }
    });
  });

  describe("Cog consolidation tools", () => {
    test("cog_list_short_term sets consolidationChecked", async () => {
      const input = { tool: "cog_list_short_term", sessionID: "test-session", callID: "call-1" };
      const output = { args: {} };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.consolidationChecked).toBe(true);
    });

    test("cog_reinforce sets consolidationActioned", async () => {
      const input = { tool: "cog_reinforce", sessionID: "test-session", callID: "call-1" };
      const output = { args: { engram_id: "test-id" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.consolidationActioned).toBe(true);
      expect(state?.cogWriteCount).toBe(1);
    });

    test("cog_flush sets consolidationActioned", async () => {
      const input = { tool: "cog_flush", sessionID: "test-session", callID: "call-1" };
      const output = { args: { engram_id: "test-id" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.consolidationActioned).toBe(true);
      expect(state?.cogWriteCount).toBe(1);
    });
  });

  describe("Code exploration tools before recall", () => {
    test("enforcement 'off' - tracks violation but does not throw", async () => {
      config.enforcement = "off";
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.codeExplorationAttempted).toBe(true);
      expect(state?.recallViolationCount).toBe(1);
      expect(state?.cogRecallDone).toBe(false);
    });

    test("enforcement 'hard' - throws immediately", async () => {
      config.enforcement = "hard";
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await expect(hook(input, output)).rejects.toThrow(
        "[cog-opencode] Hard block: Tool 'read' blocked after 1 violation(s)"
      );

      const state = stateManager.get("test-session");
      expect(state?.recallViolationCount).toBe(1);
    });

    test("enforcement 'soft' - tracks violation but does not throw", async () => {
      config.enforcement = "soft";
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "grep", sessionID: "test-session", callID: "call-1" };
      const output = { args: { pattern: "test" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.codeExplorationAttempted).toBe(true);
      expect(state?.recallViolationCount).toBe(1);
    });

    test("enforcement 'escalating' - soft nudges within softLimit", async () => {
      config.enforcement = "escalating";
      config.softLimit = 3;
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await hook(input, output);
      await hook(input, output);
      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.recallViolationCount).toBe(3);
    });

    test("enforcement 'escalating' - hard block after softLimit", async () => {
      config.enforcement = "escalating";
      config.softLimit = 3;
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await hook(input, output);
      await hook(input, output);
      await hook(input, output);

      await expect(hook(input, output)).rejects.toThrow(
        "[cog-opencode] Hard block: Tool 'read' blocked after 4 violation(s)"
      );

      const state = stateManager.get("test-session");
      expect(state?.recallViolationCount).toBe(4);
    });

    test("recognizes all code exploration tools", async () => {
      config.enforcement = "hard";
      hook = createToolBeforeHook(config, stateManager);

      const codeTools = [
        "read",
        "glob",
        "grep",
        "bash",
        "write",
        "edit",
        "lsp_goto_definition",
        "lsp_find_references",
        "lsp_symbols",
        "lsp_diagnostics",
        "lsp_rename",
        "lsp_prepare_rename",
        "ast_grep_search",
        "ast_grep_replace",
      ];

      for (const tool of codeTools) {
        stateManager = new StateManager();
        hook = createToolBeforeHook(config, stateManager);

        const input = { tool, sessionID: "test-session", callID: "call-1" };
        const output = { args: {} };

        await expect(hook(input, output)).rejects.toThrow("[cog-opencode] Hard block");
      }
    });

    test("recognizes MCP-prefixed code tools", async () => {
      config.enforcement = "hard";
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "mcp_read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await expect(hook(input, output)).rejects.toThrow("[cog-opencode] Hard block");
    });

    test("recognizes additionalCodeTools", async () => {
      config.enforcement = "hard";
      config.additionalCodeTools = ["custom_tool"];
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "custom_tool", sessionID: "test-session", callID: "call-1" };
      const output = { args: {} };

      await expect(hook(input, output)).rejects.toThrow("[cog-opencode] Hard block");
    });

    test("respects exemptTools", async () => {
      config.enforcement = "hard";
      config.exemptTools = ["read"];
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.recallViolationCount).toBe(0);
    });
  });

  describe("Code exploration tools after recall", () => {
    test("increments codeToolsSinceLastCogWrite", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { args: { filePath: "/test.ts" } };

      await hook(input, output);

      expect(state.codeToolsSinceLastCogWrite).toBe(1);
      expect(state.recallViolationCount).toBe(0);
    });

    test("does not throw with any enforcement mode", async () => {
      const modes: Array<Config["enforcement"]> = ["off", "soft", "hard", "escalating"];

      for (const enforcement of modes) {
        stateManager = new StateManager();
        config.enforcement = enforcement;
        hook = createToolBeforeHook(config, stateManager);

        const state = stateManager.getOrCreate("test-session");
        state.cogRecallDone = true;

        const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
        const output = { args: { filePath: "/test.ts" } };

        await hook(input, output);

        expect(state.codeToolsSinceLastCogWrite).toBe(1);
      }
    });
  });

  describe("Non-code, non-cog tools", () => {
    test("does not modify state or throw", async () => {
      const input = { tool: "task", sessionID: "test-session", callID: "call-1" };
      const output = { args: {} };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(false);
      expect(state?.recallViolationCount).toBe(0);
      expect(state?.cogToolCalls).toHaveLength(0);
      expect(state?.codeToolsSinceLastCogWrite).toBe(0);
    });

    test("updates lastToolCallAt", async () => {
      const before = Date.now();
      const input = { tool: "task", sessionID: "test-session", callID: "call-1" };
      const output = { args: {} };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.lastToolCallAt).toBeGreaterThanOrEqual(before);
    });
  });

  describe("Session state tracking", () => {
    test("creates session state on first call", async () => {
      expect(stateManager.get("new-session")).toBeUndefined();

      const input = { tool: "cog_recall", sessionID: "new-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      await hook(input, output);

      expect(stateManager.get("new-session")).toBeDefined();
    });

    test("updates lastToolCallAt on every call", async () => {
      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      const before = Date.now();
      await hook(input, output);
      const after = Date.now();

      const state = stateManager.get("test-session");
      expect(state?.lastToolCallAt).toBeGreaterThanOrEqual(before);
      expect(state?.lastToolCallAt).toBeLessThanOrEqual(after);
    });

    test("tracks multiple Cog tool calls", async () => {
      const input1 = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const input2 = { tool: "cog_learn", sessionID: "test-session", callID: "call-2" };
      const output = { args: {} };

      await hook(input1, output);
      await hook(input2, output);

      const state = stateManager.get("test-session");
      expect(state?.cogToolCalls).toHaveLength(2);
      expect(state?.cogToolCalls[0].tool).toBe("cog_recall");
      expect(state?.cogToolCalls[1].tool).toBe("cog_learn");
    });
  });

  describe("MCP prefix handling", () => {
    test("suffix matching when mcpPrefix is null", async () => {
      config.mcpPrefix = null;
      hook = createToolBeforeHook(config, stateManager);

      const input = { tool: "memory_cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      await hook(input, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(true);
    });

    test("exact matching when mcpPrefix is set", async () => {
      config.mcpPrefix = "cog";
      hook = createToolBeforeHook(config, stateManager);

      const input1 = { tool: "cog_cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { args: { query: "test" } };

      await hook(input1, output);

      const state = stateManager.get("test-session");
      expect(state?.cogRecallDone).toBe(true);

      const input2 = { tool: "memory_cog_recall", sessionID: "test-session-2", callID: "call-2" };

      config.enforcement = "hard";
      hook = createToolBeforeHook(config, stateManager);

      await hook(input2, output);

      const state2 = stateManager.get("test-session-2");
      expect(state2?.cogRecallDone).toBe(false);
    });
  });
});
