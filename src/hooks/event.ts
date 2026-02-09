/**
 * Event hook for cog-opencode plugin
 * Handles session lifecycle events: created, idle, compacted, deleted
 */

import type { Config } from "../config.js";
import type { StateManager } from "../state.js";
const CONSOLIDATION_REMINDER_PASSIVE = `[cog-opencode] Session consolidation: Call cog_list_short_term to review your recent memories. Then:
- Call cog_reinforce on valid, useful memories to make them permanent
- Call cog_flush on incorrect or outdated memories to clean up`;

const CONSOLIDATION_REMINDER_ACTIVE = `[cog-opencode] Active consolidation: Review your short-term memories now. Call cog_list_short_term, then cog_reinforce (valid) or cog_flush (invalid) to consolidate your learning.`;

/**
 * Hook function signature for event handling
 */
export type HookFn = (input: { event: any }) => Promise<void>;

/**
 * Create the event hook
 * Handles session lifecycle events and consolidation reminders
 *
 * @param config - Plugin configuration
 * @param stateManager - Session state manager
 * @param client - OpenCode SDK client (any type to avoid SDK imports)
 * @returns Hook function for event handling
 */
export function createEventHook(
  config: Config,
  stateManager: StateManager,
  client: any
): HookFn {
  return async (input) => {
    const event = input.event;
    if (!event || !event.type) return;

    switch (event.type) {
      case "session.created": {
        // Extract sessionID from event.properties.info.id
        const sessionID = event.properties?.info?.id;
        if (!sessionID) return;

        // Initialize state for new session
        stateManager.getOrCreate(sessionID);
        break;
      }

      case "session.idle": {
        // Extract sessionID from event.properties.sessionID
        const sessionID = event.properties?.sessionID;
        if (!sessionID) return;

        // Get state (no creation)
        const state = stateManager.get(sessionID);
        if (!state) return;

        // Check if consolidation reminder should be sent
        if (
          config.consolidationReminder &&
          state.cogWriteCount > 0 &&
          !state.consolidationChecked
        ) {
          // Check injection cooldown
          if (!stateManager.canInject(sessionID, config.injectionCooldownMs)) {
            return;
          }

          // Send consolidation reminder
          try {
            const message = config.activeConsolidation
              ? CONSOLIDATION_REMINDER_ACTIVE
              : CONSOLIDATION_REMINDER_PASSIVE;

            const promptOptions: any = {
              path: { id: sessionID },
              body: {
                parts: [{ type: "text", text: message }],
              },
            };

            // Add noReply for passive reminders
            if (!config.activeConsolidation) {
              promptOptions.body.noReply = true;
            }

            await client.session.prompt(promptOptions);
            stateManager.markInjection(sessionID);
          } catch (error) {
            // Event handlers should never crash
            // Silently ignore errors from client.session.prompt
          }
        }
        break;
      }

      case "session.compacted": {
        // Extract sessionID from event.properties.sessionID
        const sessionID = event.properties?.sessionID;
        if (!sessionID) return;

        // Reset recall state if configured
        if (config.resetOnCompaction) {
          stateManager.resetRecallState(sessionID);
        }
        break;
      }

      case "session.deleted": {
        // Extract sessionID from event.properties.info.id
        const sessionID = event.properties?.info?.id;
        if (!sessionID) return;

        // Clean up state
        stateManager.delete(sessionID);
        break;
      }

      default:
        // Unknown event types are silently ignored
        break;
    }
  };
}
