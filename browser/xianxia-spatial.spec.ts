import { test, expect } from "@playwright/test";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";

const PORT = 8799;
const ORIGIN = `http://127.0.0.1:${PORT}`;

async function waitForServer(timeoutMs = 10_000): Promise<void> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(ORIGIN + "/api/state");
      if (response.ok) return;
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error("Xianxia spatial server did not become ready");
}

test("Xianxia spatial renderer drives the real agency runtime in WebGL", async ({ page }, testInfo) => {
  const child: ChildProcessWithoutNullStreams = spawn(
    process.execPath,
    ["scripts/xianxia-spatial-server.mjs"],
    {
      env: { ...process.env, PORT: String(PORT), HOST: "127.0.0.1" },
      stdio: "pipe",
    },
  );

  try {
    await waitForServer();

    await page.goto(ORIGIN, { waitUntil: "networkidle" });
    await expect(page).toHaveTitle(/Xianxia Spatial/);
    await expect(page.locator("#world")).toBeVisible();

    const before = await page.locator("#events").textContent();
    expect(before).toBe("5");

    const webgl = await page.locator("#world").evaluate((canvas: HTMLCanvasElement) => {
      const gl = canvas.getContext("webgl");
      if (!gl) return { ok: false, width: canvas.width, height: canvas.height, rgba: [] as number[] };
      const px = new Uint8Array(4);
      gl.readPixels(
        Math.max(0, Math.floor(canvas.width * 0.5)),
        Math.max(0, Math.floor(canvas.height * 0.5)),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      return { ok: true, width: canvas.width, height: canvas.height, rgba: [...px] };
    });

    expect(webgl.ok).toBe(true);
    expect(webgl.width).toBeGreaterThan(500);
    expect(webgl.height).toBeGreaterThan(300);
    expect(webgl.rgba.some(channel => channel > 0)).toBe(true);

    const beforeTravel = await page.evaluate(() => (window as any).__xianxiaSpatial.camera().travel);
    await page.keyboard.down("KeyW");
    await page.waitForTimeout(220);
    await page.keyboard.up("KeyW");
    const afterTravel = await page.evaluate(() => (window as any).__xianxiaSpatial.camera().travel);
    expect(afterTravel[1]).toBeGreaterThan(beforeTravel[1]);

    await page.getByRole("button", { name: "GUILE" }).click();
    await expect(page.locator("#events")).toHaveText("7");
    await expect(page.locator("#qi")).toHaveText("4");
    await expect(page.locator("#standing")).toHaveText("1");
    await expect(page.locator("#secrecy")).toHaveText("7");
    await expect(page.locator("#receipt")).toContainText("advancing while keeping the deeper path obscured");

    const state = await fetch(ORIGIN + "/api/state").then(response => response.json()) as {
      schema: string;
      protagonist: { lastAgencyChoice: string | null };
      latestBeat: { choice: string } | null;
      nonClaims: string[];
    };

    expect(state.schema).toBe("XianxiaSpatialProjection/v1");
    expect(state.protagonist.lastAgencyChoice).toBe("guile");
    expect(state.latestBeat?.choice).toBe("guile");
    expect(state.nonClaims).toContain("procedural browser renderer, not Unreal Engine 5");

    await page.screenshot({
      path: testInfo.outputPath("xianxia-spatial-proof.png"),
      fullPage: true,
    });
  } finally {
    child.kill("SIGTERM");
  }
});
