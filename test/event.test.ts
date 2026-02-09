import { describe, test, expect, beforeEach } from "bun:test";
import { createEventHook } from "../src/hooks/event.js";
import { StateManager } from "../src/state.js";
import type { Config } from "../src/config.js";
const CONSOLIDATION_REMINDER_PASSIVE = `[cog-opencode] Session consolidation: Call cog_list_short_term to review your recent memories. Then:
- Call cog_reinforce on valid, useful memories to make them permanent
- Call cog_flush on incorrect or outdated memories to clean up`;

const CONSOLIDATION_REMINDER_ACTIVE = `[cog-opencode] Active consolidation: Review your short-term memories now. Call cog_list_short_term, then cog_reinforce (valid) or cog_flush (invalid) to consolidate your learning.`;

describe("createEventHook", () => {
  let stateManager: StateManager;
  let config: Config;
  let mockClient: any;
  let promptCalls: any[];

  beforeEach(() => {
    stateManager = new StateManager();
    config = {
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
    promptCalls = [];
    mockClient = {
      session: {
        prompt: async (opts: any) => {
          promptCalls.push(opts);
        },
      },
    };
  });

  describe("session.created", () => {
    test("initializes state for new session", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-1";

      await hook({
        event: {
          type: "session.created",
          properties: { info: { id: sessionID } },
        },
      });

      const state = stateManager.get(sessionID);
      expect(state).toBeDefined();
      expect(state?.cogRecallDone).toBe(false);
      expect(state?.cogWriteCount).toBe(0);
    });

    test("initializes state even with parentID present", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-2";

      await hook({
        event: {
          type: "session.created",
          properties: { info: { id: sessionID, parentID: "parent-session" } },
        },
      });

      const state = stateManager.get(sessionID);
      expect(state).toBeDefined();
    });

    test("handles missing sessionID gracefully", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await hook({
        event: {
          type: "session.created",
          properties: { info: {} },
        },
      });

      expect(stateManager.get("undefined")).toBeUndefined();
    });
  });

  describe("session.idle", () => {
    test("sends passive reminder when cogWriteCount > 0 and not checked", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-3";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(1);
      expect(promptCalls[0].path.id).toBe(sessionID);
      expect(promptCalls[0].body.noReply).toBe(true);
      expect(promptCalls[0].body.parts[0].text).toBe(
        CONSOLIDATION_REMINDER_PASSIVE
      );
    });

    test("sends active reminder when activeConsolidation=true", async () => {
      config.activeConsolidation = true;
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-4";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 3;
      state.consolidationChecked = false;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(1);
      expect(promptCalls[0].body.noReply).toBeUndefined();
      expect(promptCalls[0].body.parts[0].text).toBe(
        CONSOLIDATION_REMINDER_ACTIVE
      );
    });

    test("does not send reminder when cogWriteCount is 0", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-5";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 0;
      state.consolidationChecked = false;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(0);
    });

    test("does not send reminder when consolidationChecked is true", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-6";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = true;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(0);
    });

    test("does not send reminder when consolidationReminder=false", async () => {
      config.consolidationReminder = false;
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-7";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(0);
    });

    test("does not send reminder within cooldown period", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-8";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;
      state.lastInjectionAt = Date.now();

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(0);
    });

    test("sends reminder after cooldown period", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-9";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;
      state.lastInjectionAt = Date.now() - 6000;

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(promptCalls.length).toBe(1);
    });

    test("marks injection after sending reminder", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-10";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;
      const beforeTime = Date.now();

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID },
        },
      });

      expect(state.lastInjectionAt).toBeGreaterThanOrEqual(beforeTime);
    });

    test("does not crash when client.session.prompt throws", async () => {
      mockClient.session.prompt = async () => {
        throw new Error("Network error");
      };

      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-11";

      const state = stateManager.getOrCreate(sessionID);
      state.cogWriteCount = 5;
      state.consolidationChecked = false;

      await expect(
        hook({
          event: {
            type: "session.idle",
            properties: { sessionID },
          },
        })
      ).resolves.toBeUndefined();
    });

    test("handles missing state gracefully", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await hook({
        event: {
          type: "session.idle",
          properties: { sessionID: "non-existent" },
        },
      });

      expect(promptCalls.length).toBe(0);
    });
  });

  describe("session.compacted", () => {
    test("resets recall state when resetOnCompaction=true", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-12";

      const state = stateManager.getOrCreate(sessionID);
      state.cogRecallDone = true;
      state.codeExplorationAttempted = true;
      state.recallViolationCount = 5;
      state.cogWriteCount = 10;

      await hook({
        event: {
          type: "session.compacted",
          properties: { sessionID },
        },
      });

      expect(state.cogRecallDone).toBe(false);
      expect(state.codeExplorationAttempted).toBe(false);
      expect(state.recallViolationCount).toBe(0);
      expect(state.cogWriteCount).toBe(10);
    });

    test("does not reset when resetOnCompaction=false", async () => {
      config.resetOnCompaction = false;
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-13";

      const state = stateManager.getOrCreate(sessionID);
      state.cogRecallDone = true;
      state.codeExplorationAttempted = true;
      state.recallViolationCount = 5;

      await hook({
        event: {
          type: "session.compacted",
          properties: { sessionID },
        },
      });

      expect(state.cogRecallDone).toBe(true);
      expect(state.codeExplorationAttempted).toBe(true);
      expect(state.recallViolationCount).toBe(5);
    });

    test("handles missing sessionID gracefully", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: {
            type: "session.compacted",
            properties: {},
          },
        })
      ).resolves.toBeUndefined();
    });
  });

  describe("session.deleted", () => {
    test("removes session state", async () => {
      const hook = createEventHook(config, stateManager, mockClient);
      const sessionID = "test-session-14";

      stateManager.getOrCreate(sessionID);
      expect(stateManager.get(sessionID)).toBeDefined();

      await hook({
        event: {
          type: "session.deleted",
          properties: { info: { id: sessionID } },
        },
      });

      expect(stateManager.get(sessionID)).toBeUndefined();
    });

    test("handles non-existent session gracefully", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: {
            type: "session.deleted",
            properties: { info: { id: "non-existent" } },
          },
        })
      ).resolves.toBeUndefined();
    });
  });

  describe("unknown events", () => {
    test("ignores unknown event types without crashing", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: {
            type: "session.unknown",
            properties: { sessionID: "test" },
          },
        })
      ).resolves.toBeUndefined();
    });

    test("handles missing event type", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: {
            properties: { sessionID: "test" },
          },
        })
      ).resolves.toBeUndefined();
    });

    test("handles null event", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: null,
        })
      ).resolves.toBeUndefined();
    });

    test("handles undefined event", async () => {
      const hook = createEventHook(config, stateManager, mockClient);

      await expect(
        hook({
          event: undefined,
        })
      ).resolves.toBeUndefined();
    });
  });
});
