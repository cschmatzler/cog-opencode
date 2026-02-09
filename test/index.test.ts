import { describe, test, expect } from "bun:test";
import { mkdtempSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

describe("src/index.ts", () => {
  test("exports only default export", async () => {
    const mod = await import("../src/index.ts");
    const exportKeys = Object.keys(mod);
    expect(exportKeys).toEqual(["default"]);
  });

  test("default export is a function", async () => {
    const mod = await import("../src/index.ts");
    expect(typeof mod.default).toBe("function");
  });

  test("plugin returns valid hooks with default config", async () => {
    const mod = await import("../src/index.ts");
    
    const mockInput = {
      client: { session: { prompt: async () => {} } },
      directory: "/nonexistent",
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await mod.default(mockInput);

    expect(typeof hooks["tool.execute.before"]).toBe("function");
    expect(typeof hooks["tool.execute.after"]).toBe("function");
    expect(typeof hooks["event"]).toBe("function");
    expect(typeof hooks["experimental.chat.system.transform"]).toBe("function");
    expect(typeof hooks["experimental.session.compacting"]).toBe("function");
    expect(hooks.tool).toBeDefined();
    expect(typeof hooks.tool.cog_status).toBe("object");
    expect(typeof hooks.tool.cog_consolidate).toBe("object");
  });

  test("plugin with systemPrompt=false excludes system prompt hook", async () => {
    const mod = await import("../src/index.ts");
    
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ systemPrompt: false }));

    const mockInput = {
      client: { session: { prompt: async () => {} } },
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await mod.default(mockInput);

    expect(hooks["experimental.chat.system.transform"]).toBeUndefined();
    expect(typeof hooks["tool.execute.before"]).toBe("function");
    expect(typeof hooks["tool.execute.after"]).toBe("function");
    expect(typeof hooks["event"]).toBe("function");
  });

  test("plugin with compactionContext=false excludes compaction hook", async () => {
    const mod = await import("../src/index.ts");
    
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ compactionContext: false }));

    const mockInput = {
      client: { session: { prompt: async () => {} } },
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await mod.default(mockInput);

    expect(hooks["experimental.session.compacting"]).toBeUndefined();
    expect(typeof hooks["tool.execute.before"]).toBe("function");
    expect(typeof hooks["tool.execute.after"]).toBe("function");
    expect(typeof hooks["event"]).toBe("function");
  });

  test("plugin with customTools=false excludes custom tools", async () => {
    const mod = await import("../src/index.ts");
    
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(configPath, JSON.stringify({ customTools: false }));

    const mockInput = {
      client: { session: { prompt: async () => {} } },
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await mod.default(mockInput);

    expect(hooks.tool).toBeUndefined();
    expect(typeof hooks["tool.execute.before"]).toBe("function");
    expect(typeof hooks["tool.execute.after"]).toBe("function");
    expect(typeof hooks["event"]).toBe("function");
  });

  test("plugin with all optional features disabled", async () => {
    const mod = await import("../src/index.ts");
    
    const tempDir = mkdtempSync(join(tmpdir(), "cog-test-"));
    const configPath = join(tempDir, ".cog-opencode.json");
    writeFileSync(
      configPath,
      JSON.stringify({
        systemPrompt: false,
        compactionContext: false,
        customTools: false,
      })
    );

    const mockInput = {
      client: { session: { prompt: async () => {} } },
      directory: tempDir,
      project: {},
      worktree: "",
      serverUrl: "",
      $: {},
    };

    const hooks = await mod.default(mockInput);

    expect(hooks["experimental.chat.system.transform"]).toBeUndefined();
    expect(hooks["experimental.session.compacting"]).toBeUndefined();
    expect(hooks.tool).toBeUndefined();
    expect(typeof hooks["tool.execute.before"]).toBe("function");
    expect(typeof hooks["tool.execute.after"]).toBe("function");
    expect(typeof hooks["event"]).toBe("function");
  });
});
