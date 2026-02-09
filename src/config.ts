/**
 * Configuration schema and loader for cog-opencode plugin
 * Defines all configuration options with defaults and validation
 */

import { z } from "zod";
import { readFileSync } from "fs";
import { join } from "path";

/**
 * Zod schema for cog-opencode configuration
 * All fields have sensible defaults for zero-config operation
 */
export const ConfigSchema = z.object({
  /**
   * MCP server name prefix for matching tool calls
   * null = suffix-only matching (match any tool ending with the name)
   * string = prefix matching (match tools starting with this prefix)
   */
  mcpPrefix: z.string().nullable().default(null),

  /**
   * Enforcement mode for recall violations
   * - "off": No enforcement, no messages
   * - "soft": Gentle nudges appended to tool output
   * - "hard": Block tool access until cog_recall is called
   * - "escalating": Soft nudges first, then hard blocks after softLimit violations
   */
  enforcement: z
    .enum(["off", "soft", "hard", "escalating"])
    .default("escalating"),

  /**
   * Number of soft nudges before hard block in escalating mode
   * Only used when enforcement is "escalating"
   */
  softLimit: z.number().int().min(1).default(3),

  /**
   * Inject Cog workflow rules into system prompt
   * Helps LLM understand the recall-first workflow
   */
  systemPrompt: z.boolean().default(true),

  /**
   * Suggest query reformulation when cog_recall returns empty results
   * Helps LLM improve recall queries with definition-style keywords
   */
  queryReformulationHints: z.boolean().default(true),

  /**
   * Remind to record insights at periodic checkpoints
   * Encourages cog_learn calls during code exploration
   */
  checkpointReminders: z.boolean().default(true),

  /**
   * Number of code tool calls between checkpoint reminders
   * Only used when checkpointReminders is true
   */
  checkpointInterval: z.number().int().min(3).default(15),

  /**
   * Remind to consolidate memories when session is idle
   * Encourages cog_list_short_term, cog_reinforce, cog_flush at session end
   */
  consolidationReminder: z.boolean().default(true),

  /**
   * Send active consolidation prompt (not noReply) for consolidation reminders
   * true = active prompt (LLM must respond)
   * false = passive reminder (noReply, LLM can ignore)
   */
  activeConsolidation: z.boolean().default(false),

  /**
   * Inject Cog state into compaction context
   * Helps preserve memory context across session compactions
   */
  compactionContext: z.boolean().default(true),

  /**
   * Reset recall violation tracking after session compaction
   * Prevents violation count from accumulating across compactions
   */
  resetOnCompaction: z.boolean().default(true),

  /**
   * Register custom Cog tools (cog_status, cog_consolidate)
   * false = rely on OpenCode's built-in Cog tools
   */
  customTools: z.boolean().default(true),

  /**
   * Additional tools to treat as code exploration
   * These tools trigger recall enforcement and checkpoint reminders
   * Examples: ["mcp_lsp_goto_definition", "mcp_grep"]
   */
  additionalCodeTools: z.array(z.string()).default([]),

  /**
   * Tools exempt from recall enforcement
   * These tools never trigger soft nudges or hard blocks
   * Examples: ["mcp_cog_recall", "mcp_cog_learn"]
   */
  exemptTools: z.array(z.string()).default([]),

  /**
   * Minimum milliseconds between noReply injections
   * Prevents message spam when multiple violations occur rapidly
   */
  injectionCooldownMs: z.number().int().min(0).default(5000),
});

/**
 * Inferred Config type from schema
 * Use this for type annotations throughout the plugin
 */
export type Config = z.infer<typeof ConfigSchema>;

/**
 * Load configuration from a directory
 * Reads .cog-opencode.json and merges with defaults
 * Falls back to all defaults on any error (missing file, parse error, etc.)
 *
 * @param directory - Directory to search for .cog-opencode.json
 * @returns Validated configuration object with all defaults applied
 */
export function loadConfig(directory: string): Config {
  try {
    const configPath = join(directory, ".cog-opencode.json");
    const configContent = readFileSync(configPath, "utf-8");
    const configData = JSON.parse(configContent);
    return ConfigSchema.parse(configData);
  } catch {
    // Any error (file not found, parse error, validation error) → use defaults
    return ConfigSchema.parse({});
  }
}
