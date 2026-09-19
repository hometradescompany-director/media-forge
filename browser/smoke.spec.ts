import { test, expect, chromium } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

import {
  BROWSER_RENDER_SMOKE_CONTRACT,
  browserSmokePassed,
  validateBrowserRenderSmokeEvidence,
  type BrowserRenderSmokeEvidenceV1,
} from "../src/production/browser-render-evidence.js";

const here = path.dirname(fileURLToPath(import.meta.url));

test("Media Forge browser render smoke fixture produces bounded runtime evidence", async ({ browserName }, testInfo) => {
  expect(browserName).toBe("chromium");

  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    const html = await readFile(path.join(here, "smoke.html"), "utf8");
    await page.setContent(html, { waitUntil: "load" });

    const raw = await page.evaluate(async () => {
      const run = (window as typeof window & {
        runMediaForgeSmoke?: () => Promise<any>;
      }).runMediaForgeSmoke;
      if (!run) throw new Error("smoke runner unavailable");
      return run();
    });

    const version = browser.version();
    const browserVersion = version.includes("/") ? version.slice(version.lastIndexOf("/") + 1) : version;
    const browserMajor = Number.parseInt(browserVersion.split(".")[0] ?? "", 10);
    const minimumChromiumMajor = Number.parseInt(
      process.env.MEDIA_FORGE_MIN_CHROMIUM_MAJOR ?? "153",
      10,
    );
    expect(Number.isInteger(browserMajor)).toBe(true);
    expect(browserMajor).toBeGreaterThanOrEqual(minimumChromiumMajor);
    const observedAt = new Date().toISOString();

    const evidence: BrowserRenderSmokeEvidenceV1 = {
      contract: BROWSER_RENDER_SMOKE_CONTRACT,
      fixture: "media-forge-browser-smoke/v1",
      browserName,
      browserVersion: browserVersion || version,
      userAgent: String(raw.browser.userAgent),
      platform: String(raw.browser.platform),
      gpuRenderer: raw.probes.webgl?.renderer ? String(raw.probes.webgl.renderer) : null,
      observedAt,
      probes: [
        {
          name: "canvas2d",
          ok: raw.probes.canvas2d?.ok === true,
          detail: JSON.stringify(raw.probes.canvas2d),
        },
        {
          name: "webgl",
          ok: raw.probes.webgl?.ok === true,
          detail: JSON.stringify(raw.probes.webgl),
        },
        {
          name: "webAudio",
          ok: raw.probes.webAudio?.ok === true,
          detail: JSON.stringify(raw.probes.webAudio),
        },
        {
          name: "videoPlayback",
          ok: raw.probes.videoPlayback?.ok === true,
          detail: JSON.stringify(raw.probes.videoPlayback),
        },
      ],
    };

    expect(validateBrowserRenderSmokeEvidence(evidence)).toEqual([]);
    expect(raw.errors).toEqual([]);
    expect(browserSmokePassed(evidence)).toBe(true);

    const evidenceDir = path.join(testInfo.project.outputDir, "runtime-evidence");
    await mkdir(evidenceDir, { recursive: true });
    await writeFile(
      path.join(evidenceDir, "browser-render-smoke.json"),
      JSON.stringify(evidence, null, 2) + "\n",
      "utf8",
    );
  } finally {
    await browser.close();
  }
});
