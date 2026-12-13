import { execute, TaskWorkflow } from "./task.js";

try {
  const workflow = new TaskWorkflow(execute);
  if (process.argv.length !== 3) { throw new Error("Usage: pnpm task:start <issue>"); }
  workflow.start(process.argv[2] ?? "");
  console.log("Task command completed.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
