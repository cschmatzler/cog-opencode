/**
 * tool.execute.after hook for cog-opencode plugin
 * Appends hints for query reformulation, checkpoint reminders, and soft violation nudges
 */

import type { Config } from "../config.js";
import type { StateManager } from "../state.js";
import type { ClassifyConfig } from "../classify.js";
import {
  isCogRecallTool,
  isCodeExplorationTool,
} from "../classify.js";
import {
  RECALL_SOFT_HINT,
  QUERY_REFORMULATION_HINT,
  CHECKPOINT_REMINDER,
} from "../messages.js";

/**
 * Hook function signature for tool.execute.after
 */
export type HookFn = (
  input: { tool: string; sessionID: string; callID: string },
  output: { title: string; output: string; metadata: any }
) => Promise<void>;

/**
 * Create the tool.execute.after hook
 * Appends hints to tool output based on state and configuration
 *
 * @param config - Plugin configuration
 * @param stateManager - Session state manager
 * @returns Hook function for tool.execute.after
 */
export function createToolAfterHook(
  config: Config,
  stateManager: StateManager
): HookFn {
  return async (input, output) => {
    // CRITICAL: output can be undefined at runtime despite types
    if (!output) return;

    // Build ClassifyConfig from Config
    const classifyCfg: ClassifyConfig = {
      mcpPrefix: config.mcpPrefix,
      additionalCodeTools: config.additionalCodeTools,
      exemptTools: config.exemptTools,
    };

    // Get state - return early if no state exists
    const state = stateManager.get(input.sessionID);
    if (!state) return;

    // 1. Soft violation nudge
    // Append hint if violations exist, recall not done, enforcement allows soft nudges, and this is a code tool
    if (
      isCodeExplorationTool(input.tool, classifyCfg) &&
      state.recallViolationCount > 0 &&
      !state.cogRecallDone &&
      (config.enforcement === "soft" ||
        (config.enforcement === "escalating" &&
          state.recallViolationCount <= config.softLimit))
    ) {
      output.output += "\n\n" + RECALL_SOFT_HINT;
    }

    // 2. Query reformulation hint
    // Append hint if cog_recall returned empty results and hints are enabled
    if (
      isCogRecallTool(input.tool, classifyCfg) &&
      config.queryReformulationHints
    ) {
      // Check for empty result indicators
      const outputText = output.output || "";
      const isEmptyResult =
        outputText.includes("No matching") ||
        outputText.includes("no results") ||
        outputText.includes("0 results") ||
        outputText.includes("Seeds: 0") ||
        outputText.includes("No engrams found") ||
        (outputText.length < 100 &&
          !outputText.includes("Seeds:") &&
          !outputText.includes("Activated:"));

      if (isEmptyResult) {
        output.output += "\n\n" + QUERY_REFORMULATION_HINT;
      }
    }

    // 3. Checkpoint reminder
    // Append reminder at periodic intervals during code exploration
    if (
      isCodeExplorationTool(input.tool, classifyCfg) &&
      state.cogRecallDone &&
      config.checkpointReminders &&
      state.codeToolsSinceLastCogWrite > 0 &&
      state.codeToolsSinceLastCogWrite % config.checkpointInterval === 0
    ) {
      output.output += "\n\n" + CHECKPOINT_REMINDER;
    }
  };
}
