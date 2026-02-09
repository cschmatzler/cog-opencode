/**
 * cog-opencode plugin entry point
 * Wires all hooks and tools together based on configuration
 */

import { loadConfig } from "./config.js";
import { StateManager } from "./state.js";
import { createToolBeforeHook } from "./hooks/tool-before.js";
import { createToolAfterHook } from "./hooks/tool-after.js";
import { createEventHook } from "./hooks/event.js";
import { createSystemPromptHook } from "./hooks/system-prompt.js";
import { createCompactionHook } from "./hooks/compaction.js";
import { createCogStatusTool } from "./tools/cog-status.js";
import { createCogConsolidateTool } from "./tools/cog-consolidate.js";

/**
 * cog-opencode plugin function
 * Registers hooks and tools based on configuration
 *
 * @param input - Plugin input from OpenCode (client, directory, project, etc.)
 * @returns Hook registry object
 */
const CogPlugin = async (input: any) => {
  const config = loadConfig(input.directory);
  const stateManager = new StateManager();

  const hooks: any = {
    "tool.execute.before": createToolBeforeHook(config, stateManager),
    "tool.execute.after": createToolAfterHook(config, stateManager),
    event: createEventHook(config, stateManager, input.client),
  };

  if (config.systemPrompt) {
    hooks["experimental.chat.system.transform"] = createSystemPromptHook(config);
  }

  if (config.compactionContext) {
    hooks["experimental.session.compacting"] = createCompactionHook(config, stateManager);
  }

  if (config.customTools) {
    hooks.tool = {
      cog_status: createCogStatusTool(config, stateManager),
      cog_consolidate: createCogConsolidateTool(config, stateManager),
    };
  }

  return hooks;
};

export default CogPlugin;
