import { expect, test } from "@playwright/test";
import path from "node:path";

const FLOOD_TEXT =
  "Children are stuck near the school, roads are blocked and water levels are rising.";

for (const vp of [
  { name: "mobile", width: 360, height: 800 },
  { name: "desktop", width: 1440, height: 900 },
]) {
  test(`flood scenario end-to-end (${vp.name} ${vp.width}px)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });

    // 1. Home page
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator('a[href="tel:112"]:visible').first()).toBeVisible();

    const overflowHome = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowHome).toBe(false);

    await page.screenshot({
      path: path.join("docs", "screenshots", `home-${vp.name}.png`),
      fullPage: true,
    });

    // 2. Navigate to /report via flood scenario card
    await page.locator('a[href="/report?scenario=flood"]').click();
    await expect(page).toHaveURL(/\/report\?scenario=flood/);

    const textarea = page.locator("#emergency-text");
    await expect(textarea).toHaveValue(FLOOD_TEXT);

    await page.screenshot({
      path: path.join("docs", "screenshots", `report-${vp.name}.png`),
      fullPage: true,
    });

    // 3. Submit report (ephemeral, without polluting live responder DB) -> /r/[id]
    await page.getByRole("checkbox").uncheck();
    await page.getByRole("button", { name: /Analyze/i }).click();
    await expect(page).toHaveURL(/\/r\/[A-Za-z0-9_-]+/, { timeout: 35_000 });

    // Critical urgency & Call 112 & immediate steps visible
    await expect(page.getByText(/CRITICAL URGENCY/i)).toBeVisible();
    await expect(page.locator('a[href="tel:112"]:visible').first()).toBeVisible();
    await expect(page.getByText(/Immediate Safety Steps/i)).toBeVisible();

    // Shareable report textarea present
    const shareBox = page.getByLabel("Editable shareable report text");
    await expect(shareBox).toBeVisible();
    await expect(shareBox).toHaveValue(/Unverified Summary/);

    const overflowResult = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(overflowResult).toBe(false);

    await page.screenshot({
      path: path.join("docs", "screenshots", `result-${vp.name}.png`),
      fullPage: true,
    });
  });
}
