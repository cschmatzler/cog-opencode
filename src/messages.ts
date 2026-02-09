/**
 * Message templates and functions for cog-opencode plugin
 * Used for enforcement messages, system prompt, and compaction context
 */

/**
 * Error message for hard blocks when recall violations exceed threshold
 */
export function RECALL_BLOCK_REASON(violationCount: number, toolName: string): string {
  return `[cog-opencode] Hard block: Tool '${toolName}' blocked after ${violationCount} violation(s). You must call cog_recall first to search your memory before exploring code. This helps you leverage existing knowledge and avoid redundant work.`;
}

/**
 * Soft nudge appended to tool output for gentle reminders
 */
export const RECALL_SOFT_HINT = `[cog-opencode] Tip: Consider calling cog_recall before exploring code to search your memory for relevant concepts. This can help you find existing patterns and avoid redundant analysis.`;

/**
 * Hint provided when cog_recall returns empty results
 */
export const QUERY_REFORMULATION_HINT = `[cog-opencode] No results found. Try reformulating your query:
- Use definition-style keywords instead of questions (e.g., "JWT refresh token expiration session lifecycle" instead of "how do I handle token refresh?")
- Try broader terms or synonyms
- Include concrete examples: "auth timeout" → "JWT refresh token expiration session lifecycle"
- Break complex topics into smaller concepts`;

/**
 * Periodic reminder to record insights at checkpoints
 */
export const CHECKPOINT_REMINDER = `[cog-opencode] Checkpoint: Record your insights using cog_learn. Capture:
- Root causes you discovered
- Surprising discoveries or patterns
- Architectural decisions made
- Solutions that worked well
Use chain_to for sequential dependencies, associations for hub-and-spoke relationships.`;

/**
 * Passive consolidation reminder for session idle
 */
export const CONSOLIDATION_REMINDER_PASSIVE = `[cog-opencode] Session consolidation: Call cog_list_short_term to review your recent memories. Then:
- Call cog_reinforce on valid, useful memories to make them permanent
- Call cog_flush on incorrect or outdated memories to clean up`;

/**
 * Active consolidation reminder when activeConsolidation config is true
 */
export const CONSOLIDATION_REMINDER_ACTIVE = `[cog-opencode] Active consolidation: Review your short-term memories now. Call cog_list_short_term, then cog_reinforce (valid) or cog_flush (invalid) to consolidate your learning.`;

/**
 * Full Cog workflow rules for system prompt injection
 */
export const SYSTEM_PROMPT = `# Cog Workflow Rules

You have access to a memory system (Cog) that helps you learn and recall concepts across sessions.

## Core Rules

**Rule 1: ALWAYS call cog_recall BEFORE exploring code**
Before diving into code exploration, search your memory for relevant concepts. This helps you:
- Leverage existing knowledge and patterns you've learned
- Avoid redundant analysis of similar problems
- Build on previous insights and decisions

**Rule 2: Transform questions into definition-style keywords**
When calling cog_recall, use definition-style keywords instead of questions:
- ❌ Bad: "How do I handle authentication?"
- ✅ Good: "JWT refresh token expiration session lifecycle"
- ✅ Good: "OAuth 2.0 authorization code flow"
Include concrete examples and broader terms to improve recall.

**Rule 3: Record insights at checkpoints**
After discovering root causes, surprising patterns, or making decisions, call cog_learn to record them:
- Use chain_to for sequential dependencies (A enables B enables C)
- Use associations for hub-and-spoke relationships (concept connects to multiple related concepts)
- Include specific examples and context

**Rule 4: Consolidate at session end**
Before ending your session:
1. Call cog_list_short_term to review recent memories
2. Call cog_reinforce on valid, useful memories to make them permanent
3. Call cog_flush on incorrect or outdated memories

## Enforcement

Violations of these rules produce escalating reminders or blocks:
- Soft nudges: Gentle reminders to use cog_recall
- Hard blocks: Tool access denied until you call cog_recall first

Use cog_status to check your current memory state and violation count.`;

/**
 * Generates compaction context from session state
 * Describes what happened in the session for context preservation across compactions
 */
export function COMPACTION_CONTEXT(state: {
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
