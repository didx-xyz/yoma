import type { Page } from "@playwright/test";
import { expect, test } from "../support/test";
import { ApiClient } from "../support/api";
import { CUSTOM_FIELDS, FIXTURES, FIXTURE_TITLE, ROUTES } from "../seed";

// Custom-field ("type-specific") filters on discovery (YOM-1260 / YOM-1262). Every journey narrows
// the search to the six Job fixtures first (CUSTOM_FIELDS.jobFixturesQuery): the random seed
// opportunities carry the same Employment Type, so only the fixtures tell presence from absence.
// Nothing here mutates server state.

type Clause = {
  key: string;
  operator: string;
  value?: string;
  values?: string[];
};

const JOB_FIXTURES = `${ROUTES.discover}?q=${encodeURIComponent(CUSTOM_FIELDS.jobFixturesQuery)}&type=Job`;

const clausesInUrl = (page: Page): Clause[] => {
  const cf = new URL(page.url()).searchParams.get("cf");
  return cf ? (JSON.parse(cf) as Clause[]) : [];
};

const card = (page: Page, title: string) =>
  page.getByRole("heading", { level: 3, name: title, exact: true });

const chip = (page: Page, label: string) =>
  page
    .getByRole("region", { name: "Filters on this search" })
    .getByRole("button", { name: `Remove ${label}` });

const SALARY_CLAUSES: Clause[] = [
  {
    key: CUSTOM_FIELDS.jobSalaryMinimum.key,
    operator: "GreaterThanOrEqual",
    value: "1000",
  },
  {
    key: CUSTOM_FIELDS.jobSalaryDisclosed.key,
    operator: "Equals",
    value: "true",
  },
];
const SALARY_URL = `${JOB_FIXTURES}&cf=${encodeURIComponent(JSON.stringify(SALARY_CLAUSES))}`;

test("custom-field clauses in the URL are applied as chips and narrow the results @smoke", async ({
  page,
}) => {
  await page.goto(SALARY_URL);

  await expect(page).toHaveTitle("Yoma | Discover opportunities");
  await expect(
    chip(page, `${CUSTOM_FIELDS.jobSalaryMinimum.title}: From 1000`),
  ).toBeVisible();
  await expect(
    chip(page, `${CUSTOM_FIELDS.jobSalaryDisclosed.title}: Yes`),
  ).toBeVisible();
  // Only 01 - Job carries a disclosed salary of 1 000.
  await expect(card(page, FIXTURES.job01)).toBeVisible();
  await expect(page.locator("#hdrDiscoveryResults")).toHaveText(/^1 match/);
  await expect(card(page, FIXTURES.job02)).toHaveCount(0);
});

test("picking a type-specific filter in the panel writes the URL, the request and the results", async ({
  page,
}) => {
  const { jobEmploymentType: field } = CUSTOM_FIELDS;
  await page.goto(JOB_FIXTURES);
  // Unfiltered: all six Job fixtures, including the two without custom-field values.
  await expect(card(page, FIXTURE_TITLE(6, "Job", true))).toBeVisible();

  await page.locator("#btnDiscoveryFilters").click();
  const dialog = page.getByRole("dialog", { name: "Filters" });
  await expect(
    dialog.getByRole("heading", { name: "Job filters" }),
  ).toBeVisible();

  // Row 1: field picker (react-select), then the field's own value control.
  await dialog.locator("#discovery-cf-field-row-1").fill(field.title);
  await page.keyboard.press("Enter");
  const search = page.waitForRequest(
    (req) =>
      req.method() === "POST" &&
      req.url().endsWith("/opportunity/search") &&
      Array.isArray(req.postDataJSON()?.customFields),
  );
  await dialog
    .locator(`#input_customfieldfilter_${field.key}`)
    .fill(field.permanent.name);
  await page.keyboard.press("Enter");

  expect((await search).postDataJSON().customFields).toEqual([
    { key: field.key, operator: "AnyOf", values: [field.permanent.key] },
  ]);
  await expect
    .poll(() => clausesInUrl(page))
    .toEqual([
      { key: field.key, operator: "AnyOf", values: [field.permanent.key] },
    ]);

  await dialog.getByRole("button", { name: "Close filters" }).click();
  await expect(
    chip(page, `${field.title}: ${field.permanent.name}`),
  ).toBeVisible();
  // NOTE (YOM-1244 session): the seed leaves fixtures 06/21 without an employment type, but the
  // API back-fills required Job custom fields after start-up (all six Jobs carried "Permanent",
  // modified at API boot, on 2026-11-05), so the count is 4 on a fresh seed and 6 after. Assert the
  // four complete fixtures are present rather than the exact count.
  await expect(page.locator("#hdrDiscoveryResults")).toHaveText(
    /^[46] matches/,
  );
  for (const title of [
    FIXTURES.job01,
    FIXTURES.job02,
    FIXTURE_TITLE(5, "Job"),
    FIXTURE_TITLE(22, "Job"),
  ]) {
    await expect(card(page, title)).toBeVisible();
  }
  // 06/21 are absent only on a fresh seed (see the NOTE above); not asserted.
});

test("removing a chip drops that clause and clear filters drops them all", async ({
  page,
}) => {
  await page.goto(SALARY_URL);
  await expect(page.locator("#hdrDiscoveryResults")).toHaveText(/^1 match/);

  await chip(page, `${CUSTOM_FIELDS.jobSalaryDisclosed.title}: Yes`).click();
  await expect.poll(() => clausesInUrl(page)).toEqual([SALARY_CLAUSES[0]]);
  await expect(
    chip(page, `${CUSTOM_FIELDS.jobSalaryMinimum.title}: From 1000`),
  ).toBeVisible();

  await page.locator("#btnDiscoveryClearFilters").click();
  await expect
    .poll(() => new URL(page.url()).searchParams.has("cf"))
    .toBe(false);
  await expect(
    page.getByRole("region", { name: "Filters on this search" }),
  ).toHaveCount(0);
  // Clearing also drops the search text, so discovery is back on its home rails.
  await expect(page.getByRole("region", { name: "Featured" })).toBeVisible();
});

test("a Job card names its minimum education, labelled through the Education lookup (BA R19, YOM-1260)", async ({
  page,
  baseURL,
}) => {
  // The seed gives every complete Job the first Education by name; "01 - Job" is one of them.
  const api = await ApiClient.forRole("youth", baseURL!);
  const educations = (await api.get("/lookup/education")) as {
    id: string;
    name: string;
  }[];
  await api.dispose();
  const expected = [...educations].sort((a, b) =>
    a.name.localeCompare(b.name),
  )[0]!.name;

  // The salary URL leaves exactly one result, so the fact belongs to 01 - Job.
  await page.goto(SALARY_URL);
  await expect(card(page, FIXTURES.job01)).toBeVisible();
  await expect(page.locator("#hdrDiscoveryResults")).toHaveText(/^1 match/);

  const fact = page.getByRole("button", {
    name: `${expected} required (Minimum education: ${expected})`,
  });
  await expect(fact).toBeVisible();
  // The facts are what the card shows, not a raw lookup id.
  await expect(page.getByText(/^[0-9a-f]{8}-[0-9a-f]{4}-/)).toHaveCount(0);
});

test("a country no live opportunity lists still reads as its name, never a GUID (YOM-1262)", async ({
  page,
  baseURL,
}) => {
  // The Where labels come from the facet list (countries with live opportunities) and fall back
  // to the full lookup; a profile country outside the facet list once showed as its id.
  const api = await ApiClient.forRole("youth", baseURL!);
  type Country = { id: string; name: string; codeAlpha2: string };
  const [all, facet] = await Promise.all([
    api.get("/lookup/country") as Promise<Country[]>,
    api.get("/opportunity/search/filter/country") as Promise<Country[]>,
  ]);
  await api.dispose();
  const listed = new Set(facet.map((c) => c.id));
  const unlisted = all.find((c) => !listed.has(c.id) && c.codeAlpha2 !== "WW");
  test.skip(!unlisted, "every country has a live opportunity in this seed");

  await page.goto(`${ROUTES.discover}?where=${unlisted!.id}`);
  await expect(chip(page, `Where: ${unlisted!.name}`)).toBeVisible();
  await expect(page.locator("#hdrDiscoveryResults")).toHaveText(/^0 matches/);
  await expect(page.getByText(/^[0-9a-f]{8}-[0-9a-f]{4}-/)).toHaveCount(0);
});
