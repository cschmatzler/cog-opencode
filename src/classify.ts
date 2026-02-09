/**
 * Tool classification module for cog-opencode plugin
 * Provides constants for tool groups and classification functions for routing
 */

/**
 * All Cog MCP tool suffixes
 * These are matched against tool names using suffix matching to handle MCP server name variations
 */
export const COG_TOOLS = [
  "cog_recall",
  "cog_learn",
  "cog_associate",
  "cog_update",
  "cog_trace",
  "cog_connections",
  "cog_unlink",
  "cog_list_short_term",
  "cog_reinforce",
  "cog_flush",
  "cog_verify",
  "cog_stale",
  "cog_get",
  "cog_bulk_learn",
  "cog_bulk_associate",
  "cog_bulk_recall",
  "cog_orphans",
  "cog_connectivity",
  "cog_list_terms",
  "cog_stats",
  "cog_bootstrap",
] as const;

/**
 * Cog tools that retrieve/search memory
 */
export const COG_RECALL_TOOLS = ["cog_recall", "cog_bulk_recall"] as const;

/**
 * Cog tools that write/modify memory
 */
export const COG_WRITE_TOOLS = [
  "cog_learn",
  "cog_associate",
  "cog_update",
  "cog_unlink",
  "cog_reinforce",
  "cog_flush",
  "cog_verify",
  "cog_bulk_learn",
  "cog_bulk_associate",
] as const;

/**
 * Cog tools for memory consolidation
 */
export const COG_CONSOLIDATION_TOOLS = ["cog_list_short_term"] as const;

/**
 * Cog tools that are commonly misused to "verify" a cog_learn call
 */
export const COG_VERIFY_AFTER_LEARN_TOOLS = [
  "cog_recall",
  "cog_bulk_recall",
  "cog_connections",
  "cog_trace",
] as const;

/**
 * Code exploration and manipulation tools
 */
export const CODE_EXPLORATION_TOOLS = [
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
] as const;

/**
 * Configuration for tool classification
 */
export interface ClassifyConfig {
  /** MCP server prefix (e.g., "cog", "memory"). If set, enables exact prefix matching */
  mcpPrefix: string | null;
  /** Additional code exploration tools to recognize */
  additionalCodeTools: string[];
  /** Tools to exempt from code exploration classification */
  exemptTools: string[];
}

/**
 * Match a tool name against a suffix using MCP naming conventions
 *
 * If mcpPrefix is set, performs exact match: `${mcpPrefix}_${suffix}`
 * Otherwise, performs suffix matching: `toolName === suffix || toolName.endsWith("_" + suffix)`
 *
 * This handles MCP tool naming where tools are named as `{serverName}_{toolName}`.
 * For example, if the Cog MCP server is named "cog", the tool `cog_recall` becomes `cog_cog_recall`.
 * If named "memory", it becomes `memory_cog_recall`. Suffix matching handles this portability.
 *
 * @param toolName - The tool name to check
 * @param suffix - The suffix to match against
 * @param mcpPrefix - Optional MCP server prefix for exact matching
 * @returns true if the tool matches the suffix
 */
export function matchesCogTool(
  toolName: string,
  suffix: string,
  mcpPrefix: string | null
): boolean {
  if (mcpPrefix) {
    return toolName === `${mcpPrefix}_${suffix}`;
  }
  return toolName === suffix || toolName.endsWith("_" + suffix);
}

/**
 * Check if a tool is any Cog tool
 * @param toolName - The tool name to check
 * @param cfg - Classification configuration
 * @returns true if the tool matches any COG_TOOLS suffix
 */
export function isCogTool(toolName: string, cfg: ClassifyConfig): boolean {
  return COG_TOOLS.some((suffix) => matchesCogTool(toolName, suffix, cfg.mcpPrefix));
}

/**
 * Check if a tool is a Cog recall tool
 * @param toolName - The tool name to check
 * @param cfg - Classification configuration
 * @returns true if the tool matches any COG_RECALL_TOOLS suffix
 */
export function isCogRecallTool(toolName: string, cfg: ClassifyConfig): boolean {
  return COG_RECALL_TOOLS.some((suffix) =>
    matchesCogTool(toolName, suffix, cfg.mcpPrefix)
  );
}

/**
 * Check if a tool is a Cog write tool
 * @param toolName - The tool name to check
 * @param cfg - Classification configuration
 * @returns true if the tool matches any COG_WRITE_TOOLS suffix
 */
export function isCogWriteTool(toolName: string, cfg: ClassifyConfig): boolean {
  return COG_WRITE_TOOLS.some((suffix) =>
    matchesCogTool(toolName, suffix, cfg.mcpPrefix)
  );
}

/**
 * Check if a tool is a Cog consolidation tool
 * @param toolName - The tool name to check
 * @param cfg - Classification configuration
 * @returns true if the tool matches any COG_CONSOLIDATION_TOOLS suffix
 */
export function isCogConsolidationTool(
  toolName: string,
  cfg: ClassifyConfig
): boolean {
  return COG_CONSOLIDATION_TOOLS.some((suffix) =>
    matchesCogTool(toolName, suffix, cfg.mcpPrefix)
  );
}

export function isCogVerifyAfterLearnTool(
  toolName: string,
  cfg: ClassifyConfig
): boolean {
  return COG_VERIFY_AFTER_LEARN_TOOLS.some((suffix) =>
    matchesCogTool(toolName, suffix, cfg.mcpPrefix)
  );
}

export function isCogLearnTool(
  toolName: string,
  cfg: ClassifyConfig
): boolean {
  return (
    matchesCogTool(toolName, "cog_learn", cfg.mcpPrefix) ||
    matchesCogTool(toolName, "cog_bulk_learn", cfg.mcpPrefix)
  );
}

/**
 * Check if a tool is a code exploration tool
 *
 * Checks exempt list first (returns false if exempt), then checks CODE_EXPLORATION_TOOLS
 * and additionalCodeTools using suffix matching.
 *
 * @param toolName - The tool name to check
 * @param cfg - Classification configuration
 * @returns true if the tool is a code exploration tool and not exempt
 */
export function isCodeExplorationTool(
  toolName: string,
  cfg: ClassifyConfig
): boolean {
  // Check exempt list first (using suffix matching for consistency)
  if (
    cfg.exemptTools.some(
      (exempt) => toolName === exempt || toolName.endsWith("_" + exempt)
    )
  ) {
    return false;
  }

  // Check CODE_EXPLORATION_TOOLS using suffix matching
  if (
    CODE_EXPLORATION_TOOLS.some(
      (suffix) => toolName === suffix || toolName.endsWith("_" + suffix)
    )
  ) {
    return true;
  }

  // Check additionalCodeTools using suffix matching
  if (
    cfg.additionalCodeTools.some(
      (suffix) => toolName === suffix || toolName.endsWith("_" + suffix)
    )
  ) {
    return true;
  }

  return false;
}
