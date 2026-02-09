/**
 * State management for cog-opencode plugin
 * Tracks per-session state for recall enforcement, consolidation, and rate limiting
 */

/**
 * Session state for tracking cog workflow compliance and tool usage
 */
export interface SessionState {
  cogRecallDone: boolean;
  codeExplorationAttempted: boolean;
  recallViolationCount: number;
  cogWriteCount: number;
  codeToolsSinceLastCogWrite: number;
  consolidationChecked: boolean;
  consolidationActioned: boolean;
  cogToolCalls: Array<{ tool: string; timestamp: number }>;
  lastInjectionAt: number;
  createdAt: number;
  lastToolCallAt: number;
  lastCogLearnAt: number;
  stalenessReminderSent: boolean;
}

/**
 * Manages session state for the cog-opencode plugin
 * Stores state in memory, keyed by sessionID
 */
export class StateManager {
  private sessions = new Map<string, SessionState>();

  /**
   * Get or create session state
   * Creates with sensible defaults if not exists, returns existing if exists
   */
  getOrCreate(sessionID: string): SessionState {
    if (this.sessions.has(sessionID)) {
      return this.sessions.get(sessionID)!;
    }

    const newState: SessionState = {
      cogRecallDone: false,
      codeExplorationAttempted: false,
      recallViolationCount: 0,
      cogWriteCount: 0,
      codeToolsSinceLastCogWrite: 0,
      consolidationChecked: false,
      consolidationActioned: false,
      cogToolCalls: [],
      lastInjectionAt: 0,
      createdAt: Date.now(),
      lastToolCallAt: 0,
      lastCogLearnAt: 0,
      stalenessReminderSent: false,
    };

    this.sessions.set(sessionID, newState);
    return newState;
  }

  /**
   * Get session state without creating
   * Returns undefined if session doesn't exist
   */
  get(sessionID: string): SessionState | undefined {
    return this.sessions.get(sessionID);
  }

  /**
   * Delete session state
   */
  delete(sessionID: string): void {
    this.sessions.delete(sessionID);
  }

  /**
   * Reset recall-related state while preserving other tracking
   * Resets: cogRecallDone, codeExplorationAttempted, recallViolationCount
   * Preserves: cogWriteCount, cogToolCalls, consolidation flags, timestamps
   */
  resetRecallState(sessionID: string): void {
    const state = this.get(sessionID);
    if (!state) return;

    state.cogRecallDone = false;
    state.codeExplorationAttempted = false;
    state.recallViolationCount = 0;
  }

  /**
   * Check if injection is allowed based on cooldown
   * Returns true if enough time has passed since last injection
   */
  canInject(sessionID: string, cooldownMs: number): boolean {
    const state = this.get(sessionID);
    if (!state) return true;

    return Date.now() - state.lastInjectionAt >= cooldownMs;
  }

  /**
   * Mark that an injection occurred
   * Updates lastInjectionAt to current time
   */
  markInjection(sessionID: string): void {
    const state = this.getOrCreate(sessionID);
    state.lastInjectionAt = Date.now();
  }
}
