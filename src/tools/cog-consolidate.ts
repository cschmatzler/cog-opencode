/**
 * cog_consolidate custom tool for cog-opencode plugin
 * Provides guided instructions for Cog memory consolidation
 */

import { tool } from "@opencode-ai/plugin";
import type { Config } from "../config";
import type { StateManager } from "../state";

/**
 * Create the cog_consolidate tool
 * Returns a tool definition that guides the user through memory consolidation steps
 */
export function createCogConsolidateTool(
  config: Config,
  stateManager: StateManager
) {
  return tool({
    description:
      "Get guided instructions for Cog memory consolidation. Call at end of session to consolidate short-term memories.",
    args: {},
    execute: async (args, context) => {
      const state = stateManager.get(context.sessionID);

      if (!state || state.cogWriteCount === 0) {
        return "No consolidation needed — no memories were created this session.";
      }

      if (state.consolidationActioned) {
        return "Consolidation already completed this session.";
      }

      return `Consolidation Guide:

You created ${state.cogWriteCount} memories this session. Follow these steps:

1. Call cog_list_short_term to review your recent memories
2. For each memory, decide:
   - Call cog_reinforce if the memory is accurate and useful (makes it permanent)
   - Call cog_flush if the memory is incorrect or outdated (removes it)
3. After reviewing all memories, your consolidation is complete

Tip: Focus on reinforcing memories about root causes, architectural decisions, and surprising discoveries.`;
    },
  });
}
