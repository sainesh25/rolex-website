import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";

const SHOTS = "temp/verification/after";
mkdirSync(SHOTS, { recursive: true });

const GLB = "**/models/rolex-submariner.glb";

async function gotoInteractive(page: Page, path = "/") {
  await page.goto(path);
  await page.waitForSelector('main[data-init="INTERACTIVE_READY"]', { timeout: 90000 });
  await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
}

async function webglOffContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (/webgl/i.test(String(type))) return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  return context;
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test.describe("interactive 3D experience", () => {
  test("reaches INTERACTIVE_READY, dismisses the loader and renders the watch", async ({ page }) => {
    const errors = collectErrors(page);
    await gotoInteractive(page);
    await expect(page.locator(".scene-layer canvas")).toBeVisible();
    await expect(page.locator("main")).toHaveAttribute("data-fallback", "false");
    // The overlay is removed from the DOM, not just hidden.
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${SHOTS}/desktop-hero.png` });
    expect(errors).toEqual([]);
  });

  test("scroll story runs forward through every chapter and reverses cleanly", async ({ page }) => {
    const errors = collectErrors(page);
    await gotoInteractive(page);

    const runway = await page.evaluate(() => {
      const el = document.querySelector(".story-scroll");
      const vh = window.innerHeight;
      return { top: el ? el.getBoundingClientRect().top + window.scrollY : 0, height: el?.scrollHeight ?? 0, vh };
    });
    expect(runway.height).toBeGreaterThan(runway.vh * 6);

    const activeChapter = () =>
      page.evaluate(
        () => document.querySelector(".story-progress li.is-active span")?.textContent ?? null,
      );
    const scrollToProgress = async (p: number, expected: string) => {
      await page.evaluate(
        ({ top, height, vh, p }) => {
          const y = top + p * (height - vh);
          window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
        },
        { ...runway, p },
      );
      // ScrollTrigger updates on animation frames; poll briefly under load.
      await expect.poll(activeChapter, { timeout: 10000, message: `chapter at ${p}` }).toBe(expected);
      await page.waitForTimeout(400);
    };

    const forward: [number, string, string | null][] = [
      [0.05, "Introduction", null],
      [0.22, "Macro", "desktop-macro.png"],
      [0.38, "Exploded", "desktop-exploded.png"],
      [0.58, "Movement", "desktop-movement.png"],
      [0.72, "Underwater", "desktop-underwater.png"],
      [0.85, "Reassembly", null],
      [0.97, "Reveal", "desktop-reveal.png"],
    ];
    for (const [p, expected, shot] of forward) {
      await scrollToProgress(p, expected);
      if (shot) await page.screenshot({ path: `${SHOTS}/${shot}` });
    }

    // Reverse scroll must visit the chapters in reverse order.
    await scrollToProgress(0.6, "Movement");
    await scrollToProgress(0.4, "Exploded");
    await scrollToProgress(0.2, "Macro");
    await scrollToProgress(0, "Introduction");
    expect(await page.evaluate(() => window.scrollY)).toBeLessThan(5);
    expect(errors).toEqual([]);
  });

  test("inspection controls change state and return to the story", async ({ page }) => {
    const errors = collectErrors(page);
    await gotoInteractive(page);

    await page.getByRole("button", { name: /Inspect 360/i }).click();
    await expect(page.locator(".configurator")).toBeVisible();

    await page.locator(".configurator").getByRole("button", { name: "Dial", exact: true }).click();
    await page.waitForTimeout(900);

    const exploded = page.locator(".configurator").getByRole("button", { name: "Exploded view" });
    await exploded.click();
    await expect(exploded).toHaveAttribute("aria-pressed", "true");

    const night = page.locator(".configurator").getByRole("button", { name: "Night mode" });
    await night.click();
    await expect(night).toHaveAttribute("aria-pressed", "true");
    await night.click();

    const emerald = page.locator(".configurator").getByRole("button", { name: /Emerald showroom/ });
    await emerald.click();
    await expect(emerald).toHaveAttribute("aria-pressed", "true");

    const plusMinute = page.locator(".configurator").getByRole("button", { name: /\+ minute/ });
    await plusMinute.click();
    await plusMinute.click();
    await expect(page.locator(".configurator .hint", { hasText: "Cerachrom insert rotated" })).toContainText("2°");

    await page.locator('.configurator input[type="range"]').fill("90");
    await expect(page.locator(".configurator .time-row strong")).not.toHaveText("--:--:--");

    await page.locator(".configurator").getByRole("button", { name: "Reset", exact: true }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${SHOTS}/inspect-dial.png` });

    await page.locator(".configurator").getByRole("button", { name: /Exit/ }).click();
    await expect(page.locator(".configurator")).toHaveCount(0);
    await expect(page.locator(".story-overlay")).not.toHaveClass(/is-hidden/);

    // Keyboard path: I opens inspection, Esc returns to the story.
    await page.keyboard.press("i");
    await expect(page.locator(".configurator")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".configurator")).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("deep link initialises movement inspection", async ({ page }) => {
    const errors = collectErrors(page);
    await gotoInteractive(page, "/?mode=inspect&env=emerald&view=movement");
    await expect(page.locator(".configurator")).toBeVisible();
    await expect(
      page.locator(".configurator").getByRole("button", { name: "Exploded view" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.locator(".configurator").getByRole("button", { name: /Emerald showroom/ }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${SHOTS}/inspect-movement.png` });
    expect(errors).toEqual([]);
  });
});

test.describe("required viewports", () => {
  test("desktop layouts have no horizontal overflow and stay interactive", async ({ browser }) => {
    for (const vp of [
      { width: 1920, height: 1080 },
      { width: 1024, height: 768 },
    ]) {
      const context = await browser.newContext({ viewport: vp });
      const page = await context.newPage();
      await gotoInteractive(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      await expect(page.locator(".scene-layer canvas")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/desktop-${vp.width}.png` });
      await context.close();
    }
  });

  test("mobile layouts have no overflow and usable inspection controls", async ({ browser }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 360, height: 800 },
    ]) {
      const context = await browser.newContext({ viewport: vp, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      await gotoInteractive(page);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `${vp.width}x${vp.height}`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${SHOTS}/mobile-${vp.width}-hero.png` });

      await page.getByRole("button", { name: /Inspect 360/i }).click();
      await expect(page.locator(".configurator")).toBeVisible();
      await expect(page.locator(".configurator").getByRole("button", { name: /Front/ })).toBeVisible();
      const chipBox = await page
        .locator(".configurator .chip")
        .first()
        .boundingBox();
      expect(chipBox?.height ?? 0).toBeGreaterThanOrEqual(40);
      const overflowInspect = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflowInspect, `${vp.width} inspect`).toBeLessThanOrEqual(1);
      await page.screenshot({ path: `${SHOTS}/mobile-${vp.width}-inspect.png` });
      await context.close();
    }
  });
});

test.describe("failure paths never trap the user", () => {
  test("WebGL unavailable: static fallback, loader dismissed, usable page", async ({ browser }) => {
    const context = await webglOffContext(browser);
    const page = await context.newPage();
    const errors = collectErrors(page);
    await page.goto("/");
    await page.waitForSelector('main[data-init="FALLBACK_READY"]', { timeout: 20000 });
    await expect(page.locator("main")).toHaveAttribute("data-fallback", "true");
    await expect(page.locator('[data-testid="static-fallback"]')).toBeVisible();
    await expect(page.locator('[data-testid="static-fallback"]')).toHaveAttribute("data-reason", "no-webgl");
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0);
    await expect(page.locator(".scene-layer canvas")).toHaveCount(0);
    await expect(page.locator('[data-testid="static-fallback"]')).toContainText(/WebGL/i);

    // Gallery switches and the selected image really loads.
    await page.getByRole("button", { name: /Dial macro/ }).click();
    const img = page.locator(".static-figure img");
    await expect(img).toHaveAttribute("src", /dial-macro\.jpg/);
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth), { timeout: 10000 })
      .toBeGreaterThan(100);

    // No placeholder mailto links; official external link present.
    await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
    await expect(page.locator('a[href="https://www.rolex.com/"]').first()).toBeVisible();
    await expect(page.locator("#specs")).toContainText("Water resistance");

    // Page scrolls and the header offers a retry.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.getByRole("button", { name: /Retry interactive 3D/ }).first()).toBeVisible();

    await page.screenshot({ path: `${SHOTS}/no-webgl-fallback.png`, fullPage: true });

    // Retry re-runs the state machine and still lands in a usable fallback.
    await page.getByRole("button", { name: /Retry interactive 3D/ }).first().click();
    await page.waitForSelector('main[data-init="FALLBACK_READY"]', { timeout: 20000 });
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator('[data-testid="static-fallback"]')).toBeVisible();
    expect(errors).toEqual([]);
    await context.close();
  });

  test("model URL unavailable: recovers to a terminal usable state", async ({ page }) => {
    await page.route(GLB, (route) => route.abort());
    await page.goto("/");
    await page.waitForFunction(
      () => {
        const init = document.querySelector("main")?.getAttribute("data-init");
        return init === "INTERACTIVE_READY" || init === "FALLBACK_READY";
      },
      undefined,
      { timeout: 40000 },
    );
    const init = await page.locator("main").getAttribute("data-init");
    console.log("[e2e] model URL unavailable → terminal state:", init);
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
    const usable = await page.evaluate(
      () => !!document.querySelector(".scene-layer canvas") || !!document.querySelector('[data-testid="static-fallback"]'),
    );
    expect(usable).toBe(true);
  });

  test("invalid model data: recovers to a terminal usable state", async ({ page }) => {
    await page.route(GLB, (route) =>
      route.fulfill({ status: 200, contentType: "model/gltf-binary", body: "not-a-valid-glb" }),
    );
    await page.goto("/");
    await page.waitForFunction(
      () => {
        const init = document.querySelector("main")?.getAttribute("data-init");
        return init === "INTERACTIVE_READY" || init === "FALLBACK_READY";
      },
      undefined,
      { timeout: 40000 },
    );
    const init = await page.locator("main").getAttribute("data-init");
    console.log("[e2e] invalid model data → terminal state:", init);
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
    const usable = await page.evaluate(
      () => !!document.querySelector(".scene-layer canvas") || !!document.querySelector('[data-testid="static-fallback"]'),
    );
    expect(usable).toBe(true);
  });

  test("stalled model request: watchdog falls back and dismisses the loader", async ({ page }) => {
    await page.route(GLB, async () => {
      // Never respond — simulates a stalled download.
      await new Promise(() => {});
    });
    await page.goto("/");
    await page.waitForSelector('main[data-init="FALLBACK_READY"]', { timeout: 30000 });
    await expect(page.locator('[data-testid="static-fallback"]')).toHaveAttribute(
      "data-reason",
      "init-timeout",
    );
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator('[data-testid="static-fallback"]')).toBeVisible();
  });

  test("WebGL context loss never leaves the loader stuck", async ({ page }) => {
    await gotoInteractive(page);
    const lost = await page.evaluate(() => {
      const canvas = document.querySelector(".scene-layer canvas") as HTMLCanvasElement | null;
      const gl = (canvas?.getContext("webgl2") ?? canvas?.getContext("webgl")) as WebGLRenderingContext | null;
      const ext = gl?.getExtension("WEBGL_lose_context");
      if (!ext) return false;
      ext.loseContext();
      return true;
    });
    test.skip(!lost, "WEBGL_lose_context not supported in this browser");

    await page.waitForFunction(
      () => {
        const init = document.querySelector("main")?.getAttribute("data-init");
        return init === "INTERACTIVE_READY" || init === "FALLBACK_READY";
      },
      undefined,
      { timeout: 20000 },
    );
    const init = await page.locator("main").getAttribute("data-init");
    console.log("[e2e] context loss → terminal state:", init);
    await expect(page.locator('[data-testid="loader"]')).toHaveCount(0, { timeout: 6000 });
    await expect(
      page.locator('[data-testid="static-fallback"], .scene-layer canvas').first(),
    ).toBeVisible();
  });
});
