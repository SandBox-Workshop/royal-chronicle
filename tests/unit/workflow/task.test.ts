import { describe, expect, it, vi } from "vitest";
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
