import { test, expect } from "@playwright/test";

test.describe("Flowboard public experience", () => {
  test("landing page, preview tabs, and theme switch are usable", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Make space for better work." })).toBeVisible();

    await page.getByRole("button", { name: "Grounded AI" }).click();
    await expect(page.getByText("Gemini Project Manager · Citation-Grounded Summary")).toBeVisible();

    await page.getByRole("button", { name: "Live Analytics" }).click();
    await expect(page.getByText("Completion Rate")).toBeVisible();

    const root = page.locator("html");
    await expect(root).toHaveAttribute("data-theme", /^(light|dark)$/);
    const currentTheme = await root.getAttribute("data-theme");
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(root).not.toHaveAttribute("data-theme", currentTheme || "light");
  });

  test("primary navigation opens login and registration pages", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Sign in" }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();

    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByRole("heading", { name: "Make space for better work" })).toBeVisible();
  });

  test("login form shows API errors to the user", async ({ page }) => {
    await page.route("**/api/auth/login", async (route) => {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "Invalid email or password" }),
      });
    });

    await page.goto("/login");
    await page.getByLabel("Work email").fill("person@example.com");
    await page.getByLabel("Password").fill("incorrect-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator('[role="alert"]').filter({ hasText: "Invalid email or password" })).toBeVisible();
  });

  test("unauthenticated visitors to protected routes are redirected to login", async ({ page }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login\?next=%2Fonboarding/);

    await page.goto("/workspace/demo-workspace");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("invitation acceptance stays public and reports a missing token", async ({ page }) => {
    await page.goto("/invite/accept");
    await expect(page.getByRole("heading", { name: "Workspace Invitation" })).toBeVisible();
    await expect(page.getByText("Invitation token is missing.")).toBeVisible();
  });

  test("landing page has no horizontal overflow on a mobile viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const widths = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(widths.document).toBeLessThanOrEqual(widths.viewport);
  });
});
