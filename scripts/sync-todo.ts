import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

interface Label {
  name: string;
}

interface Milestone {
  number: number;
  title: string;
}

interface Issue {
  number: number;
  title: string;
  state: "OPEN" | "CLOSED";
  labels: Label[];
  milestone: Milestone | null;
  url: string;
}

const outputPath = resolve("TODO.md");

function fetchIssues(): Issue[] {
  const output = execFileSync(
    "gh",
    [
      "issue",
      "list",
      "--state",
      "all",
      "--limit",
      "1000",
      "--json",
      "number,title,state,labels,milestone,url",
    ],
    { encoding: "utf8" },
  );

  return JSON.parse(output) as Issue[];
}

function getPriority(issue: Issue): number {
  const labels = issue.labels.map((label) => label.name);

  if (labels.includes("priority:high")) {return 1;}
  if (labels.includes("priority:medium")) {return 2;}
  if (labels.includes("priority:low")) {return 3;}

  return 4;
}

function sortIssues(a: Issue, b: Issue): number {
  return getPriority(a) - getPriority(b) || a.number - b.number;
}

function getProgress(issues: Issue[]): number {
  if (issues.length === 0) {return 0;}

  const closed = issues.filter((issue) => issue.state === "CLOSED").length;

  return Math.round((closed / issues.length) * 100);
}

function escapeMarkdown(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/[\\`*_[\]<>]/g, "\\$&");
}

function formatIssue(issue: Issue): string {
  const checked = issue.state === "CLOSED" ? "x" : " ";
  const priority = getPriority(issue);
  const title = escapeMarkdown(issue.title);

  return (
    `- [${checked}] **P${priority}** ` +
    `[#${issue.number}](${issue.url}) — ${title}`
  );
}

function generateMarkdown(issues: Issue[]): string {
  const closed = issues.filter((issue) => issue.state === "CLOSED").length;

  const groups = new Map<number, Issue[]>();

  for (const issue of issues) {
    const key = issue.milestone?.number ?? Infinity;
    const group = groups.get(key) ?? [];

    group.push(issue);
    groups.set(key, group);
  }

  const lines: string[] = [
    "# Royal Chronicle — TODO",
    "",
    "<!-- Generated automatically. Do not edit. -->",
    "",
    "> Ce document est généré automatiquement depuis GitHub Issues.",
    "",
    "## Avancement global",
    "",
    "| Indicateur | Valeur |",
    "| --- | ---: |",
    `| Total | ${issues.length} |`,
    `| Ouvertes | ${issues.length - closed} |`,
    `| Fermées | ${closed} |`,
    `| Avancement | ${getProgress(issues)} % |`,
    "",
    "## Roadmap",
    "",
  ];

  const sortedGroups = [...groups.entries()].sort(([a], [b]) => a - b);

  for (const [, group] of sortedGroups) {
    const title = escapeMarkdown(
      group[0]?.milestone?.title ?? "Sans milestone",
    );

    const completed = group.filter((issue) => issue.state === "CLOSED").length;

    lines.push(
      `### ${title}`,
      "",
      `**Avancement : ${completed}/${group.length} (${getProgress(group)} %)**`,
      "",
    );

    for (const issue of group.sort(sortIssues)) {
      lines.push(formatIssue(issue));
    }

    lines.push("");
  }

  lines.push(
    "---",
    "",
    "### Priorités",
    "",
    "- **P1** : haute",
    "- **P2** : moyenne",
    "- **P3** : basse",
    "- **P4** : non définie",
    "",
  );

  return lines.join("\n");
}

function main(): void {
  const issues = fetchIssues();
  const markdown = generateMarkdown(issues);

  let previous: string | undefined;

  try {
    previous = readFileSync(outputPath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      throw error;
    }
  }

  if (previous === markdown) {
    console.log("[TODO] Already up to date.");
    return;
  }

  writeFileSync(outputPath, markdown, "utf8");

  console.log(`[TODO] Updated successfully (${issues.length} issues).`);
}

try {
  main();
} catch (error) {
  console.error("[TODO] Synchronization failed:", error);
  process.exitCode = 1;
}
