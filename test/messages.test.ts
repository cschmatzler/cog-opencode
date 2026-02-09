import { describe, it, expect } from "bun:test";
import {
  RECALL_BLOCK_REASON,
  RECALL_SOFT_HINT,
  QUERY_REFORMULATION_HINT,
  CHECKPOINT_REMINDER,
  LEARN_VERIFY_ANTI_PATTERN_HINT,
  STALENESS_REMINDER,
  CONSOLIDATION_REMINDER_PASSIVE,
  CONSOLIDATION_REMINDER_ACTIVE,
  SYSTEM_PROMPT,
  COMPACTION_CONTEXT,
} from "../src/messages";

describe("messages", () => {
  describe("RECALL_BLOCK_REASON", () => {
    it("includes tool name and violation count", () => {
      const message = RECALL_BLOCK_REASON(3, "cog_recall");
      expect(message).toContain("cog_recall");
      expect(message).toContain("3");
      expect(message).toContain("[cog-opencode]");
    });

    it("returns non-empty string", () => {
      const message = RECALL_BLOCK_REASON(1, "test_tool");
      expect(message.length).toBeGreaterThan(0);
    });
  });

  describe("RECALL_SOFT_HINT", () => {
    it("is a non-empty string", () => {
      expect(RECALL_SOFT_HINT.length).toBeGreaterThan(0);
    });

    it("contains cog_recall reference", () => {
      expect(RECALL_SOFT_HINT).toContain("cog_recall");
    });

    it("contains prefix", () => {
      expect(RECALL_SOFT_HINT).toContain("[cog-opencode]");
    });
  });

  describe("QUERY_REFORMULATION_HINT", () => {
    it("is a non-empty string", () => {
      expect(QUERY_REFORMULATION_HINT.length).toBeGreaterThan(0);
    });

    it("contains reformulation advice", () => {
      expect(QUERY_REFORMULATION_HINT).toContain("definition-style");
    });

    it("contains prefix", () => {
      expect(QUERY_REFORMULATION_HINT).toContain("[cog-opencode]");
    });
  });

  describe("CHECKPOINT_REMINDER", () => {
    it("is a non-empty string", () => {
      expect(CHECKPOINT_REMINDER.length).toBeGreaterThan(0);
    });

    it("contains cog_learn reference", () => {
      expect(CHECKPOINT_REMINDER).toContain("cog_learn");
    });

    it("contains prefix", () => {
      expect(CHECKPOINT_REMINDER).toContain("[cog-opencode]");
    });
  });

  describe("LEARN_VERIFY_ANTI_PATTERN_HINT", () => {
    it("is a non-empty string", () => {
      expect(LEARN_VERIFY_ANTI_PATTERN_HINT.length).toBeGreaterThan(0);
    });

    it("contains prefix", () => {
      expect(LEARN_VERIFY_ANTI_PATTERN_HINT).toContain("[cog-opencode]");
    });
  });

  describe("STALENESS_REMINDER", () => {
    it("is a non-empty string", () => {
      expect(STALENESS_REMINDER.length).toBeGreaterThan(0);
    });

    it("contains cog_stale reference", () => {
      expect(STALENESS_REMINDER).toContain("cog_stale");
    });

    it("contains prefix", () => {
      expect(STALENESS_REMINDER).toContain("[cog-opencode]");
    });
  });

  describe("CONSOLIDATION_REMINDER_PASSIVE", () => {
    it("is a non-empty string", () => {
      expect(CONSOLIDATION_REMINDER_PASSIVE.length).toBeGreaterThan(0);
    });

    it("contains cog_list_short_term reference", () => {
      expect(CONSOLIDATION_REMINDER_PASSIVE).toContain("cog_list_short_term");
    });

    it("contains cog_reinforce reference", () => {
      expect(CONSOLIDATION_REMINDER_PASSIVE).toContain("cog_reinforce");
    });

    it("contains prefix", () => {
      expect(CONSOLIDATION_REMINDER_PASSIVE).toContain("[cog-opencode]");
    });
  });

  describe("CONSOLIDATION_REMINDER_ACTIVE", () => {
    it("is a non-empty string", () => {
      expect(CONSOLIDATION_REMINDER_ACTIVE.length).toBeGreaterThan(0);
    });

    it("contains prefix", () => {
      expect(CONSOLIDATION_REMINDER_ACTIVE).toContain("[cog-opencode]");
    });
  });

  describe("SYSTEM_PROMPT", () => {
    it("is a non-empty string", () => {
      expect(SYSTEM_PROMPT.length).toBeGreaterThan(0);
    });

    it("contains cog_recall reference", () => {
      expect(SYSTEM_PROMPT).toContain("cog_recall");
    });

    it("contains consolidation reference", () => {
      expect(SYSTEM_PROMPT.toLowerCase()).toContain("consolidat");
    });

    it("contains enriched guidance sections", () => {
      expect(SYSTEM_PROMPT).toContain("chain_to");
      expect(SYSTEM_PROMPT).toContain("associations");
      expect(SYSTEM_PROMPT).toContain("Visual Indicators");
      expect(SYSTEM_PROMPT).toContain("Query Reformulation");
      expect(SYSTEM_PROMPT).toContain("Hub Node Pattern");
      expect(SYSTEM_PROMPT).toContain("Never Store");
    });
  });

  describe("COMPACTION_CONTEXT", () => {
    it("returns non-empty string", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: false,
        cogToolCalls: [],
        cogWriteCount: 0,
        consolidationChecked: false,
        consolidationActioned: false,
      });
      expect(context.length).toBeGreaterThan(0);
    });

    it("includes yes when cogRecallDone is true", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: true,
        cogToolCalls: [],
        cogWriteCount: 0,
        consolidationChecked: false,
        consolidationActioned: false,
      });
      expect(context).toContain("yes");
    });

    it("includes no when cogRecallDone is false", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: false,
        cogToolCalls: [],
        cogWriteCount: 0,
        consolidationChecked: false,
        consolidationActioned: false,
      });
      expect(context).toContain("no");
    });

    it("includes tool names when cogToolCalls provided", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: true,
        cogToolCalls: [{ tool: "cog_learn" }, { tool: "cog_recall" }],
        cogWriteCount: 2,
        consolidationChecked: true,
        consolidationActioned: true,
      });
      expect(context).toContain("cog_learn");
      expect(context).toContain("cog_recall");
    });

    it("includes memory count when cogWriteCount > 0", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: true,
        cogToolCalls: [],
        cogWriteCount: 5,
        consolidationChecked: false,
        consolidationActioned: false,
      });
      expect(context).toContain("5");
    });

    it("includes consolidation status", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: true,
        cogToolCalls: [],
        cogWriteCount: 0,
        consolidationChecked: true,
        consolidationActioned: true,
      });
      expect(context).toContain("reinforced");
    });

    it("contains prefix", () => {
      const context = COMPACTION_CONTEXT({
        cogRecallDone: false,
        cogToolCalls: [],
        cogWriteCount: 0,
        consolidationChecked: false,
        consolidationActioned: false,
      });
      expect(context).toContain("[cog-opencode]");
    });
  });
});
