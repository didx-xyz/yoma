import type { Page } from "@playwright/test";
import { expect, test } from "../support/test";
import { FIXTURES, ROUTES } from "../seed";

// Both tests touch the same fixture's saved state → serial. The details route is the heaviest
// page in the app; its first compile on the dev server can exceed a minute, hence slow().
test.describe.configure({ mode: "serial" });
test.slow();

// Fixture ids are random per seed, so the details page is reached through search by title.
async function openFixture(page: Page, title: string) {
  await page.goto(`${ROUTES.discover}?q=${encodeURIComponent(title)}`);
  await openFixtureCard(page, title);
}

// From discovery results already on screen: a client-side navigation, no reload.
async function openFixtureCard(page: Page, title: string) {
  // The search returns exactly this fixture; its CTA is the only /opportunities/<uuid> link
  // (the navbar's hidden drawer also links to /opportunities/discover, so exclude that).
  await expect(
    page.getByRole("heading", { level: 3, name: title, exact: true }),
  ).toBeVisible();
  await page
    .locator('a[href^="/opportunities/"]:not([href*="/discover"])')
    .first()
    .click();
  await page.waitForURL(/\/opportunities\/[0-9a-f-]{36}/, { timeout: 120_000 });
  await expect(
    page.getByRole("heading", { level: 4, name: title }),
  ).toBeVisible();
}

// The breadcrumb returns to discovery with the same search, client-side.
async function backToDiscovery(page: Page) {
  await page.locator("#lnkOpportunityBreadcrumb").click();
  await page.waitForURL(/\/opportunities\/discover/);
}

// The discovery "Saved" pill's count (desktop instance); the badge is not rendered at 0.
async function savedCount(page: Page): Promise<number> {
  await expect(page.locator("#lnkDiscoverySavedMd")).toBeVisible();
  const badge = page.locator("#lblDiscoverySavedCountMd");
  if ((await badge.count()) === 0) return 0;
  return Number((await badge.innerText()).replace(/\D/g, ""));
}

test("details page shows the fixture with its call to action", async ({
  page,
}) => {
  await openFixture(page, FIXTURES.job02);
  await expect(page.locator("#btnOpportunityGoTo")).toBeVisible();
  await expect(page.locator("#btnOpportunitySave")).toBeEnabled();
});

test("save and unsave an opportunity", async ({ page }) => {
  await openFixture(page, FIXTURES.job02);
  const save = page.locator("#btnOpportunitySave");

  // Start from a known state whatever a previous run left behind.
  if ((await save.getAttribute("aria-label")) === "Saved") {
    await save.click();
    await expect(
      page.getByText("Opportunity removed from saved"),
    ).toBeVisible();
  }

  await save.click();
  await expect(page.getByText("Opportunity saved")).toBeVisible();
  await expect(save).toHaveAttribute("aria-label", "Saved");

  await page.goto(ROUTES.yoidSaved);
  await expect(
    page.getByRole("heading", { level: 3, name: FIXTURES.job02, exact: true }),
  ).toBeVisible();

  await openFixture(page, FIXTURES.job02);
  await save.click();
  await expect(page.getByText("Opportunity removed from saved")).toBeVisible();
  await expect(save).toHaveAttribute("aria-label", "Save");
});

test("the Saved count on discovery follows save and unsave without a reload, in every tab (YOM-1262)", async ({
  page,
  context,
}) => {
  await openFixture(page, FIXTURES.job02);
  const save = page.locator("#btnOpportunitySave");
  if ((await save.getAttribute("aria-label")) === "Saved") {
    await save.click();
    await expect(
      page.getByText("Opportunity removed from saved"),
    ).toBeVisible();
  }

  // Every hop from here is client-side: the count must move without a page load — in this tab
  // and in a second one already open on discovery (BroadcastChannel → profile refetch).
  await backToDiscovery(page);
  const before = await savedCount(page);
  const other = await context.newPage();
  await other.goto(ROUTES.discover);
  expect(await savedCount(other)).toBe(before);

  await openFixtureCard(page, FIXTURES.job02);
  await save.click();
  await expect(page.getByText("Opportunity saved")).toBeVisible();
  await backToDiscovery(page);
  await expect(page.locator("#lblDiscoverySavedCountMd")).toHaveText(
    String(before + 1),
  );
  await expect(other.locator("#lblDiscoverySavedCountMd")).toHaveText(
    String(before + 1),
  );

  await openFixtureCard(page, FIXTURES.job02);
  await save.click();
  await expect(page.getByText("Opportunity removed from saved")).toBeVisible();
  await backToDiscovery(page);
  expect(await savedCount(page)).toBe(before);
  await expect
    .poll(() => savedCount(other), { message: "other tab's saved count" })
    .toBe(before);
  await other.close();
});
