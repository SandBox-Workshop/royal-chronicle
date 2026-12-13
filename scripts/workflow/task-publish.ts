import { execute, TaskWorkflow } from "./task.js";

try {
  const workflow = new TaskWorkflow(execute);
  if (process.argv.length !== 2) { throw new Error("Unexpected arguments"); }
  workflow.publish();
  console.log("Task command completed.");
} catch (error) {
  console.error(error);
  process.exitCode = 1;
}
