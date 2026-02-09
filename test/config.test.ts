/**
 * Tests for configuration schema and loader
 */

import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { ConfigSchema, loadConfig, type Config } from "../src/config";
import { mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";

describe("ConfigSchema", () => {
  it("validates correct configuration", () => {
    const config = ConfigSchema.parse({
      mcpPrefix: "test",
      enforcement: "hard",
      softLimit: 5,
      systemPrompt: false,
    });
    expect(config.mcpPrefix).toBe("test");
    expect(config.enforcement).toBe("hard");
    expect(config.softLimit).toBe(5);
    expect(config.systemPrompt).toBe(false);
  });

  it("rejects invalid enforcement values", () => {
    expect(() => {
      ConfigSchema.parse({ enforcement: "invalid" });
    }).toThrow();
  });

  it("rejects softLimit less than 1", () => {
    expect(() => {
      ConfigSchema.parse({ softLimit: 0 });
    }).toThrow();
  });

  it("rejects checkpointInterval less than 3", () => {
    expect(() => {
      ConfigSchema.parse({ checkpointInterval: 2 });
    }).toThrow();
  });

  it("rejects negative injectionCooldownMs", () => {
    expect(() => {
      ConfigSchema.parse({ injectionCooldownMs: -1 });
    }).toThrow();
  });

  it("rejects non-integer softLimit", () => {
    expect(() => {
      ConfigSchema.parse({ softLimit: 3.5 });
    }).toThrow();
  });

  it("rejects non-array additionalCodeTools", () => {
    expect(() => {
      ConfigSchema.parse({ additionalCodeTools: "not-an-array" });
    }).toThrow();
  });

  it("rejects non-array exemptTools", () => {
    expect(() => {
      ConfigSchema.parse({ exemptTools: { tool: "test" } });
    }).toThrow();
  });
});

describe("ConfigSchema defaults", () => {
  it("applies all defaults on empty object", () => {
    const config = ConfigSchema.parse({});
    expect(config.mcpPrefix).toBe(null);
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
    expect(config.systemPrompt).toBe(true);
    expect(config.queryReformulationHints).toBe(true);
    expect(config.checkpointReminders).toBe(true);
    expect(config.checkpointInterval).toBe(15);
    expect(config.consolidationReminder).toBe(true);
    expect(config.activeConsolidation).toBe(false);
    expect(config.compactionContext).toBe(true);
    expect(config.resetOnCompaction).toBe(true);
    expect(config.customTools).toBe(true);
    expect(config.additionalCodeTools).toEqual([]);
    expect(config.exemptTools).toEqual([]);
    expect(config.injectionCooldownMs).toBe(5000);
  });

  it("merges partial overrides with defaults", () => {
    const config = ConfigSchema.parse({
      enforcement: "soft",
      checkpointInterval: 20,
    });
    expect(config.enforcement).toBe("soft");
    expect(config.checkpointInterval).toBe(20);
    expect(config.mcpPrefix).toBe(null); // default
    expect(config.softLimit).toBe(3); // default
    expect(config.systemPrompt).toBe(true); // default
  });

  it("allows null mcpPrefix explicitly", () => {
    const config = ConfigSchema.parse({ mcpPrefix: null });
    expect(config.mcpPrefix).toBeNull();
  });

  it("allows empty arrays for additionalCodeTools and exemptTools", () => {
    const config = ConfigSchema.parse({
      additionalCodeTools: [],
      exemptTools: [],
    });
    expect(config.additionalCodeTools).toEqual([]);
    expect(config.exemptTools).toEqual([]);
  });

  it("allows populated arrays for additionalCodeTools and exemptTools", () => {
    const config = ConfigSchema.parse({
      additionalCodeTools: ["tool1", "tool2"],
      exemptTools: ["tool3"],
    });
    expect(config.additionalCodeTools).toEqual(["tool1", "tool2"]);
    expect(config.exemptTools).toEqual(["tool3"]);
  });
});

describe("loadConfig", () => {
  let testDir: string;

  beforeEach(() => {
    testDir = join(import.meta.dir, ".test-config-" + Date.now());
    mkdirSync(testDir, { recursive: true });
  });

  afterEach(() => {
    rmSync(testDir, { recursive: true, force: true });
  });

  it("returns all defaults when config file does not exist", () => {
    const config = loadConfig(testDir);
    expect(config.mcpPrefix).toBe(null);
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
    expect(config.systemPrompt).toBe(true);
    expect(config.queryReformulationHints).toBe(true);
    expect(config.checkpointReminders).toBe(true);
    expect(config.checkpointInterval).toBe(15);
    expect(config.consolidationReminder).toBe(true);
    expect(config.activeConsolidation).toBe(false);
    expect(config.compactionContext).toBe(true);
    expect(config.resetOnCompaction).toBe(true);
    expect(config.customTools).toBe(true);
    expect(config.additionalCodeTools).toEqual([]);
    expect(config.exemptTools).toEqual([]);
    expect(config.injectionCooldownMs).toBe(5000);
  });

  it("loads and merges valid config file", () => {
    const configFile = join(testDir, ".cog-opencode.json");
    writeFileSync(
      configFile,
      JSON.stringify({
        enforcement: "hard",
        softLimit: 5,
        systemPrompt: false,
      })
    );

    const config = loadConfig(testDir);
    expect(config.enforcement).toBe("hard");
    expect(config.softLimit).toBe(5);
    expect(config.systemPrompt).toBe(false);
    expect(config.mcpPrefix).toBe(null); // default
    expect(config.checkpointInterval).toBe(15); // default
  });

  it("returns defaults on invalid JSON", () => {
    const configFile = join(testDir, ".cog-opencode.json");
    writeFileSync(configFile, "{ invalid json }");

    const config = loadConfig(testDir);
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
  });

  it("returns defaults on validation error", () => {
    const configFile = join(testDir, ".cog-opencode.json");
    writeFileSync(
      configFile,
      JSON.stringify({
        enforcement: "invalid-mode",
        softLimit: -1,
      })
    );

    const config = loadConfig(testDir);
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
  });

  it("returns defaults on empty config file", () => {
    const configFile = join(testDir, ".cog-opencode.json");
    writeFileSync(configFile, "{}");

    const config = loadConfig(testDir);
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
  });

  it("loads config with all fields specified", () => {
    const configFile = join(testDir, ".cog-opencode.json");
    const fullConfig = {
      mcpPrefix: "my-prefix",
      enforcement: "soft",
      softLimit: 2,
      systemPrompt: false,
      queryReformulationHints: false,
      checkpointReminders: false,
      checkpointInterval: 10,
      consolidationReminder: false,
      activeConsolidation: true,
      compactionContext: false,
      resetOnCompaction: false,
      customTools: false,
      additionalCodeTools: ["tool1", "tool2"],
      exemptTools: ["tool3"],
      injectionCooldownMs: 10000,
    };
    writeFileSync(configFile, JSON.stringify(fullConfig));

    const config = loadConfig(testDir);
    expect(config.mcpPrefix).toBe("my-prefix");
    expect(config.enforcement).toBe("soft");
    expect(config.softLimit).toBe(2);
    expect(config.systemPrompt).toBe(false);
    expect(config.queryReformulationHints).toBe(false);
    expect(config.checkpointReminders).toBe(false);
    expect(config.checkpointInterval).toBe(10);
    expect(config.consolidationReminder).toBe(false);
    expect(config.activeConsolidation).toBe(true);
    expect(config.compactionContext).toBe(false);
    expect(config.resetOnCompaction).toBe(false);
    expect(config.customTools).toBe(false);
    expect(config.additionalCodeTools).toEqual(["tool1", "tool2"]);
    expect(config.exemptTools).toEqual(["tool3"]);
    expect(config.injectionCooldownMs).toBe(10000);
  });

  it("returns defaults on file read error", () => {
    // Try to load from a directory that doesn't exist
    const config = loadConfig("/nonexistent/path/that/does/not/exist");
    expect(config.enforcement).toBe("escalating");
    expect(config.softLimit).toBe(3);
  });
});
