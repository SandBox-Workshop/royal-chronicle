#!/usr/bin/env node

import { Cli } from "./cli.js";

/**
 * Point d'entrée de Royal Chronicle.
 */
const cli = new Cli({
  stdout: (message: string): void => {
    process.stdout.write(message);
  },
  stderr: (message: string): void => {
    process.stderr.write(message);
  },
});

process.exitCode = await cli.run(process.argv.slice(2));
