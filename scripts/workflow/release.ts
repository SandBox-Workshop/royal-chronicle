import { readFileSync } from "node:fs";
import { execute, type Runner } from "./task.js";

interface PullRequest {
  number: number;
  state: string;
  headRefOid: string;
  mergeCommit: { oid: string } | null;
}

/** Valide une version stable, sans préfixe ni préversion. */
export function versionParts(version: string): number[] {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new Error("Expected a stable version (X.Y.Z)");
  }
  const parts = version.split(".").map(Number);
  if (!parts.every(Number.isSafeInteger)) { throw new Error("Invalid version number"); }
  return parts;
}

/** Vérifie que la version cible est strictement supérieure. */
export function isNewer(target: string, current: string): boolean {
  const a = versionParts(target);
  const b = versionParts(current);
  for (let i = 0; i < 3; i++) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) { return difference > 0; }
  }
  return false;
}

/** Extrait la version de la branche de publication. */
export function releaseVersion(branch: string): string {
  if (!branch.startsWith("release/")) { throw new Error("Expected a release branch"); }
  const version = branch.slice(8);
  versionParts(version);
  return version;
}

/** Vérifie la présence d'une section de changelog pour la version. */
export function hasChangelog(markdown: string, version: string): boolean {
  versionParts(version);
  return markdown.split(/\r?\n/).some((line) => line === `## [${version}]` || line.startsWith(`## [${version}] - `));
}

/** Lance pnpm via Node pour éviter les exécutables .cmd sous Windows. */
export const releaseRunner: Runner = (command, args): string => {
  if (command !== "pnpm") { return execute(command, args); }
  const entry = process.env.npm_execpath;
  if (!entry) { throw new Error("Run this command through pnpm"); }
  return execute(process.execPath, [entry, ...args]);
};

/** Orchestre une publication explicite en respectant les PR protégées. */
export class ReleaseWorkflow {
  public constructor(private readonly run: Runner, private readonly read: (path: string) => string = (path): string => readFileSync(path, "utf8")) {}

  private git(...args: string[]): string { return this.run("git", args); }
  private gh(...args: string[]): string { return this.run("gh", args); }
  private clean(): void {
    if (this.git("status", "--porcelain")) { throw new Error("Working tree is not clean"); }
  }
  private fetch(): void { this.git("fetch", "origin", "main", "dev", "--tags"); }
  private versionAt(ref: string): string {
    const data = JSON.parse(this.git("show", `${ref}:package.json`)) as { version: string };
    return data.version;
  }
  private prs(head: string, base: string): PullRequest[] {
    return JSON.parse(this.gh("pr", "list", "--head", head, "--base", base, "--state", "all", "--json", "number,state,headRefOid,mergeCommit")) as PullRequest[];
  }
  private ancestor(older: string, newer: string): void { this.git("merge-base", "--is-ancestor", older, newer); }

  /** Prépare la branche et le changement de version, sans commit ni publication. */
  public prepare(version: string): void {
    versionParts(version);
    this.clean();
    if (this.git("branch", "--show-current") !== "dev") { throw new Error("Prepare releases from dev"); }
    this.git("pull", "--ff-only", "origin", "dev");
    this.fetch();
    if (this.git("rev-parse", "HEAD") !== this.git("rev-parse", "origin/dev")) { throw new Error("Local dev differs from origin/dev"); }
    if (!isNewer(version, this.versionAt("HEAD"))) { throw new Error("Release version must increase"); }
    if (this.git("tag", "--list", `v${version}`)) { throw new Error("Release tag already exists"); }
    this.git("switch", "-c", `release/${version}`);
    this.run("pnpm", ["version", version, "--no-git-tag-version"]);
    console.log("Update README and CHANGELOG, then commit before release:publish.");
  }

  /** Crée ou retrouve une PR, attend ses contrôles et vérifie le commit fusionné. */
  private mergePr(head: string, base: string, oid: string, title: string): string {
    let pr = this.prs(head, base).find((item) => item.headRefOid === oid && item.state !== "CLOSED");
    if (!pr) {
      this.git("push", "origin", `${oid}:refs/heads/${head}`);
      this.gh("pr", "create", "--head", head, "--base", base, "--title", title, "--body", "Automated release workflow.");
      pr = this.prs(head, base).find((item) => item.headRefOid === oid && item.state === "OPEN");
    }
    if (!pr) { throw new Error("Could not locate release pull request"); }
    const number = String(pr.number);
    console.log(`Release PR #${number}: ${head} -> ${base}`);
    if (pr.state !== "MERGED") {
      this.gh("pr", "checks", number, "--required", "--watch");
      this.gh("pr", "merge", number, "--merge", "--match-head-commit", oid);
    }
    const merged = JSON.parse(this.gh("pr", "view", number, "--json", "state,headRefOid,mergeCommit")) as PullRequest;
    if (merged.state !== "MERGED" || merged.headRefOid !== oid || !merged.mergeCommit) { throw new Error("Release PR not merged; retry release:publish"); }
    this.fetch();
    this.ancestor(merged.mergeCommit.oid, `origin/${base}`);
    return merged.mergeCommit.oid;
  }

  /** Crée une branche technique locale depuis une base, sans écraser un travail existant. */
  private mergeBranch(branch: string, base: string, source: string): string {
    const existing = this.git("branch", "--list", branch);
    if (existing) { this.git("switch", branch); }
    else { this.git("switch", "-c", branch, base); }
    this.git("merge", "--no-edit", base);
    this.git("merge", "--no-edit", source);
    return this.git("rev-parse", "HEAD");
  }

  /** Publie la version puis synchronise dev par une PR distincte. */
  public publish(): void {
    this.clean();
    const branch = this.git("branch", "--show-current");
    const version = releaseVersion(branch);
    const tag = `v${version}`;
    const promotion = `automation/promote-${tag}`;
    const sync = `automation/sync-${tag}`;
    const head = this.git("rev-parse", "HEAD");
    if (this.versionAt("HEAD") !== version) { throw new Error("Package version differs from release branch"); }
    if (!hasChangelog(this.read("CHANGELOG.md"), version)) { throw new Error("Missing release changelog section"); }
    this.fetch();
    for (const script of ["lint", "typecheck", "test", "docs:build"]) { this.run("pnpm", [script]); }
    this.clean();
    const devCommit = this.mergePr(branch, "dev", head, `chore(release): prepare ${tag}`);
    let mainCommit: string;
    const previous = this.prs(promotion, "main").find((item) => item.state === "MERGED" && item.mergeCommit);
    if (previous?.mergeCommit) {
      mainCommit = previous.mergeCommit.oid;
      this.ancestor(devCommit, mainCommit);
    } else {
      if (this.git("rev-parse", "origin/dev") !== devCommit) { throw new Error("dev advanced after release preparation; inspect before publishing"); }
      try {
        const oid = this.mergeBranch(promotion, "origin/dev", "origin/main");
        mainCommit = this.mergePr(promotion, "main", oid, `chore(release): publish ${tag}`);
      } finally {
        if (!this.git("status", "--porcelain")) { this.git("switch", branch); }
      }
    }
    this.ancestor(mainCommit, "origin/main");
    if (this.versionAt(mainCommit) !== version) { throw new Error("Merged main version differs from release"); }
    if (!this.git("tag", "--list", tag)) { this.git("tag", "-a", tag, mainCommit, "-m", `Release ${tag}`); }
    if (this.git("rev-parse", `${tag}^{commit}`) !== mainCommit) { throw new Error("Existing tag points to another commit"); }
    this.git("push", "origin", `refs/tags/${tag}`);
    const releases = JSON.parse(this.gh("release", "list", "--limit", "100", "--json", "tagName")) as { tagName: string }[];
    if (!releases.some((item) => item.tagName === tag)) { this.gh("release", "create", tag, "--verify-tag", "--title", tag, "--generate-notes"); }
    this.fetch();
    if (this.git("rev-list", "--count", "origin/dev..origin/main") !== "0") {
      try {
        const oid = this.mergeBranch(sync, "origin/dev", "origin/main");
        this.mergePr(sync, "dev", oid, `chore: synchronize main after ${tag}`);
      } finally {
        if (!this.git("status", "--porcelain")) { this.git("switch", branch); }
      }
    }
    this.git("switch", "dev");
    this.git("pull", "--ff-only", "origin", "dev");
    console.log(`Release ${tag} published and dev synchronized.`);
  }
}
