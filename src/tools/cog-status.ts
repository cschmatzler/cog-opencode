/**
 * cog_status custom tool for cog-opencode plugin
 * Reports the current session's Cog memory interaction state
 */

import { tool } from "@opencode-ai/plugin";
import type { Config } from "../config";
import type { StateManager } from "../state";

/**
 * Create the cog_status tool
 * Returns a tool definition that reports recall status, violation count, consolidation status, and enforcement mode
 */
export function createCogStatusTool(
  config: Config,
  stateManager: StateManager
) {
  return tool({
    description:
      "Show the current session's Cog memory interaction state. Reports recall status, violation count, consolidation status, enforcement mode.",
    args: {},
    execute: async (args, context) => {
      const state = stateManager.get(context.sessionID);

      if (!state) {
        return JSON.stringify({
          message: "No session state found",
        });
      }

      const report = {
        enforcement: {
          mode: config.enforcement,
          softLimit: config.softLimit,
        },
        recall: {
          done: state.cogRecallDone,
          violationCount: state.recallViolationCount,
        },
        memory: {
          writesThisSession: state.cogWriteCount,
          codeToolsSinceLastWrite: state.codeToolsSinceLastCogWrite,
        },
        consolidation: {
          checked: state.consolidationChecked,
          actioned: state.consolidationActioned,
        },
        cogToolsUsed: state.cogToolCalls.map((c) => c.tool),
        sessionAge: Math.round((Date.now() - state.createdAt) / 1000) + "s",
      };

      return JSON.stringify(report);
    },
  });
}
