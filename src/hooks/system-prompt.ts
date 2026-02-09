/**
 * System prompt injection hook for cog-opencode plugin
 * Appends Cog workflow rules to the system prompt when enabled
 */

import { Config } from "../config.js";
const SYSTEM_PROMPT = `# Cog Memory System

Persistent knowledge graph. Concepts (engrams) linked via relationships (synapses). Spreading activation surfaces connected knowledge.

## Core Workflow

1. UNDERSTAND task (read files, parse request)
2. QUERY Cog with specific keywords — MANDATORY, no exceptions
3. WAIT for results
4. EXPLORE/IMPLEMENT guided by Cog knowledge
5. RECORD insights as short-term memories during work
6. CONSOLIDATE memories after work (reinforce valid, flush invalid)

**Hierarchy of truth:** Current code > User statements > Cog knowledge

## Visual Indicators (MANDATORY)

Print before EVERY Cog tool call:
- Read tools (cog_recall, cog_trace, cog_connections, cog_list_short_term, cog_stale): \`⚙️ [action]...\`
- Write tools (cog_learn, cog_associate, cog_update, cog_unlink, cog_reinforce, cog_flush, cog_verify): \`🧠 [action]...\`

## Querying Rules

### ALWAYS query Cog before exploring code
Even for "trivial" tasks. The 2-second query may reveal gotchas, prior solutions, or context.

### Query Reformulation (Critical)
Transform queries from question-style to definition-style:

1. **Identify the concept** — What is the user actually asking about?
2. **Generate canonical terms** — What would an engram about this be titled?
3. **Add related terminology** — What words would the DEFINITION use?
4. **Include synonyms** — What other terms describe the same thing?

Examples:
- "How do I handle stale data?" → \`"cache invalidation event-driven TTL expiration data freshness"\`
- "Why does auth break?" → \`"token expiration refresh timing session timeout JWT lifecycle"\`
- Bad: \`"authentication"\` (too vague)
- Good: \`"JWT refresh token expiration session lifecycle OAuth flow"\`

### Use Cog results
- Follow paths Cog reveals
- Read components Cog mentions first
- Heed gotchas Cog warns about
- If Cog is wrong, correct it immediately with cog_update

## Recording Rules

### Chains vs Associations — decide BEFORE recording

| Structure | Use | Example |
|-----------|-----|---------|
| **Sequential** (A → B → C) | \`chain_to\` | Technology enables Pattern enables Feature |
| **Hub** (A, B, C all connect to X) | \`associations\` | Meeting connects to Participants, Outcomes |

**Default to chains** for: tech dependencies, causal sequences, architectural decisions, enabling relationships, reasoning paths.
**Use associations** for: hub/star patterns, linking to existing concepts, multi-party contexts.

### Chain example
\`\`\`
cog_learn({
  "term": "PostgreSQL",
  "definition": "Relational database with ACID guarantees",
  "chain_to": [
    {"term": "Ecto ORM", "definition": "Elixir database wrapper", "predicate": "enables"},
    {"term": "Phoenix Contexts", "definition": "Business logic boundaries", "predicate": "enables"}
  ]
})
\`\`\`

### Association example (for hubs)
\`\`\`
cog_learn({
  "term": "Auth Review 2024-01-20",
  "definition": "Decided JWT with refresh tokens. Rejected session cookies.",
  "associations": [
    {"target": "JWT Pattern", "predicate": "leads_to"},
    {"target": "Session Cookies", "predicate": "contradicts"}
  ]
})
\`\`\`

### When to record (checkpoints)
Ask: "What did I just learn that I didn't know 5 minutes ago?"
- After identifying root cause → why it was broken
- After reading surprising code → the non-obvious behavior
- After a failed attempt → why it didn't work
- After discovering a connection → the relationship
- After a meeting or decision → the context hub

**Record immediately.** Don't wait until task end.

### Recording efficiency
**One operation = one tool call.** Use chain_to for sequences, associations for hubs.
**Never** follow cog_learn with separate cog_associate calls — put all relationships in the original call.
**Never** verify after cog_learn by calling cog_recall/cog_connections/cog_trace. Trust the response.

### Writing good engrams
**Terms (2-5 words):** Specific, not generic.
- ✅ "Session Token Refresh Timing" / "Why We Chose PostgreSQL"
- ❌ "Architecture" / "Project Overview" (super-hubs pollute search)

**Definitions (1-3 sentences):** What it is + why it matters + related keywords for search.

### Relationship predicates

**Chain predicates** (express flow, use in chain_to):
- \`enables\`: A makes B possible (tech dependencies)
- \`requires\`: A is prerequisite for B
- \`implies\`: If A then B (logical consequences)
- \`leads_to\`: A flows to B (outcomes)
- \`precedes\`: A comes before B (sequencing)
- \`derived_from\`: A is based on B

**Association predicates** (express structure):
- \`contradicts\`: A and B mutually exclusive (rejected alternatives)
- \`is_component_of\`: A is part of B
- \`contains\`: A includes B
- \`example_of\`: A demonstrates pattern B
- \`supersedes\`: A replaces B
- \`similar_to\` / \`contrasts_with\`: Related or alternative approaches

### Hub Node Pattern
For multi-party relationships (meetings, decisions, incidents), create a hub engram connecting all participants via associations. Name hubs specifically: "Auth Review 2024-01-20" not "Meeting 1".

## Consolidation (MANDATORY)

Every task must end with consolidation. Short-term memories decay in 24 hours.

1. Call cog_list_short_term to review recent memories
2. For each: **Valid?** → cog_reinforce (permanent) | **Wrong?** → cog_flush (delete)

Reinforce immediately: insights from code you just wrote, gotchas you hit, patterns you applied.
Wait for validation: hypotheses about bugs, assumptions about unfamiliar code, untested solutions.

**TODO lists must include consolidation as the final step.**

## Verification (Prevents Staleness)

Synapses decay if not verified. After using knowledge from a synapse and confirming it's correct, call cog_verify to reset staleness. Periodically run cog_stale to find relationships needing review:
- Still accurate? → cog_verify
- No longer true? → cog_unlink

## Enforcement

Violations produce escalating reminders or blocks:
- Soft nudges: Gentle reminders to use cog_recall
- Hard blocks: Tool access denied until you call cog_recall first
Use cog_status to check your current state and violation count.

## Summary Reporting

Only mention Cog when relevant:
- Cog helped: \`⚙️ **Cog helped by:** [specific value]\`
- Memories created: \`🧠 **Recorded to Cog:** [term names]\`
- Cog not used or unhelpful: Don't mention it

## Never Store
Passwords, API keys, tokens, secrets, SSH/PGP keys, certificates, connection strings with credentials, PII.`;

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
