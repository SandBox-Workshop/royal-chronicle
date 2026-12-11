import { readFile } from "node:fs/promises";
import type { DetectionResult } from "../detection/detection-result.types.js";
import { DetectionResultValidator } from "./detection-result-validator.js";

/** Charge les résultats de détection en lecture seule. */
export class DetectionResultLoader {
  private readonly validator = new DetectionResultValidator();

  /** Charge et valide un fichier JSON, avec prise en charge du BOM UTF-8. */
  public async load(filePath: string): Promise<DetectionResult> {
    if (!filePath.trim()) {throw new Error("Detection file path cannot be empty");}
    const content = await readFile(filePath, "utf8");
    try {
      const input: unknown = JSON.parse(content.replace(/^\uFEFF/u, ""));
      return this.validator.validate(input);
    } catch (error: unknown) {
      throw new Error(`Invalid detection result: ${filePath}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }
}
