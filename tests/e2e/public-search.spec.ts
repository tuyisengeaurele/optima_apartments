import { test, expect } from "@playwright/test";

test("browse and filter listings while logged out, then open a listing detail page", async ({
  page,
}) => {
  await page.goto("/search");
  const initialCards = await page.locator("a[href^='/listings/']").count();
  expect(initialCards).toBeGreaterThan(0);

  await page.getByLabel("Min bedrooms").fill("3");
  await page.getByRole("button", { name: "Search" }).click();

  await expect(page).toHaveURL(/bedrooms=3/);
  const filteredCards = page.locator("a[href^='/listings/']");
  await expect(filteredCards.first()).toBeVisible();

  await filteredCards.first().click();
  await expect(page).toHaveURL(/\/listings\//);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
