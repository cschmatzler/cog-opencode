/**
 * tool.execute.after hook for cog-opencode plugin
 * Appends hints for query reformulation, checkpoint reminders, and soft violation nudges
 */

import type { Config } from "../config.js";
import type { StateManager } from "../state.js";
import type { ClassifyConfig } from "../classify.js";
import {
  isCogRecallTool,
  isCogVerifyAfterLearnTool,
  isCodeExplorationTool,
} from "../classify.js";
const RECALL_SOFT_HINT = `[cog-opencode] Tip: Consider calling cog_recall before exploring code to search your memory for relevant concepts. This can help you find existing patterns and avoid redundant analysis.`;

const QUERY_REFORMULATION_HINT = `[cog-opencode] No results found. Try reformulating your query:
- Use definition-style keywords instead of questions (e.g., "JWT refresh token expiration session lifecycle" instead of "how do I handle token refresh?")
- Try broader terms or synonyms
- Include concrete examples: "auth timeout" → "JWT refresh token expiration session lifecycle"
- Break complex topics into smaller concepts`;

const CHECKPOINT_REMINDER = `[cog-opencode] Checkpoint: Record your insights using cog_learn. Capture:
- Root causes you discovered
- Surprising discoveries or patterns
- Architectural decisions made
- Solutions that worked well
Use chain_to for sequential dependencies, associations for hub-and-spoke relationships.`;

const LEARN_VERIFY_ANTI_PATTERN_HINT = `[cog-opencode] Unnecessary verification: You just called cog_learn — there is no need to verify it with cog_recall, cog_connections, or cog_trace. Trust the response confirmation. Verification wastes turns and adds no value.`;

const STALENESS_REMINDER = `[cog-opencode] Maintenance reminder: Run cog_stale to check for synapses that may have become outdated. For each stale synapse: verify if still accurate (cog_verify) or remove if obsolete (cog_unlink).`;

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

    // 4. Learn-then-verify anti-pattern detection
    // If a verify-style tool (recall/connections/trace) is called within 5s of cog_learn, nudge
    if (
      isCogVerifyAfterLearnTool(input.tool, classifyCfg) &&
      state.lastCogLearnAt > 0 &&
      Date.now() - state.lastCogLearnAt < 5000
    ) {
      output.output += "\n\n" + LEARN_VERIFY_ANTI_PATTERN_HINT;
    }

    // 5. Staleness reminder (once per session, after significant Cog usage)
    if (
      !state.stalenessReminderSent &&
      state.cogWriteCount >= 3 &&
      state.cogRecallDone &&
      isCodeExplorationTool(input.tool, classifyCfg) &&
      state.codeToolsSinceLastCogWrite > 0 &&
      state.codeToolsSinceLastCogWrite % (config.checkpointInterval * 3) === 0
    ) {
      output.output += "\n\n" + STALENESS_REMINDER;
      state.stalenessReminderSent = true;
    }
  };
}
