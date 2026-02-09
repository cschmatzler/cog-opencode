# cog-opencode

OpenCode plugin that programmatically enforces Cog memory system workflow rules.

## How It Works

### 1) System Prompt Injection

Injects Cog workflow rules into `experimental.chat.system.transform` so the LLM receives the recall-first reasoning model and expected behavior.

### 2) Programmatic Hook Enforcement

Uses deterministic state tracking in `tool.execute.before` and `tool.execute.after`:

- Tracks recall status, violations, writes, and checkpoint progression.
- Applies enforcement modes (`off`, `soft`, `hard`, `escalating`).
- Appends context hints to tool output where appropriate.

### 3) Event-Driven Nudges

Uses lifecycle events (`session.created`, `session.idle`, `session.compacted`, `session.deleted`) to initialize/reset/cleanup state and inject consolidation reminders (default passive mode uses `noReply`).

### Flow Diagram

```text
code tool call
  -> tool.execute.before checks recall state
      -> if recall missing: increment violation counter
          -> enforcement decision (off/soft/hard/escalating)
              -> hard path: throw block error
              -> soft path: allow execution
  -> tool executes (if not blocked)
  -> tool.execute.after appends hints/reminders when conditions match
```

## Configuration

Configure via `.cog-opencode.json` in your project root. Any missing or invalid values fall back to defaults.

### Enforcement

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `mcpPrefix` | `string \| null` | `null` | Optional exact MCP prefix matching; `null` uses suffix-style matching. |
| `enforcement` | `"off" \| "soft" \| "hard" \| "escalating"` | `"escalating"` | Enforcement mode for recall violations. |
| `softLimit` | `number` (int >= 1) | `3` | Number of soft violations before hard block in escalating mode. |

### Hints & Reminders

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `systemPrompt` | `boolean` | `true` | Inject Cog workflow rules into system prompt. |
| `queryReformulationHints` | `boolean` | `true` | Add reformulation hint when recall returns empty-like output. |
| `checkpointReminders` | `boolean` | `true` | Enable periodic reminders to record learnings. |
| `checkpointInterval` | `number` (int >= 3) | `15` | Code-tool interval between checkpoint reminders. |
| `consolidationReminder` | `boolean` | `true` | Enable consolidation reminders on idle sessions. |
| `activeConsolidation` | `boolean` | `false` | Send active prompt instead of passive `noReply` reminder. |
| `injectionCooldownMs` | `number` (int >= 0) | `5000` | Minimum milliseconds between reminder injections. |

### Session Lifecycle

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `compactionContext` | `boolean` | `true` | Inject Cog state into compaction context. |
| `resetOnCompaction` | `boolean` | `true` | Reset recall/violation state after session compaction. |

### Custom Tools

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `customTools` | `boolean` | `true` | Register `cog_status` and `cog_consolidate`. |
| `additionalCodeTools` | `string[]` | `[]` | Additional tools treated as code exploration. |
| `exemptTools` | `string[]` | `[]` | Tools excluded from recall enforcement. |

### Advanced

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `mcpPrefix` | `string \| null` | `null` | Tighten matching to a known tool namespace when needed. |

### Example `.cog-opencode.json`

```json
{
  "mcpPrefix": null,
  "enforcement": "escalating",
  "softLimit": 3,
  "systemPrompt": true,
  "queryReformulationHints": true,
  "checkpointReminders": true,
  "checkpointInterval": 15,
  "consolidationReminder": true,
  "activeConsolidation": false,
  "compactionContext": true,
  "resetOnCompaction": true,
  "customTools": true,
  "additionalCodeTools": [],
  "exemptTools": [],
  "injectionCooldownMs": 5000
}
```

## Enforcement Modes

- `off`: No enforcement, state tracking only.
- `soft`: Gentle hints appended to tool output.
- `hard`: Tool access blocked until `cog_recall` is called.
- `escalating` (default): Soft hints first, hard blocks after `softLimit` violations.

## Custom Tools

### `cog_status`

Shows current session state including:

- Recall status and violation count.
- Memory write metrics.
- Consolidation status.
- Active enforcement mode and limits.

### `cog_consolidate`

Provides guided consolidation instructions:

1. Run `cog_list_short_term`.
2. Reinforce valid memories with `cog_reinforce`.
3. Flush invalid memories with `cog_flush`.
