import { describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { branchName, issueNumber, TaskWorkflow } from "../../../scripts/workflow/task.js";

describe("Automatisation Git", () => {
  it("normalise le titre", () => {
    expect(branchName({ number: 62, title: "Été / Git !", state: "OPEN" })).toBe("feat/62-ete-git");
  });
  it("refuse une branche protégée", () => {
    expect(() => issueNumber("dev")).toThrow();
  });
  it("extrait le numéro", () => {
    expect(issueNumber("feat/62-workflow")).toBe(62);
  });
  it("refuse les modifications locales", () => {
    const run = vi.fn((): string => " M package.json");
    expect(() => new TaskWorkflow(run).publish()).toThrow("Working tree");
    expect(run).toHaveBeenCalledTimes(1);
  });
  it("refuse un numéro invalide", () => {
    const run = vi.fn((): string => "");
    expect(() => new TaskWorkflow(run).start("0")).toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it("refuse une tâche non fusionnée", () => {
    const run = vi.fn().mockReturnValueOnce("").mockReturnValueOnce("feat/62-workflow").mockReturnValueOnce("abc").mockReturnValueOnce("[]");
    expect(() => new TaskWorkflow(run).sync()).toThrow("has not been merged");
    expect(run).toHaveBeenCalledTimes(4);
  });
  it("crée une branche depuis dev à jour", () => {
    const run = vi.fn().mockReturnValueOnce("").mockReturnValueOnce("dev").mockReturnValueOnce(JSON.stringify({ number: 62, title: "Workflow", state: "OPEN" })).mockReturnValueOnce("").mockReturnValueOnce("abc").mockReturnValueOnce("abc").mockReturnValueOnce("");
    new TaskWorkflow(run).start("62");
    expect(run).toHaveBeenLastCalledWith("git", ["switch", "-c", "feat/62-workflow"]);
  });
});

describe("Publication avec protection de branche", () => {
  const branch = "feat/80-workflow";
  const pr = { number: 79, state: "OPEN", headRefOid: "abc", baseRefName: "dev", mergeStateStatus: "CLEAN", statusCheckRollup: [] };

  function runner(states: object[]): Mock<(command: string, args: string[]) => string> {
    let head = "abc";
    return vi.fn((command: string, args: string[]): string => {
      const key = `${command} ${args.join(" ")}`;
      if (key === "git branch --show-current") { return branch; }
      if (key === "git rev-parse HEAD") { return head; }
      if (key.startsWith("gh issue view")) { return JSON.stringify({ number: 80, title: "Workflow", state: "OPEN" }); }
      if (key.startsWith("gh pr list")) { return JSON.stringify([pr]); }
      if (key.startsWith("gh pr view")) { return JSON.stringify(states.shift() ?? pr); }
      if (key === "git rev-list --count origin/dev..HEAD") { return "1"; }
      if (key === "git merge --no-edit origin/dev") { head = "def"; }
      return "";
    });
  }

  it("actualise une branche en retard puis fusionne son nouveau commit", () => {
    const run = runner([{ ...pr, mergeStateStatus: "BEHIND" }, { ...pr, headRefOid: "def" }, { ...pr, state: "MERGED", headRefOid: "def" }]);
    new TaskWorkflow(run, (): void => {}).publish();
    expect(run).toHaveBeenCalledWith("git", ["merge", "--no-edit", "origin/dev"]);
    expect(run).toHaveBeenCalledWith("gh", ["pr", "merge", "79", "--merge", "--match-head-commit", "def"]);
  });

  it("attend la validation avant de fusionner", () => {
    const run = runner([{ ...pr, mergeStateStatus: "BLOCKED" }, pr, { ...pr, state: "MERGED" }]);
    const wait = vi.fn();
    new TaskWorkflow(run, wait).publish();
    expect(wait).toHaveBeenCalledTimes(2);
  });

  it("refuse une CI en échec", () => {
    const run = runner([{ ...pr, mergeStateStatus: "BLOCKED", statusCheckRollup: [{ conclusion: "FAILURE" }] }]);
    expect(() => new TaskWorkflow(run, vi.fn()).publish()).toThrow("checks failed");
  });

  it("refuse les conflits", () => {
    expect(() => new TaskWorkflow(runner([{ ...pr, mergeStateStatus: "DIRTY" }]), vi.fn()).publish()).toThrow("merge conflicts");
  });

  it("refuse un commit distant inattendu", () => {
    expect(() => new TaskWorkflow(runner([{ ...pr, headRefOid: "other" }]), vi.fn()).publish()).toThrow("Remote task branch changed");
  });

  it("limite les tentatives", () => {
    const wait = vi.fn();
    const states = Array.from({ length: 120 }, () => ({ ...pr, mergeStateStatus: "BLOCKED" }));
    expect(() => new TaskWorkflow(runner(states), wait).publish()).toThrow("Timed out");
    expect(wait).toHaveBeenCalledTimes(120);
  });

  it("synchronise un commit local antérieur au commit fusionné", () => {
    const run = runner([]);
    run.mockImplementationOnce(() => "").mockImplementationOnce(() => branch).mockImplementationOnce(() => "abc").mockImplementationOnce(() => JSON.stringify([{ ...pr, state: "MERGED", headRefOid: "def" }]));
    new TaskWorkflow(run, vi.fn()).sync();
    expect(run).toHaveBeenCalledWith("git", ["merge-base", "--is-ancestor", "abc", "def"]);
    expect(run).toHaveBeenCalledWith("git", ["merge-base", "--is-ancestor", "def", "origin/dev"]);
  });
});
