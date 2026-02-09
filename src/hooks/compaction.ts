/**
 * Compaction context injection hook for cog-opencode plugin
 * Appends Cog session state to compaction context when enabled
 */

import { Config } from "../config.js";
import { StateManager } from "../state.js";
function COMPACTION_CONTEXT(state: {
  cogRecallDone: boolean;
  cogToolCalls: Array<{ tool: string }>;
  cogWriteCount: number;
  consolidationChecked: boolean;
  consolidationActioned: boolean;
}): string {
  const recallStatus = state.cogRecallDone ? "yes" : "no";
  const toolsUsed = state.cogToolCalls.map((c) => c.tool).join(", ") || "none";
  const memoriesCreated = state.cogWriteCount > 0 ? `yes (${state.cogWriteCount})` : "no";
  const consolidationStatus = state.consolidationActioned
    ? "yes (memories reinforced/flushed)"
    : state.consolidationChecked
      ? "checked but not actioned"
      : "not checked";

  return `[cog-opencode] Session compaction context:
- cog_recall called: ${recallStatus}
- Cog tools used: ${toolsUsed}
- Memories created: ${memoriesCreated}
- Consolidation status: ${consolidationStatus}

After compaction, call cog_recall again to re-establish memory context for continued work.`;
}

/**
 * Hook function type for compaction context transformation
 * Matches OpenCode's experimental.session.compacting hook signature
 */
export type HookFn = (
  input: { sessionID: string },
  output: { context: string[]; prompt?: string },
) => Promise<void>;

/**
 * Factory function to create a compaction context injection hook
 * Returns a hook that appends compaction context to output.context array
 * when config.compactionContext is true and session state exists
 *
 * @param config - Plugin configuration
 * @param stateManager - State manager for accessing session state
 * @returns Hook function for OpenCode plugin registration
 */
export function createCompactionHook(
  config: Config,
  stateManager: StateManager,
): HookFn {
  return async (
    input: { sessionID: string },
    output: { context: string[]; prompt?: string },
  ): Promise<void> => {
    // Respect config flag: if compactionContext is false, skip injection
    if (!config.compactionContext) {
      return;
    }

    // Get session state without creating new state
    const state = stateManager.get(input.sessionID);
    if (!state) {
      return;
    }

    // Generate compaction context from session state
    const contextString = COMPACTION_CONTEXT(state);

    // Append context to output.context array
    output.context.push(contextString);
  };
}
