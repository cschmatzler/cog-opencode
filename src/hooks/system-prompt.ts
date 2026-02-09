/**
 * System prompt injection hook for cog-opencode plugin
 * Appends Cog workflow rules to the system prompt when enabled
 */

import { Config } from "../config.js";
import { SYSTEM_PROMPT } from "../messages.js";

/**
 * Hook function type for system prompt transformation
 * Matches OpenCode's experimental.chat.system.transform hook signature
 */
export type HookFn = (
  input: { sessionID?: string; model: any },
  output: { system: string[] },
) => Promise<void>;

/**
 * Factory function to create a system prompt injection hook
 * Returns a hook that appends SYSTEM_PROMPT to output.system array
 * when config.systemPrompt is true
 *
 * @param config - Plugin configuration
 * @returns Hook function for OpenCode plugin registration
 */
export function createSystemPromptHook(config: Config): HookFn {
  return async (
    input: { sessionID?: string; model: any },
    output: { system: string[] },
  ): Promise<void> => {
    // Respect config flag: if systemPrompt is false, skip injection
    if (!config.systemPrompt) {
      return;
    }

    // Append SYSTEM_PROMPT to the system array
    output.system.push(SYSTEM_PROMPT);
  };
}
