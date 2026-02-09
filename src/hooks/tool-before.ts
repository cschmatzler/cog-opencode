/**
 * tool.execute.before hook for cog-opencode plugin
 * Enforces recall-first workflow and tracks Cog tool usage
 */

import type { Config } from "../config.js";
import type { StateManager } from "../state.js";
import type {
  ClassifyConfig,
} from "../classify.js";
import {
  isCogTool,
  isCogRecallTool,
  isCogWriteTool,
  isCogConsolidationTool,
  isCogLearnTool,
  isCodeExplorationTool,
  matchesCogTool,
} from "../classify.js";
function RECALL_BLOCK_REASON(violationCount: number, toolName: string): string {
  return `[cog-opencode] Hard block: Tool '${toolName}' blocked after ${violationCount} violation(s). You must call cog_recall first to search your memory before exploring code. This helps you leverage existing knowledge and avoid redundant work.`;
}

/**
 * Hook function signature for tool.execute.before
 */
export type HookFn = (
  input: { tool: string; sessionID: string; callID: string },
  output: { args: any }
) => Promise<void>;

/**
 * Create the tool.execute.before hook
 * Enforces recall-first workflow and tracks Cog tool usage
 *
 * @param config - Plugin configuration
 * @param stateManager - Session state manager
 * @returns Hook function for tool.execute.before
 */
export function createToolBeforeHook(
  config: Config,
  stateManager: StateManager
): HookFn {
  return async (input, output) => {
    const state = stateManager.getOrCreate(input.sessionID);
    state.lastToolCallAt = Date.now();

    // Build ClassifyConfig from Config
    const classifyCfg: ClassifyConfig = {
      mcpPrefix: config.mcpPrefix,
      additionalCodeTools: config.additionalCodeTools,
      exemptTools: config.exemptTools,
    };

    // Handle Cog tools
    if (isCogTool(input.tool, classifyCfg)) {
      // Record Cog tool call
      state.cogToolCalls.push({ tool: input.tool, timestamp: Date.now() });

      // Track recall tools
      if (isCogRecallTool(input.tool, classifyCfg)) {
        state.cogRecallDone = true;
      }

      // Track write tools
      if (isCogWriteTool(input.tool, classifyCfg)) {
        state.cogWriteCount++;
        state.codeToolsSinceLastCogWrite = 0;
      }

      // Track learn tools for anti-pattern detection
      if (isCogLearnTool(input.tool, classifyCfg)) {
        state.lastCogLearnAt = Date.now();
      }

      // Track consolidation tools
      if (isCogConsolidationTool(input.tool, classifyCfg)) {
        state.consolidationChecked = true;
      }

      // Track consolidation actions (cog_reinforce, cog_flush)
      if (
        isCogWriteTool(input.tool, classifyCfg) &&
        (matchesCogTool(input.tool, "cog_reinforce", config.mcpPrefix) ||
          matchesCogTool(input.tool, "cog_flush", config.mcpPrefix))
      ) {
        state.consolidationActioned = true;
      }

      // Always allow Cog tools
      return;
    }

    // Handle code exploration tools
    if (isCodeExplorationTool(input.tool, classifyCfg)) {
      // If recall not done, enforce recall-first workflow
      if (!state.cogRecallDone) {
        state.codeExplorationAttempted = true;
        state.recallViolationCount++;

        // Enforcement logic
        if (config.enforcement === "off") {
          // Track only, no enforcement
          return;
        }

        if (config.enforcement === "hard") {
          // Hard block
          throw new Error(
            RECALL_BLOCK_REASON(state.recallViolationCount, input.tool)
          );
        }

        if (config.enforcement === "soft") {
          // Soft nudge (tracked, hint appended in tool-after hook)
          return;
        }

        if (config.enforcement === "escalating") {
          // Escalating: soft nudges first, then hard blocks
          if (state.recallViolationCount <= config.softLimit) {
            // Soft nudge
            return;
          } else {
            // Hard block after softLimit violations
            throw new Error(
              RECALL_BLOCK_REASON(state.recallViolationCount, input.tool)
            );
          }
        }
      }

      // If recall done, track code tool usage
      if (state.cogRecallDone) {
        state.codeToolsSinceLastCogWrite++;
      }
    }
  };
}
