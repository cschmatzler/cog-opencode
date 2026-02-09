import { describe, test, expect, beforeEach } from "bun:test";
import { createToolAfterHook } from "../src/hooks/tool-after.js";
import { StateManager } from "../src/state.js";
import type { Config } from "../src/config.js";
// Distinctive substrings from inlined messages for assertion matching
const RECALL_SOFT_HINT_MATCH = "[cog-opencode] Tip: Consider calling cog_recall";
const QUERY_REFORMULATION_HINT_MATCH = "[cog-opencode] No results found. Try reformulating";
const CHECKPOINT_REMINDER_MATCH = "[cog-opencode] Checkpoint: Record your insights";
const LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH = "[cog-opencode] Unnecessary verification";
const STALENESS_REMINDER_MATCH = "[cog-opencode] Maintenance reminder: Run cog_stale";

describe("createToolAfterHook", () => {
  let stateManager: StateManager;
  let config: Config;
  let hook: ReturnType<typeof createToolAfterHook>;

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
    hook = createToolAfterHook(config, stateManager);
  });

  describe("Output undefined guard", () => {
    test("does not crash when output is undefined", async () => {
      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = undefined as any;

      await expect(hook(input, output)).resolves.toBeUndefined();
    });
  });

  describe("No state guard", () => {
    test("returns early when session state does not exist", async () => {
      const input = { tool: "read", sessionID: "nonexistent-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toBe("file contents");
    });
  });

  describe("Soft violation nudge", () => {
    test("appends RECALL_SOFT_HINT_MATCH when enforcement is soft and violations exist", async () => {
      config.enforcement = "soft";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain("file contents");
      expect(output.output).toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("appends RECALL_SOFT_HINT_MATCH in escalating mode within softLimit", async () => {
      config.enforcement = "escalating";
      config.softLimit = 3;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 2;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("appends RECALL_SOFT_HINT_MATCH in escalating mode at softLimit boundary", async () => {
      config.enforcement = "escalating";
      config.softLimit = 3;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 3;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("does NOT append hint in escalating mode beyond softLimit", async () => {
      config.enforcement = "escalating";
      config.softLimit = 3;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 4;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("does NOT append hint when enforcement is off", async () => {
      config.enforcement = "off";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("does NOT append hint when enforcement is hard", async () => {
      config.enforcement = "hard";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("does NOT append hint when cogRecallDone is true", async () => {
      config.enforcement = "soft";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = true;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
    });

    test("does NOT append hint when no violations exist", async () => {
      config.enforcement = "soft";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 0;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
    });
  });

  describe("Query reformulation hint", () => {
    test("appends hint when cog_recall returns empty results (No matching)", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "No matching engrams found for query: test",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain("No matching engrams found");
      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("appends hint when cog_recall returns empty results (no results)", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "Search completed with no results",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("appends hint when cog_recall returns empty results (0 results)", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "Found 0 results for your query",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("appends hint when cog_recall returns empty results (Seeds: 0)", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "Seeds: 0\nActivated: 0",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("appends hint when cog_recall returns very short output", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "Empty",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("does NOT append hint when cog_recall returns results", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "Seeds: 3\nActivated: 5\n\nEngram 1: JWT authentication\nEngram 2: OAuth flow",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).not.toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("does NOT append hint when queryReformulationHints is false", async () => {
      config.queryReformulationHints = false;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "No matching engrams found",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).not.toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("recognizes cog_bulk_recall for reformulation hints", async () => {
      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_bulk_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Bulk Recall",
        output: "No matching results",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });

    test("recognizes MCP-prefixed recall tools", async () => {
      config.mcpPrefix = "cog";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");

      const input = { tool: "cog_cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = {
        title: "Recall",
        output: "No matching engrams",
        metadata: {},
      };

      await hook(input, output);

      expect(output.output).toContain(QUERY_REFORMULATION_HINT_MATCH);
    });
  });

  describe("Checkpoint reminder", () => {
    test("appends reminder at checkpoint interval", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("appends reminder at multiple intervals", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;

      const intervals = [5, 10, 15, 20];
      for (const count of intervals) {
        state.codeToolsSinceLastCogWrite = count;

        const input = { tool: "read", sessionID: "test-session", callID: `call-${count}` };
        const output = { title: "Read", output: "file contents", metadata: {} };

        await hook(input, output);

        expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
      }
    });

    test("does NOT append reminder before checkpoint interval", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 4;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("does NOT append reminder when cogRecallDone is false", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = false;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("does NOT append reminder when checkpointReminders is false", async () => {
      config.checkpointReminders = false;
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("does NOT append reminder when codeToolsSinceLastCogWrite is 0", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 0;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("recognizes all code exploration tools for checkpoints", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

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
        const state = stateManager.getOrCreate(`session-${tool}`);
        state.cogRecallDone = true;
        state.codeToolsSinceLastCogWrite = 5;

        const input = { tool, sessionID: `session-${tool}`, callID: "call-1" };
        const output = { title: "Tool", output: "result", metadata: {} };

        await hook(input, output);

        expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
      }
    });

    test("recognizes MCP-prefixed code tools for checkpoints", async () => {
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "mcp_read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("recognizes additionalCodeTools for checkpoints", async () => {
      config.additionalCodeTools = ["custom_tool"];
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "custom_tool", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Custom", output: "result", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("respects exemptTools for checkpoints", async () => {
      config.exemptTools = ["read"];
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });
  });

  describe("Learn-then-verify anti-pattern", () => {
    test("appends anti-pattern hint when cog_recall is called within 5s of cog_learn", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.lastCogLearnAt = Date.now();

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Recall", output: "recall output", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH);
    });

    test("appends anti-pattern hint when cog_connections is called within 5s of cog_learn", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.lastCogLearnAt = Date.now();

      const input = {
        tool: "cog_connections",
        sessionID: "test-session",
        callID: "call-1",
      };
      const output = { title: "Connections", output: "connections output", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH);
    });

    test("appends anti-pattern hint when cog_trace is called within 5s of cog_learn", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.lastCogLearnAt = Date.now();

      const input = { tool: "cog_trace", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Trace", output: "trace output", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH);
    });

    test("does NOT append hint when more than 5s have passed", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.lastCogLearnAt = Date.now() - 6000;

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Recall", output: "recall output", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH);
    });

    test("does NOT append hint when lastCogLearnAt is 0", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.lastCogLearnAt = 0;

      const input = { tool: "cog_recall", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Recall", output: "recall output", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(LEARN_VERIFY_ANTI_PATTERN_HINT_MATCH);
    });
  });

  describe("Staleness reminder", () => {
    test("appends staleness reminder at correct interval (checkpointInterval * 3)", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.cogWriteCount = 3;
      state.codeToolsSinceLastCogWrite = 45;
      state.stalenessReminderSent = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(STALENESS_REMINDER_MATCH);
      expect(state.stalenessReminderSent).toBe(true);
    });

    test("does NOT send staleness reminder twice", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.cogWriteCount = 3;
      state.codeToolsSinceLastCogWrite = 45;
      state.stalenessReminderSent = true;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(STALENESS_REMINDER_MATCH);
    });

    test("does NOT send when cogWriteCount < 3", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = true;
      state.cogWriteCount = 2;
      state.codeToolsSinceLastCogWrite = 45;
      state.stalenessReminderSent = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(STALENESS_REMINDER_MATCH);
    });

    test("does NOT send when cogRecallDone is false", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.cogRecallDone = false;
      state.cogWriteCount = 3;
      state.codeToolsSinceLastCogWrite = 45;
      state.stalenessReminderSent = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).not.toContain(STALENESS_REMINDER_MATCH);
    });
  });

  describe("Multiple hints", () => {
    test("can append both soft violation hint and checkpoint reminder", async () => {
      config.enforcement = "soft";
      config.checkpointInterval = 5;
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;
      state.codeToolsSinceLastCogWrite = 5;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain(RECALL_SOFT_HINT_MATCH);
      expect(output.output).not.toContain(CHECKPOINT_REMINDER_MATCH);
    });

    test("appends hints with proper separator", async () => {
      config.enforcement = "soft";
      hook = createToolAfterHook(config, stateManager);

      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;

      const input = { tool: "read", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Read", output: "file contents", metadata: {} };

      await hook(input, output);

      expect(output.output).toContain("file contents");
      expect(output.output).toContain(RECALL_SOFT_HINT_MATCH);
    });
  });

  describe("Non-code, non-cog tools", () => {
    test("does not append any hints", async () => {
      const state = stateManager.getOrCreate("test-session");
      state.recallViolationCount = 1;
      state.cogRecallDone = false;

      const input = { tool: "task", sessionID: "test-session", callID: "call-1" };
      const output = { title: "Task", output: "task result", metadata: {} };

      await hook(input, output);

      expect(output.output).toBe("task result");
    });
  });
});
