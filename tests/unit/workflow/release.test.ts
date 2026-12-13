import { describe, expect, it } from "vitest";
import { hasChangelog, isNewer, releaseVersion, versionParts, ReleaseWorkflow } from "../../../scripts/workflow/release.js";
import type { Runner } from "../../../scripts/workflow/task.js";

describe("Versions de publication", () => {
  it.each(["v1.0.0", "1.0", "01.0.0", "1.0.0-beta", "1.0.0+build", "9007199254740992.0.0"])("rejette %s", (value) => {
    expect(() => versionParts(value)).toThrow();
  });
  it("accepte une version stable", () => { expect(versionParts("0.5.0")).toEqual([0, 5, 0]); });
  it("compare numériquement", () => { expect(isNewer("0.10.0", "0.9.9")).toBe(true); });
  it("refuse une version identique", () => { expect(isNewer("0.4.1", "0.4.1")).toBe(false); });
  it("refuse une version inférieure", () => { expect(isNewer("0.4.0", "0.4.1")).toBe(false); });
  it("extrait la version de branche", () => { expect(releaseVersion("release/0.5.0")).toBe("0.5.0"); });
  it("refuse dev", () => { expect(() => releaseVersion("dev")).toThrow(); });
  it("reconnaît le changelog", () => { expect(hasChangelog("# Changelog\r\n## [0.5.0] - 2026-12-13", "0.5.0")).toBe(true); });
  it("refuse une autre version", () => { expect(hasChangelog("## [0.5.1]", "0.5.0")).toBe(false); });
});

describe("Sécurité de publication", () => {
  it("refuse un dépôt modifié avant toute écriture", () => {
    const calls: string[] = [];
    const run: Runner = (command, args): string => { calls.push([command, ...args].join(" ")); return " M README.md"; };
    expect(() => new ReleaseWorkflow(run).prepare("0.5.0")).toThrow("Working tree is not clean");
    expect(calls).toEqual(["git status --porcelain"]);
  });
  it("refuse une publication depuis dev", () => {
    const run: Runner = (_command, args): string => args[0] === "branch" ? "dev" : "";
    expect(() => new ReleaseWorkflow(run).publish()).toThrow("Expected a release branch");
  });
  it("refuse un changelog manquant avant le push", () => {
    const run: Runner = (_command, args): string => {
      if (args[0] === "branch") { return "release/0.5.0"; }
      if (args[0] === "show") { return '{"version":"0.5.0"}'; }
      return "";
    };
    expect(() => new ReleaseWorkflow(run, (): string => "# Changelog").publish()).toThrow("Missing release changelog section");
  });
});
