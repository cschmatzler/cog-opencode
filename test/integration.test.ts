/**
 * Integration smoke test for cog-opencode plugin
 * Simulates a complete plugin lifecycle with realistic tool call sequences
 */

import { describe, test, expect } from "bun:test";
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import CogPlugin from "../src/index.js";
// Distinctive substrings from inlined messages for assertion matching
const RECALL_SOFT_HINT_MATCH = "[cog-opencode] Tip: Consider calling cog_recall";
const CHECKPOINT_REMINDER_MATCH = "[cog-opencode] Checkpoint: Record your insights";
const CONSOLIDATION_REMINDER_PASSIVE_MATCH = "[cog-opencode] Session consolidation: Call cog_list_short_term";
const SYSTEM_PROMPT_MATCH = "# Cog Memory System";

describe("Integration: Complete plugin lifecycle", () => {
  test("Complete lifecycle simulation with escalating enforcement", async () => {
    // Setup: Create mock client and input
    const promptCalls: any[] = [];
    const mockClient = {
      session: {
        prompt: async (opts: any) => {
          promptCalls.push(opts);
        },
      },
    };

    const mockInput = {
      client: mockClient,
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    // Step 1: Create plugin with default config (escalating enforcement)
    const hooks = await CogPlugin(mockInput);

    // Verify hooks exist
    expect(hooks["tool.execute.before"]).toBeDefined();
    expect(hooks["tool.execute.after"]).toBeDefined();
    expect(hooks["event"]).toBeDefined();

    // Step 2: Simulate session.created event
    await hooks.event({
      event: {
        type: "session.created",
        properties: { info: { id: "test-session-1" } },
      },
    });

    // Step 3: Simulate tool.execute.before with read tool (first violation, count=1 <= softLimit=3)
    const beforeHook = hooks["tool.execute.before"];
    const afterHook = hooks["tool.execute.after"];

    // First violation - should NOT throw (soft nudge)
    await expect(
      beforeHook(
        { tool: "read", sessionID: "test-session-1", callID: "call-1" },
        { args: {} }
      )
    ).resolves.toBeUndefined();

    // Step 4: Simulate tool.execute.after with read tool - should have RECALL_SOFT_HINT_MATCH appended
    const output1 = { title: "Read", output: "File contents here", metadata: {} };
    await afterHook(
      { tool: "read", sessionID: "test-session-1", callID: "call-1" },
      output1
    );
    expect(output1.output).toContain(RECALL_SOFT_HINT_MATCH);

    // Step 5: Simulate tool.execute.before with cog_cog_recall (Cog tool always allowed)
    await expect(
      beforeHook(
        { tool: "cog_cog_recall", sessionID: "test-session-1", callID: "call-2" },
        { args: {} }
      )
    ).resolves.toBeUndefined();

    // Step 6: Simulate tool.execute.after with cog_cog_recall and non-empty output - no hint appended
    const output2 = {
      title: "Recall",
      output: "Seeds: 3\nActivated: 5\nResults here",
      metadata: {},
    };
    await afterHook(
      { tool: "cog_cog_recall", sessionID: "test-session-1", callID: "call-2" },
      output2
    );
    expect(output2.output).not.toContain(RECALL_SOFT_HINT_MATCH);

    // Step 7: Simulate tool.execute.before with read - should NOT throw (recall done now)
    await expect(
      beforeHook(
        { tool: "read", sessionID: "test-session-1", callID: "call-3" },
        { args: {} }
      )
    ).resolves.toBeUndefined();

    // Step 8: Simulate tool.execute.before with cog_cog_learn - should NOT throw
    await expect(
      beforeHook(
        { tool: "cog_cog_learn", sessionID: "test-session-1", callID: "call-4" },
        { args: {} }
      )
    ).resolves.toBeUndefined();

    // Step 9: Simulate 15x tool.execute.before + tool.execute.after with read
    // Checkpoint reminder should appear at interval 15
    for (let i = 0; i < 15; i++) {
      await beforeHook(
        { tool: "read", sessionID: "test-session-1", callID: `call-read-${i}` },
        { args: {} }
      );

      const output = { title: "Read", output: "File contents", metadata: {} };
      await afterHook(
        { tool: "read", sessionID: "test-session-1", callID: `call-read-${i}` },
        output
      );

      // Check for checkpoint reminder at interval 15
      if (i === 14) {
        expect(output.output).toContain(CHECKPOINT_REMINDER_MATCH);
      }
    }

    // Step 10: Simulate session.idle event - consolidation reminder injected
    await hooks.event({
      event: {
        type: "session.idle",
        properties: { sessionID: "test-session-1" },
      },
    });

    // Verify mock client received correct prompt call with noReply=true
    expect(promptCalls.length).toBe(1);
    expect(promptCalls[0].path.id).toBe("test-session-1");
    expect(promptCalls[0].body.noReply).toBe(true);
    expect(promptCalls[0].body.parts[0].text).toContain(CONSOLIDATION_REMINDER_PASSIVE_MATCH);
  });

  test("Hard block in escalating mode after softLimit violations", async () => {
    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Initialize session
    await hooks.event({
      event: {
        type: "session.created",
        properties: { info: { id: "test-session-2" } },
      },
    });

    const beforeHook = hooks["tool.execute.before"];

    // First 3 violations should NOT throw (soft nudges)
    for (let i = 1; i <= 3; i++) {
      await expect(
        beforeHook(
          { tool: "read", sessionID: "test-session-2", callID: `call-${i}` },
          { args: {} }
        )
      ).resolves.toBeUndefined();
    }

    // 4th violation should throw (hard block)
    await expect(
      beforeHook(
        { tool: "read", sessionID: "test-session-2", callID: "call-4" },
        { args: {} }
      )
    ).rejects.toThrow(/cog-opencode.*Hard block/);
  });

  test("Enforcement 'off' - no throw, no hints", async () => {
    // Create temp directory with config file
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ enforcement: "off" }));

    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Initialize session
    await hooks.event({
      event: {
        type: "session.created",
        properties: { info: { id: "test-session-3" } },
      },
    });

    const beforeHook = hooks["tool.execute.before"];
    const afterHook = hooks["tool.execute.after"];

    // Code tool before recall - should NOT throw
    await expect(
      beforeHook(
        { tool: "read", sessionID: "test-session-3", callID: "call-1" },
        { args: {} }
      )
    ).resolves.toBeUndefined();

    // After hook - should NOT append hint
    const output = { title: "Read", output: "File contents", metadata: {} };
    await afterHook(
      { tool: "read", sessionID: "test-session-3", callID: "call-1" },
      output
    );
    expect(output.output).not.toContain(RECALL_SOFT_HINT_MATCH);
  });

  test("customTools=false - no tool key in hooks", async () => {
    // Create temp directory with config file
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ customTools: false }));

    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Verify hooks has NO "tool" key
    expect(hooks.tool).toBeUndefined();
  });

  test("systemPrompt=false - no system prompt hook", async () => {
    // Create temp directory with config file
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ systemPrompt: false }));

    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Verify hooks has NO "experimental.chat.system.transform" key
    expect(hooks["experimental.chat.system.transform"]).toBeUndefined();
  });

  test("System prompt injection", async () => {
    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Call system prompt hook with existing system prompt
    const output = { system: ["existing prompt"] };
    await hooks["experimental.chat.system.transform"](
      { sessionID: "test-session-4", model: {} },
      output
    );

    // Verify output.system has 2 entries, second contains "Cog"
    expect(output.system.length).toBe(2);
    expect(output.system[0]).toBe("existing prompt");
    expect(output.system[1]).toContain("Cog");
    expect(output.system[1]).toContain(SYSTEM_PROMPT_MATCH);
  });

  test("Compaction context injection", async () => {
    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Initialize session and simulate some tool calls
    await hooks.event({
      event: {
        type: "session.created",
        properties: { info: { id: "test-session-5" } },
      },
    });

    // Simulate cog_recall and cog_learn
    await hooks["tool.execute.before"](
      { tool: "cog_cog_recall", sessionID: "test-session-5", callID: "call-1" },
      { args: {} }
    );
    await hooks["tool.execute.before"](
      { tool: "cog_cog_learn", sessionID: "test-session-5", callID: "call-2" },
      { args: {} }
    );

    // Call compaction hook
    const output = { context: ["existing context"] };
    await hooks["experimental.session.compacting"](
      { sessionID: "test-session-5" },
      output
    );

    // Verify output.context has 2 entries with Cog state info
    expect(output.context.length).toBe(2);
    expect(output.context[0]).toBe("existing context");
    expect(output.context[1]).toContain("cog-opencode");
    expect(output.context[1]).toContain("cog_recall called: yes");
    expect(output.context[1]).toContain("Memories created: yes");
  });

  test("Unknown event type - no crash", async () => {
    const mockClient = { session: { prompt: async () => {} } };
    const mockInput = {
      client: mockClient,
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await CogPlugin(mockInput);

    // Call event hook with unknown event type - should not throw
    await expect(
      hooks.event({
        event: {
          type: "unknown.event",
          properties: {},
        },
      })
    ).resolves.toBeUndefined();
  });
});
