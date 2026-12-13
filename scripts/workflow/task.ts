import { execFileSync } from "node:child_process";

export type Runner = (command: string, args: string[]) => string;
interface Issue { number: number; title: string; state: string }
interface PullRequest { number: number; state: string; headRefOid: string; baseRefName: string }
interface PullRequestStatus extends PullRequest {
  mergeStateStatus: string;
  statusCheckRollup: { conclusion?: string; state?: string }[];
}
type Wait = () => void;
const waitForGitHub: Wait = (): void => {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000);
};

/** Construit un nom de branche associé à une issue. */
export function branchName(issue: Issue): string {
  const slug = issue.title.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/g, "");
  return `feat/${issue.number}-${slug || "task"}`;
}

/** Extrait le numéro d'issue d'une branche de travail. */
export function issueNumber(branch: string): number {
  const match = /^(?:feat|fix|chore)\/([1-9]\d*)-[a-z0-9-]+$/.exec(branch);
  if (!match || !Number.isSafeInteger(Number(match[1]))) { throw new Error("Expected an issue-linked task branch"); }
  return Number(match[1]);
}

/** Orchestre Git et GitHub sans modifier automatiquement le code applicatif. */
export class TaskWorkflow {
  public constructor(private readonly run: Runner, private readonly wait: Wait = waitForGitHub) {}

  private git(...args: string[]): string { return this.run("git", args); }
  private gh(...args: string[]): string { return this.run("gh", args); }
  private clean(): void {
    if (this.git("status", "--porcelain")) { throw new Error("Working tree is not clean"); }
  }
  private branch(): string { return this.git("branch", "--show-current"); }
  private issue(number: number): Issue {
    return JSON.parse(this.gh("issue", "view", String(number), "--json", "number,title,state")) as Issue;
  }
  private prs(branch: string): PullRequest[] {
    return JSON.parse(this.gh("pr", "list", "--base", "dev", "--head", branch, "--state", "all", "--json", "number,state,headRefOid,baseRefName")) as PullRequest[];
  }

  /** Démarre une tâche depuis dev, sans écraser une branche existante. */
  public start(value: string): void {
    if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) { throw new Error("Invalid issue number"); }
    this.clean();
    if (this.branch() !== "dev") { throw new Error("Start tasks from dev"); }
    const issue = this.issue(Number(value));
    if (issue.state !== "OPEN") { throw new Error("Issue is not open"); }
    this.git("pull", "--ff-only", "origin", "dev");
    if (this.git("rev-parse", "HEAD") !== this.git("rev-parse", "origin/dev")) { throw new Error("Local dev differs from origin/dev"); }
    this.git("switch", "-c", branchName(issue));
  }

  /** Publie les commits existants et attend la fusion validée par GitHub. */
  public publish(): void {
    this.clean();
    const branch = this.branch();
    const issue = this.issue(issueNumber(branch));
    if (issue.state !== "OPEN") { throw new Error("Issue is not open"); }
    const prs = this.prs(branch);
    if (prs.some((pr) => pr.state === "MERGED")) { throw new Error("Task already merged; run task:sync"); }
    this.git("fetch", "origin", "dev");
    if (this.git("rev-list", "--count", "origin/dev..HEAD") === "0") { throw new Error("No task commits to publish"); }
    this.git("push", "-u", "origin", branch);
    let pr = prs.find((item) => item.state === "OPEN");
    if (!pr) {
      this.gh("pr", "create", "--base", "dev", "--head", branch, "--title", issue.title, "--body", `Related to #${issue.number}`);
      pr = this.prs(branch).find((item) => item.state === "OPEN");
    }
    if (!pr) { throw new Error("Could not locate open pull request"); }
    this.finishPullRequest(pr.number, branch);
  }

  /** Attend les contrôles et actualise la branche sans réécrire son historique. */
  private finishPullRequest(number: number, branch: string): void {
    const id = String(number);
    for (let attempt = 0; attempt < 120; attempt++) {
      const pr = JSON.parse(this.gh("pr", "view", id, "--json", "number,state,headRefOid,baseRefName,mergeStateStatus,statusCheckRollup")) as PullRequestStatus;
      if (pr.baseRefName !== "dev") { throw new Error("Unexpected pull request base"); }
      if (pr.state === "MERGED") { return; }
      if (pr.state !== "OPEN") { throw new Error("Pull request is no longer open"); }
      if (pr.headRefOid !== this.git("rev-parse", "HEAD")) { throw new Error("Remote task branch changed; inspect and synchronize before retrying"); }
      if (pr.mergeStateStatus === "DIRTY") { throw new Error("Pull request has merge conflicts"); }
      if (pr.mergeStateStatus === "BEHIND") {
        this.git("fetch", "origin", "dev");
        try {
          this.git("merge", "--no-edit", "origin/dev");
        } catch (error) {
          throw new Error("Could not merge dev into task branch; resolve or abort the merge before retrying", { cause: error });
        }
        this.git("push", "origin", branch);
      } else if (pr.statusCheckRollup.some((check) => ["FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "ERROR"].includes(check.conclusion ?? check.state ?? ""))) {
        throw new Error("Pull request checks failed; inspect CI before retrying");
      } else if (pr.mergeStateStatus === "CLEAN") {
        try {
          this.gh("pr", "merge", id, "--merge", "--match-head-commit", pr.headRefOid);
        } catch (error) {
          const latest = JSON.parse(this.gh("pr", "view", id, "--json", "state,mergeStateStatus")) as Pick<PullRequestStatus, "state" | "mergeStateStatus">;
          if (latest.state === "MERGED") { return; }
          if (latest.mergeStateStatus !== "BEHIND") { throw new Error("Merge request failed; inspect pull request before retrying", { cause: error }); }
        }
      }
      this.wait();
    }
    throw new Error("Timed out waiting for pull request merge; retry task:publish");
  }

  /** Termine une tâche uniquement si son commit local a été fusionné. */
  public sync(): void {
    this.clean();
    const branch = this.branch();
    const number = issueNumber(branch);
    const head = this.git("rev-parse", "HEAD");
    const pr = this.prs(branch).find((item) => item.state === "MERGED");
    if (!pr) { throw new Error("Current task commit has not been merged"); }
    this.git("fetch", "origin", "dev");
    // Le commit local peut précéder une actualisation distante de la PR.
    this.git("merge-base", "--is-ancestor", head, pr.headRefOid);
    this.git("merge-base", "--is-ancestor", pr.headRefOid, "origin/dev");
    if (this.issue(number).state === "OPEN") {
      this.gh("issue", "close", String(number), "--comment", `Merged in PR #${pr.number}.`);
    }
    this.git("switch", "dev");
    this.git("pull", "--ff-only", "origin", "dev");
    this.git("branch", "-d", branch);
  }
}

/** Exécute une commande sans interprétation par un shell. */
export const execute: Runner = (command, args): string => execFileSync(command, args, { encoding: "utf8", stdio: ["inherit", "pipe", "inherit"] }).trim();
