import { describe, it, expect, beforeEach } from "bun:test";
import { StateManager, SessionState } from "../src/state";

describe("StateManager", () => {
  let manager: StateManager;

  beforeEach(() => {
    manager = new StateManager();
  });

  describe("getOrCreate", () => {
    it("creates state on first call with correct defaults", () => {
      const state = manager.getOrCreate("session-1");

      expect(state.cogRecallDone).toBe(false);
      expect(state.codeExplorationAttempted).toBe(false);
      expect(state.recallViolationCount).toBe(0);
      expect(state.cogWriteCount).toBe(0);
      expect(state.codeToolsSinceLastCogWrite).toBe(0);
      expect(state.consolidationChecked).toBe(false);
      expect(state.consolidationActioned).toBe(false);
      expect(state.cogToolCalls).toEqual([]);
      expect(state.lastInjectionAt).toBe(0);
      expect(state.lastToolCallAt).toBe(0);
      expect(state.lastCogLearnAt).toBe(0);
      expect(state.stalenessReminderSent).toBe(false);
      expect(state.createdAt).toBeGreaterThan(0);
    });

    it("returns same reference on second call", () => {
      const state1 = manager.getOrCreate("session-1");
      const state2 = manager.getOrCreate("session-1");

      expect(state1).toBe(state2);
    });

    it("creates separate state for different sessions", () => {
      const state1 = manager.getOrCreate("session-1");
      const state2 = manager.getOrCreate("session-2");

      expect(state1).not.toBe(state2);
      state1.cogRecallDone = true;
      expect(state2.cogRecallDone).toBe(false);
    });
  });

  describe("get", () => {
    it("returns undefined for unknown session", () => {
      const state = manager.get("unknown-session");
      expect(state).toBeUndefined();
    });

    it("returns state for existing session", () => {
      manager.getOrCreate("session-1");
      const state = manager.get("session-1");

      expect(state).toBeDefined();
      expect(state?.cogRecallDone).toBe(false);
    });
  });

  describe("delete", () => {
    it("removes state, get returns undefined after", () => {
      manager.getOrCreate("session-1");
      expect(manager.get("session-1")).toBeDefined();

      manager.delete("session-1");
      expect(manager.get("session-1")).toBeUndefined();
    });

    it("does not error when deleting non-existent session", () => {
      expect(() => manager.delete("unknown-session")).not.toThrow();
    });
  });

  describe("resetRecallState", () => {
    it("resets recall flags and violation count", () => {
      const state = manager.getOrCreate("session-1");
      state.cogRecallDone = true;
      state.codeExplorationAttempted = true;
      state.recallViolationCount = 5;

      manager.resetRecallState("session-1");

      expect(state.cogRecallDone).toBe(false);
      expect(state.codeExplorationAttempted).toBe(false);
      expect(state.recallViolationCount).toBe(0);
    });

    it("preserves cogWriteCount", () => {
      const state = manager.getOrCreate("session-1");
      state.cogWriteCount = 3;

      manager.resetRecallState("session-1");

      expect(state.cogWriteCount).toBe(3);
    });

    it("preserves cogToolCalls", () => {
      const state = manager.getOrCreate("session-1");
      state.cogToolCalls = [
        { tool: "cog_recall", timestamp: 1000 },
        { tool: "cog_learn", timestamp: 2000 },
      ];

      manager.resetRecallState("session-1");

      expect(state.cogToolCalls).toEqual([
        { tool: "cog_recall", timestamp: 1000 },
        { tool: "cog_learn", timestamp: 2000 },
      ]);
    });

    it("preserves consolidation flags", () => {
      const state = manager.getOrCreate("session-1");
      state.consolidationChecked = true;
      state.consolidationActioned = true;

      manager.resetRecallState("session-1");

      expect(state.consolidationChecked).toBe(true);
      expect(state.consolidationActioned).toBe(true);
    });

    it("preserves timestamps", () => {
      const state = manager.getOrCreate("session-1");
      const originalCreatedAt = state.createdAt;
      const originalLastToolCallAt = state.lastToolCallAt;

      manager.resetRecallState("session-1");

      expect(state.createdAt).toBe(originalCreatedAt);
      expect(state.lastToolCallAt).toBe(originalLastToolCallAt);
    });

    it("does nothing for non-existent session", () => {
      expect(() => manager.resetRecallState("unknown-session")).not.toThrow();
    });
  });

  describe("canInject", () => {
    it("returns false within cooldown window", () => {
      const state = manager.getOrCreate("session-1");
      state.lastInjectionAt = Date.now();

      const canInject = manager.canInject("session-1", 1000);
      expect(canInject).toBe(false);
    });

    it("returns true after cooldown expires", async () => {
      const state = manager.getOrCreate("session-1");
      state.lastInjectionAt = Date.now() - 2000;

      const canInject = manager.canInject("session-1", 1000);
      expect(canInject).toBe(true);
    });

    it("returns true for non-existent session", () => {
      const canInject = manager.canInject("unknown-session", 1000);
      expect(canInject).toBe(true);
    });

    it("returns true when lastInjectionAt is 0", () => {
      manager.getOrCreate("session-1");
      const canInject = manager.canInject("session-1", 1000);
      expect(canInject).toBe(true);
    });
  });

  describe("markInjection", () => {
    it("updates lastInjectionAt to current time", () => {
      const before = Date.now();
      manager.markInjection("session-1");
      const after = Date.now();

      const state = manager.get("session-1");
      expect(state?.lastInjectionAt).toBeGreaterThanOrEqual(before);
      expect(state?.lastInjectionAt).toBeLessThanOrEqual(after);
    });

    it("creates state if not exists", () => {
      expect(manager.get("session-1")).toBeUndefined();

      manager.markInjection("session-1");

      expect(manager.get("session-1")).toBeDefined();
    });

    it("updates existing state", () => {
      const state = manager.getOrCreate("session-1");
      state.lastInjectionAt = 0;

      manager.markInjection("session-1");

      expect(state.lastInjectionAt).toBeGreaterThan(0);
    });
  });

  describe("integration", () => {
    it("tracks multiple sessions independently", () => {
      const state1 = manager.getOrCreate("session-1");
      const state2 = manager.getOrCreate("session-2");

      state1.cogRecallDone = true;
      state1.cogWriteCount = 5;

      state2.cogRecallDone = false;
      state2.cogWriteCount = 2;

      expect(state1.cogRecallDone).toBe(true);
      expect(state1.cogWriteCount).toBe(5);
      expect(state2.cogRecallDone).toBe(false);
      expect(state2.cogWriteCount).toBe(2);
    });

    it("handles full workflow: create, modify, reset, delete", () => {
      const state = manager.getOrCreate("session-1");
      state.cogRecallDone = true;
      state.cogWriteCount = 3;
      state.recallViolationCount = 2;

      manager.resetRecallState("session-1");
      expect(state.cogRecallDone).toBe(false);
      expect(state.cogWriteCount).toBe(3);
      expect(state.recallViolationCount).toBe(0);

      manager.delete("session-1");
      expect(manager.get("session-1")).toBeUndefined();
    });
  });
});
