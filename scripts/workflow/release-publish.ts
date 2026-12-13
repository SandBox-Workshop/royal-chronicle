import { ReleaseWorkflow, releaseRunner } from "./release.js";

try {
  const workflow = new ReleaseWorkflow(releaseRunner);
  workflow.publish();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
