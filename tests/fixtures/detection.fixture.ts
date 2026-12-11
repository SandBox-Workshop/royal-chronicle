import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createCampaignSnapshotFixture } from "./campaign-snapshot.fixture.js";

import type { CampaignSnapshotFixture } from "./campaign-snapshot.fixture.js";

/**
 * Représente les fichiers temporaires utilisés
 * pour tester la détection.
 */
export interface DetectionFixture {
  readonly root: string;
  readonly beforePath: string;
  readonly afterPath: string;
  readonly outputPath: string;
  readonly before: CampaignSnapshotFixture;
  readonly after: CampaignSnapshotFixture;
}

/**
 * Crée deux snapshots temporaires contenant
 * plusieurs changements de campagne.
 *
 * @returns Une fixture de détection indépendante.
 */
export async function createDetectionFixture(): Promise<DetectionFixture> {
  const root = await mkdtemp(join(tmpdir(), "royal-chronicle-detection-"));

  const beforePath = join(root, "before.json");
  const afterPath = join(root, "after.json");
  const outputPath = join(root, "events.json");

  const before = createCampaignSnapshotFixture();
  const after = structuredClone(before);

  after.time.hour += 1;
  after.faction.money += 500;
  after.faction.name = "Les Sentinelles";
  after.faction.area = "Venge";

  try {
    await writeFile(beforePath, JSON.stringify(before), "utf8");
    await writeFile(afterPath, JSON.stringify(after), "utf8");

    return {
      root,
      beforePath,
      afterPath,
      outputPath,
      before,
      after,
    };
  } catch (error: unknown) {
    await rm(root, {
      recursive: true,
      force: true,
    });

    throw error;
  }
}
