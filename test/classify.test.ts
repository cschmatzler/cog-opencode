import { describe, it, expect } from "bun:test";
import {
  COG_TOOLS,
  COG_RECALL_TOOLS,
  COG_WRITE_TOOLS,
  COG_CONSOLIDATION_TOOLS,
  COG_VERIFY_AFTER_LEARN_TOOLS,
  CODE_EXPLORATION_TOOLS,
  ClassifyConfig,
  matchesCogTool,
  isCogTool,
  isCogRecallTool,
  isCogWriteTool,
  isCogConsolidationTool,
  isCogVerifyAfterLearnTool,
  isCogLearnTool,
  isCodeExplorationTool,
} from "../src/classify";

describe("Tool Classification", () => {
  const defaultConfig: ClassifyConfig = {
    mcpPrefix: null,
    additionalCodeTools: [],
    exemptTools: [],
  };

  describe("Tool Group Constants", () => {
    it("COG_TOOLS contains all expected Cog tool suffixes", () => {
      expect(COG_TOOLS).toContain("cog_recall");
      expect(COG_TOOLS).toContain("cog_learn");
      expect(COG_TOOLS).toContain("cog_associate");
      expect(COG_TOOLS).toContain("cog_update");
      expect(COG_TOOLS).toContain("cog_trace");
      expect(COG_TOOLS).toContain("cog_connections");
      expect(COG_TOOLS).toContain("cog_unlink");
      expect(COG_TOOLS).toContain("cog_list_short_term");
      expect(COG_TOOLS).toContain("cog_reinforce");
      expect(COG_TOOLS).toContain("cog_flush");
      expect(COG_TOOLS).toContain("cog_verify");
      expect(COG_TOOLS).toContain("cog_stale");
      expect(COG_TOOLS).toContain("cog_get");
      expect(COG_TOOLS).toContain("cog_bulk_learn");
      expect(COG_TOOLS).toContain("cog_bulk_associate");
      expect(COG_TOOLS).toContain("cog_bulk_recall");
      expect(COG_TOOLS).toContain("cog_orphans");
      expect(COG_TOOLS).toContain("cog_connectivity");
      expect(COG_TOOLS).toContain("cog_list_terms");
      expect(COG_TOOLS).toContain("cog_stats");
      expect(COG_TOOLS).toContain("cog_bootstrap");
    });

    it("COG_RECALL_TOOLS contains recall-specific tools", () => {
      expect(COG_RECALL_TOOLS).toEqual(["cog_recall", "cog_bulk_recall"]);
    });

    it("COG_WRITE_TOOLS contains write-specific tools", () => {
      expect(COG_WRITE_TOOLS).toContain("cog_learn");
      expect(COG_WRITE_TOOLS).toContain("cog_associate");
      expect(COG_WRITE_TOOLS).toContain("cog_update");
      expect(COG_WRITE_TOOLS).toContain("cog_unlink");
      expect(COG_WRITE_TOOLS).toContain("cog_reinforce");
      expect(COG_WRITE_TOOLS).toContain("cog_flush");
      expect(COG_WRITE_TOOLS).toContain("cog_verify");
      expect(COG_WRITE_TOOLS).toContain("cog_bulk_learn");
      expect(COG_WRITE_TOOLS).toContain("cog_bulk_associate");
    });

    it("COG_CONSOLIDATION_TOOLS contains consolidation tools", () => {
      expect(COG_CONSOLIDATION_TOOLS).toEqual(["cog_list_short_term"]);
    });

    it("COG_VERIFY_AFTER_LEARN_TOOLS contains anti-pattern verify tools", () => {
      expect(COG_VERIFY_AFTER_LEARN_TOOLS).toEqual([
        "cog_recall",
        "cog_bulk_recall",
        "cog_connections",
        "cog_trace",
      ]);
    });

    it("CODE_EXPLORATION_TOOLS contains code tools", () => {
      expect(CODE_EXPLORATION_TOOLS).toContain("read");
      expect(CODE_EXPLORATION_TOOLS).toContain("glob");
      expect(CODE_EXPLORATION_TOOLS).toContain("grep");
      expect(CODE_EXPLORATION_TOOLS).toContain("bash");
      expect(CODE_EXPLORATION_TOOLS).toContain("write");
      expect(CODE_EXPLORATION_TOOLS).toContain("edit");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_goto_definition");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_find_references");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_symbols");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_diagnostics");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_rename");
      expect(CODE_EXPLORATION_TOOLS).toContain("lsp_prepare_rename");
      expect(CODE_EXPLORATION_TOOLS).toContain("ast_grep_search");
      expect(CODE_EXPLORATION_TOOLS).toContain("ast_grep_replace");
    });

    it("COG_WRITE_TOOLS is a subset of COG_TOOLS", () => {
      COG_WRITE_TOOLS.forEach((tool) => {
        expect(COG_TOOLS).toContain(tool);
      });
    });

    it("COG_RECALL_TOOLS is a subset of COG_TOOLS", () => {
      COG_RECALL_TOOLS.forEach((tool) => {
        expect(COG_TOOLS).toContain(tool);
      });
    });
  });

  describe("matchesCogTool", () => {
    it("matches exact suffix when mcpPrefix is null", () => {
      expect(matchesCogTool("cog_recall", "cog_recall", null)).toBe(true);
      expect(matchesCogTool("cog_learn", "cog_learn", null)).toBe(true);
    });

    it("matches suffix with underscore prefix when mcpPrefix is null", () => {
      expect(matchesCogTool("cog_cog_recall", "cog_recall", null)).toBe(true);
      expect(matchesCogTool("memory_cog_recall", "cog_recall", null)).toBe(true);
      expect(matchesCogTool("custom_server_cog_learn", "cog_learn", null)).toBe(
        true
      );
    });

    it("matches exact prefix when mcpPrefix is set", () => {
      expect(matchesCogTool("cog_cog_recall", "cog_recall", "cog")).toBe(true);
      expect(matchesCogTool("memory_cog_recall", "cog_recall", "memory")).toBe(
        true
      );
    });

    it("rejects mismatched prefix when mcpPrefix is set", () => {
      expect(matchesCogTool("memory_cog_recall", "cog_recall", "cog")).toBe(
        false
      );
      expect(matchesCogTool("cog_cog_recall", "cog_recall", "memory")).toBe(
        false
      );
    });

    it("does not match partial suffix in middle of name", () => {
      expect(matchesCogTool("not_cog_recall_tool", "cog_recall", null)).toBe(
        false
      );
      expect(matchesCogTool("prefix_cog_recall", "cog_recall", null)).toBe(true);
    });

    it("returns false for empty string", () => {
      expect(matchesCogTool("", "cog_recall", null)).toBe(false);
      expect(matchesCogTool("cog_recall", "", null)).toBe(false);
    });
  });

  describe("isCogTool", () => {
    it("recognizes all COG_TOOLS entries", () => {
      COG_TOOLS.forEach((tool) => {
        expect(isCogTool(tool, defaultConfig)).toBe(true);
      });
    });

    it("recognizes MCP-prefixed Cog tools", () => {
      expect(isCogTool("cog_cog_recall", defaultConfig)).toBe(true);
      expect(isCogTool("memory_cog_learn", defaultConfig)).toBe(true);
    });

    it("rejects non-Cog tools", () => {
      expect(isCogTool("read", defaultConfig)).toBe(false);
      expect(isCogTool("bash", defaultConfig)).toBe(false);
      expect(isCogTool("unknown_tool", defaultConfig)).toBe(false);
    });

    it("respects mcpPrefix for exact matching", () => {
      const cogPrefixConfig: ClassifyConfig = {
        mcpPrefix: "cog",
        additionalCodeTools: [],
        exemptTools: [],
      };
      expect(isCogTool("cog_cog_recall", cogPrefixConfig)).toBe(true);
      expect(isCogTool("memory_cog_recall", cogPrefixConfig)).toBe(false);
    });
  });

  describe("isCogRecallTool", () => {
    it("recognizes recall tools", () => {
      expect(isCogRecallTool("cog_recall", defaultConfig)).toBe(true);
      expect(isCogRecallTool("cog_bulk_recall", defaultConfig)).toBe(true);
    });

    it("recognizes MCP-prefixed recall tools", () => {
      expect(isCogRecallTool("cog_cog_recall", defaultConfig)).toBe(true);
      expect(isCogRecallTool("memory_cog_bulk_recall", defaultConfig)).toBe(true);
    });

    it("rejects non-recall Cog tools", () => {
      expect(isCogRecallTool("cog_learn", defaultConfig)).toBe(false);
      expect(isCogRecallTool("cog_associate", defaultConfig)).toBe(false);
    });

    it("rejects code exploration tools", () => {
      expect(isCogRecallTool("read", defaultConfig)).toBe(false);
      expect(isCogRecallTool("bash", defaultConfig)).toBe(false);
    });
  });

  describe("isCogWriteTool", () => {
    it("recognizes write tools", () => {
      expect(isCogWriteTool("cog_learn", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_associate", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_update", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_unlink", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_reinforce", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_flush", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_verify", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_bulk_learn", defaultConfig)).toBe(true);
      expect(isCogWriteTool("cog_bulk_associate", defaultConfig)).toBe(true);
    });

    it("recognizes MCP-prefixed write tools", () => {
      expect(isCogWriteTool("cog_cog_learn", defaultConfig)).toBe(true);
      expect(isCogWriteTool("memory_cog_associate", defaultConfig)).toBe(true);
    });

    it("rejects recall tools", () => {
      expect(isCogWriteTool("cog_recall", defaultConfig)).toBe(false);
      expect(isCogWriteTool("cog_bulk_recall", defaultConfig)).toBe(false);
    });

    it("rejects consolidation tools", () => {
      expect(isCogWriteTool("cog_list_short_term", defaultConfig)).toBe(false);
    });
  });

  describe("isCogConsolidationTool", () => {
    it("recognizes consolidation tools", () => {
      expect(isCogConsolidationTool("cog_list_short_term", defaultConfig)).toBe(
        true
      );
    });

    it("recognizes MCP-prefixed consolidation tools", () => {
      expect(
        isCogConsolidationTool("cog_cog_list_short_term", defaultConfig)
      ).toBe(true);
      expect(
        isCogConsolidationTool("memory_cog_list_short_term", defaultConfig)
      ).toBe(true);
    });

    it("rejects other Cog tools", () => {
      expect(isCogConsolidationTool("cog_recall", defaultConfig)).toBe(false);
      expect(isCogConsolidationTool("cog_learn", defaultConfig)).toBe(false);
    });
  });

  describe("isCogVerifyAfterLearnTool", () => {
    it("recognizes verify-after-learn tools", () => {
      expect(isCogVerifyAfterLearnTool("cog_recall", defaultConfig)).toBe(true);
      expect(isCogVerifyAfterLearnTool("cog_bulk_recall", defaultConfig)).toBe(
        true
      );
      expect(isCogVerifyAfterLearnTool("cog_connections", defaultConfig)).toBe(
        true
      );
      expect(isCogVerifyAfterLearnTool("cog_trace", defaultConfig)).toBe(true);
    });

    it("rejects non-verify tools", () => {
      expect(isCogVerifyAfterLearnTool("cog_learn", defaultConfig)).toBe(false);
      expect(isCogVerifyAfterLearnTool("cog_verify", defaultConfig)).toBe(false);
      expect(isCogVerifyAfterLearnTool("read", defaultConfig)).toBe(false);
    });
  });

  describe("isCogLearnTool", () => {
    it("recognizes cog learn tools", () => {
      expect(isCogLearnTool("cog_learn", defaultConfig)).toBe(true);
      expect(isCogLearnTool("cog_bulk_learn", defaultConfig)).toBe(true);
    });

    it("rejects non-learn tools", () => {
      expect(isCogLearnTool("cog_recall", defaultConfig)).toBe(false);
      expect(isCogLearnTool("cog_associate", defaultConfig)).toBe(false);
      expect(isCogLearnTool("read", defaultConfig)).toBe(false);
    });
  });

  describe("isCodeExplorationTool", () => {
    it("recognizes code exploration tools", () => {
      expect(isCodeExplorationTool("read", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("glob", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("grep", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("bash", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("write", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("edit", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("lsp_goto_definition", defaultConfig)).toBe(
        true
      );
      expect(isCodeExplorationTool("lsp_find_references", defaultConfig)).toBe(
        true
      );
      expect(isCodeExplorationTool("lsp_symbols", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("lsp_diagnostics", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("lsp_rename", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("lsp_prepare_rename", defaultConfig)).toBe(
        true
      );
      expect(isCodeExplorationTool("ast_grep_search", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("ast_grep_replace", defaultConfig)).toBe(true);
    });

    it("recognizes MCP-prefixed code exploration tools", () => {
      expect(isCodeExplorationTool("mcp_read", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("mcp_bash", defaultConfig)).toBe(true);
      expect(isCodeExplorationTool("custom_grep", defaultConfig)).toBe(true);
    });

    it("rejects Cog tools", () => {
      expect(isCodeExplorationTool("cog_recall", defaultConfig)).toBe(false);
      expect(isCodeExplorationTool("cog_learn", defaultConfig)).toBe(false);
    });

    it("rejects unknown tools", () => {
      expect(isCodeExplorationTool("unknown_tool", defaultConfig)).toBe(false);
      expect(isCodeExplorationTool("random_function", defaultConfig)).toBe(false);
    });

    it("respects exemptTools list", () => {
      const exemptConfig: ClassifyConfig = {
        mcpPrefix: null,
        additionalCodeTools: [],
        exemptTools: ["read"],
      };
      expect(isCodeExplorationTool("read", exemptConfig)).toBe(false);
      expect(isCodeExplorationTool("mcp_read", exemptConfig)).toBe(false);
      expect(isCodeExplorationTool("grep", exemptConfig)).toBe(true);
    });

    it("recognizes additionalCodeTools", () => {
      const additionalConfig: ClassifyConfig = {
        mcpPrefix: null,
        additionalCodeTools: ["custom_search", "my_tool"],
        exemptTools: [],
      };
      expect(isCodeExplorationTool("custom_search", additionalConfig)).toBe(true);
      expect(isCodeExplorationTool("my_tool", additionalConfig)).toBe(true);
      expect(isCodeExplorationTool("mcp_custom_search", additionalConfig)).toBe(
        true
      );
    });

    it("exempts tools before checking additional tools", () => {
      const config: ClassifyConfig = {
        mcpPrefix: null,
        additionalCodeTools: ["read"],
        exemptTools: ["read"],
      };
      expect(isCodeExplorationTool("read", config)).toBe(false);
    });

    it("returns false for empty string", () => {
      expect(isCodeExplorationTool("", defaultConfig)).toBe(false);
    });
  });

  describe("Tool Group Relationships", () => {
    it("COG_RECALL_TOOLS and COG_WRITE_TOOLS do not overlap", () => {
      const recallSet = new Set(COG_RECALL_TOOLS);
      const writeSet = new Set(COG_WRITE_TOOLS);
      const overlap = [...recallSet].filter((tool) => writeSet.has(tool));
      expect(overlap.length).toBe(0);
    });

    it("COG_CONSOLIDATION_TOOLS does not overlap with recall or write tools", () => {
      const consolidationSet = new Set(COG_CONSOLIDATION_TOOLS);
      const recallSet = new Set(COG_RECALL_TOOLS);
      const writeSet = new Set(COG_WRITE_TOOLS);

      const overlapRecall = [...consolidationSet].filter((tool) =>
        recallSet.has(tool)
      );
      const overlapWrite = [...consolidationSet].filter((tool) =>
        writeSet.has(tool)
      );

      expect(overlapRecall.length).toBe(0);
      expect(overlapWrite.length).toBe(0);
    });

    it("CODE_EXPLORATION_TOOLS does not overlap with COG_TOOLS", () => {
      const codeSet = new Set(CODE_EXPLORATION_TOOLS);
      const cogSet = new Set(COG_TOOLS);
      const overlap = [...codeSet].filter((tool) => cogSet.has(tool));
      expect(overlap.length).toBe(0);

      const verifyAfterLearnSet = new Set(COG_VERIFY_AFTER_LEARN_TOOLS);
      const verifyOverlap = [...codeSet].filter((tool) =>
        verifyAfterLearnSet.has(tool)
      );
      expect(verifyOverlap.length).toBe(0);
    });
  });
});
