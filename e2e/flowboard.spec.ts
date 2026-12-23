import { test, expect } from "@playwright/test";

test.describe("Flowboard Public & Protected Flows", () => {
  test("marketing landing page displays hero headline and interactive preview", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Make space for better work." })
    ).toBeVisible();
    await page.getByRole("button", { name: "Grounded AI" }).click();
    await expect(
      page.getByText("Gemini Project Manager · Citation-Grounded Summary")
    ).toBeVisible();
  });

  test("unauthenticated visitors accessing /onboarding are redirected to /login", async ({
    page,
  }) => {
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/login\?next=%2Fonboarding/);
  });
});
