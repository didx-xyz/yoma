# Front-End Developer Handover Pack — Yoma Web

- **Ticket**: [YOM-1332](https://linear.app/didx/issue/YOM-1332)
- **Area**: `src/web` (Next.js front-end). Owner handing over: Jason.
- **Written**: 2026-12-11. Facts below were read from the repository on that date; anything
  marked _confirm_ was not verifiable from code.
- **Audience**: the incoming front-end developer. Engineer-level — file paths and symbols are
  deliberate (`docs/work` holds technical detail; Linear holds status).

Sections follow the ticket's contents table.

---

## 1. Source Code & Repository Access

### Repository

| Item          | Value                                                                                                                                                                                                                              |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo          | <https://github.com/didx-xyz/yoma> — public, GPL-3.0, managed by the **didx-xyz** GitHub organisation                                                                                                                              |
| Access        | Request write access from the **SRE team** (org owner). Read/clone needs nothing.                                                                                                                                                  |
| Layout        | pnpm monorepo: `src/web` (this pack), `src/api` (.NET 10 API, owner Adrian), `src/keycloak` (themes + providers), `helm/` (Kubernetes charts), `docs/`                                                                             |
| Toolchain     | [mise](https://mise.jdx.dev/) — `mise.toml` pins dotnet, node 24, pnpm 11, helm, tilt. `mise install` then `pnpm install --frozen-lockfile` at the root. Bare shell `node` may be v20; run web tooling through `mise x -- pnpm …`. |
| Conventions   | `/AGENTS.md` (repo workflow, Linear rules, confirmation gate) and `src/web/AGENTS.md` (web commands, e2e rules, session-cookie rule). Read both first.                                                                             |
| Work tracking | `docs/work/README.md` — epic/feature folders under `docs/work/active/`, one handoff per session.                                                                                                                                   |

### Branch structure

| Branch                                         | Role                                                                                                                                                                                                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `master`                                       | Default branch. **Squash-merged** — one commit per PR, titled `type: subject (#NNNN)`. Push to `master` deploys **Stage**.                                                                                                                          |
| `vercel/prod`                                  | Production web pointer. CI force-pushes it on a GitHub **release** (`.github/workflows/cicd.yml`, step "Trigger Vercel Production Deployment"); Vercel builds only `master` and `vercel/prod` (`src/web/ignore-build-step.sh`). Never commit to it. |
| `feature/<ticket>-<slug>`, `fix/…`, `hotfix/…` | Work branches. Linear supplies the name (`gitBranchName`, e.g. `feature/yom-1332-front-end-developer-handover-pack`).                                                                                                                               |
| `dependabot/**`                                | Automated dependency PRs. ~30 are open (next 16.4.5, zod 4, axios 1.20, sharp, moment, …). Dependabot-triggered runs never deploy.                                                                                                                  |
| Stale, never merged                            | `feature/i18n` (2025), `feature/hackathon` (2024), `feature/test-next-logger` (2024), `sre/maintenance-page`, `current`, old `snyk-*`/`release-please`/`proxy-buffer-size`. Historical only; safe to delete after SRE confirms.                     |
| Tags                                           | `vMAJOR.MINOR.PATCH` (latest series `v3.9.x`, `v3.13.x` in docs). A GitHub release on a tag triggers the production deploy.                                                                                                                         |

### Latest code and outstanding changes

- Latest `master` at time of writing (2026-12-14): `719aa0466 feat(web): one search box, one Filters dialog, For you/All, Contract chip, Yo-ID box and renames (YOM-1330) (#2061)`.
- All of Jason's feature branches are squash-merged (verified with `gh pr list --head … --state all`: #2006, #2011, #2013, #2018, #2021, #2031, #2039, #2045, #2053).
- **No outstanding unmerged front-end changes.** Open PRs are Dependabot bumps plus three long-standing non-web items: #1949 (draft docs, YOM-22 IXO SSO epic), #1056 (YouthHub Keycloak client, 2024), #714 (WIP Next logger, 2024).

### Commit / PR conventions

- Conventional commits: `feat: …`, `fix: …`, `chore: …`, `docs: …`; scope with `(web)` where useful.
- PR title follows the same rule; the squash commit gets ` (#NNNN)` appended.
- Docs never cite branch SHAs (they die on squash) — cite PR numbers and file paths (`docs/work/README.md`).
- CI (`cicd.yml`): lint (ESLint + Prettier for web) → Docker build (amd64 + arm64, GHCR `ghcr.io/didx-xyz/yoma-web`) → push → **Playwright e2e** against the compose stack → deploy. PR gate is the `@smoke` subset; every test must pass.

---

## 2. Technical Architecture

### Stack

| Concern      | Choice                                                                                                                                                                                                                                                               | Where                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Framework    | **Next.js 16.2.6, pages router, webpack** (`next build --webpack`), `output: "standalone"`                                                                                                                                                                           | `src/web/next.config.mjs`, `package.json`                                                             |
| UI           | React 19.2.6, TypeScript 5.4 strict (`noUncheckedIndexedAccess`, alias `~/*` → `src/*`)                                                                                                                                                                              | `tsconfig.json`                                                                                       |
| Styling      | Tailwind **v4** (CSS-first `@theme`) + daisyUI 5; `prettier-plugin-tailwindcss` orders classes                                                                                                                                                                       | `src/styles/globals.css`, `src/styles/colors.css`, `tailwind.config.ts` (minimal)                     |
| Auth         | next-auth v4, single Keycloak OIDC provider (`id: "yoma-web"`), JWT strategy                                                                                                                                                                                         | `src/server/auth.ts`                                                                                  |
| Server state | TanStack Query v5 (`staleTime` 1 h, `gcTime` 5 h, no refetch on focus) with SSR prefetch + `HydrationBoundary`                                                                                                                                                       | `src/lib/react-query-config.ts`, `pages/_app.tsx`                                                     |
| Client state | jotai atoms (some `atomWithStorage`) + a few React contexts                                                                                                                                                                                                          | `src/lib/store.tsx`, `src/context/*`                                                                  |
| Forms        | react-hook-form + zod 3 via `zodResolver` (~30 components)                                                                                                                                                                                                           | e.g. `components/Organisation/Upsert/OrgInfoEdit.tsx`                                                 |
| HTTP         | axios — `ApiClient` (browser) / `ApiServer(context)` (SSR)                                                                                                                                                                                                           | `src/lib/axiosClient.ts`, `src/lib/axiosServer.ts`                                                    |
| Rich text    | `@mdxeditor/editor`                                                                                                                                                                                                                                                  | `components/RichText/`                                                                                |
| Maps         | `@googlemaps/js-api-loader` + `@react-google-maps/api`                                                                                                                                                                                                               | `components/Location/googleMaps.ts`, `LocationInput.tsx`, `components/Opportunity/LocationPicker.tsx` |
| Charts       | `react-google-charts`                                                                                                                                                                                                                                                | `components/Organisation/Dashboard/*`                                                                 |
| PWA          | `next-pwa` 5.6 — service worker registered, **no runtime caching/precache** (`runtimeCaching: []`, `buildExcludes: [() => true]`); manifest `public/manifest.json`                                                                                                   | `next.config.mjs`, `pages/_document.tsx`                                                              |
| Telemetry    | Datadog RUM (`@datadog/browser-rum`), GA4 (`react-ga4`), both behind user consent                                                                                                                                                                                    | `src/lib/datadog.ts`, `src/lib/google-analytics.ts`, facade `src/lib/analytics.ts`                    |
| i18n         | **None.** Google Translate widget (`public/scripts/lang-config.js`, `translation.js`, `components/NavBar/LanguageSwitcher.tsx`); language forwarded to Keycloak as `ui_locales`. Copy is hard-coded English. `next.config.mjs` declares `i18n.locales: ["en"]` only. |
| Fonts        | Self-hosted Nunito + Open Sans (Fontsource woff2, OFL) via `next/font/local` — never fetch Google Fonts at build                                                                                                                                                     | `src/lib/fonts.ts`, `src/assets/fonts/`                                                               |
| Env          | `@t3-oss/env-nextjs` schema in `src/env.mjs`; `SKIP_ENV_VALIDATION=1` in Docker build                                                                                                                                                                                | `src/env.mjs`, `.env.example`                                                                         |

Size: ~127 k lines of TS/TSX under `src/web/src`; 63 page files; ~280 component files.

### Source layout (`src/web/src/`)

```
api/        services/*.ts (one file per backend resource) + models/*.ts (hand-written DTOs)
components/ shared UI by domain: Common, Layout, NavBar, Opportunity (Admin/, TabbedDetails/),
            Organisation (Dashboard/, Detail/, Rewards/, Upsert/, Verifications/), MyOpportunity,
            YoID, Credentials, Schema, Referrals, Marketplace, Payout, Treasury, Rewards, Links,
            Location, RichText, Status (Unauthenticated/Unauthorized/NotFound/ApiErrors/Loading*),
            Settings, User, Home, News, Footer, Carousel; root Global.tsx, GoogleAnalytics.tsx
features/   discovery/ — the opportunity search/discovery feature (components, lib, registry, state)
context/    modalConfirmationContext.tsx (promise-based confirm), useHomeLink.tsx, authProvider.tsx
hooks/      useOpportunityMutations.tsx (query keys + detail/lookup queries), useOrganizationRewardMutations.tsx
lib/        axios clients, store.tsx, constants.ts, utils.ts, authUtils.ts, apiErrorUtils.ts,
            analytics/datadog/google-analytics, typeColours.ts, customFields/, credentials/, payout/, treasury/
models/     form view-models (e.g. OrganizationRequestViewModel)
pages/      Next.js routes (below) + pages/api/
server/     auth.ts (NextAuth options, getServerAuthSession)
styles/     globals.css (Tailwind + daisyUI theme), colors.css (palette), FileUpload.css
assets/     fonts
```

### Routing (`src/pages/`)

No `middleware.ts`. **Authorisation is per page** in `getServerSideProps`: check `session.user.roles` / `session.user.adminsOf`, return `{ props: { error: 401 | 403 } }`, page renders `Status/Unauthenticated` or `Status/Unauthorized` (pattern: `pages/admin/index.tsx`).

| Area               | Routes                                                                                                                                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Public             | `/`, `/about`, `/terms`, `/login/return`, `/opportunities/[[...query]]`, `/opportunities/discover`, `/opportunities/[opportunityId]`, `/opportunities/actionLink/verify/[linkId]`, `/marketplace`, `/marketplace/[country]`, `/organisations/register`, `/organisations/register/success`                                    |
| Youth (Yo-ID)      | `/yoid`, `/yoid/passport`, `/yoid/skills`, `/yoid/wallet`, `/yoid/opportunities/{completed,pending,declined,saved}`, `/yoid/opportunities/add`, `/user/profile`, `/user/settings`, `/referrals`, `/referrals/link/[id]`, `/referrals/program/[programId]`, `/referrals/progress/[programId]`, `/referrals/claim/[programId]` |
| Organisation admin | `/organisations`, `/organisations/[id]` (+ `/edit`, `/info`, `/verify`), `/organisations/[id]/opportunities` (+ `/[opportunityId]`, `/info`), `/organisations/[id]/verifications/[[...slug]]`, `/organisations/[id]/stores`, `/organisations/[id]/links/{create,[linkId]}`, `/organisations/dashboard`                       |
| Super admin        | `/admin`, `/admin/skills`, `/admin/connections`, `/admin/treasury`, `/admin/opportunities`, `/admin/links`, `/admin/schemas` (+ `/create`, `/[id]`), `/admin/stores` (+ `/[ruleId]`), `/admin/referrals` (+ `/[id]`, `/links`, `/usage`)                                                                                     |
| Framework          | `_app.tsx`, `_document.tsx`, `401`, `403`, `404`, `500`                                                                                                                                                                                                                                                                      |
| API routes         | `pages/api/auth/[...nextauth].ts` (NextAuth), `pages/api/config/client-env.ts` (returns all `NEXT_PUBLIC_*` at runtime)                                                                                                                                                                                                      |

`[[...query]]` catch-alls carry list-page filters/pagination in the path.

Rewrites (`next.config.mjs`): `/auth/:path*` → `https://${KEYCLOAK_HOSTNAME}/auth/:path*`; dev-only `/api/proxy/:path*` → `http://localhost:5000/api/v3/:path*`.

### Provider tree and layouts

`pages/_app.tsx`: jotai `Provider` → `SessionProvider` → `ThemeProvider` (next-themes, `forcedTheme` from `Page.theme`) → `QueryClientProvider` → `HydrationBoundary` → `ConfirmationModalContextProvider` → `<Global/>` (session→profile sync, RUM consent, referral toasts; 41 KB, read it) → `<Navbar/>` → `getLayout(page)` → `ToastContainer` → `GoogleAnalytics`. NProgress on router events.

Pages opt into layouts with statics: `Page.getLayout = (page) => <YoIDLayout>{page}</YoIDLayout>`, `Page.theme = THEME_PURPLE`. Layouts: `components/Layout/{Main,YoID,YoIDOpportunities,Marketplace}.tsx`.

### State

- **Jotai** (`src/lib/store.tsx`): `userProfileAtom`, `screenWidthAtom`, `activeNavigationRoleViewAtom` (`RoleView.User|Admin|OrgAdmin`), `currentOrganisationIdAtom`/`LogoAtom`/`InactiveAtom`, `currentLanguageAtom`; persisted: `userCountrySelectionAtom`, `rumConsentAtom`, `hasShownRefereePendingToastAtom`, `hasDismissedRefereeWelcomeModalAtom`, `hasSkippedSettingsDialogAtom`.
- **React Query**: query keys centralised in `hooks/useOpportunityMutations.tsx` (`OPPORTUNITY_QUERY_KEYS`). SSR pattern (`pages/opportunities/[opportunityId]/index.tsx`): `new QueryClient(config)` → `getServerAuthSession(context)` → service calls with `context` → `prefetchQuery` → `dehydrate`.
- **Discovery feature** has its own reducer/context: `features/discovery/state/DiscoveryContext.tsx`, `lib/discoveryReducer.ts`; unit-tested pure helpers in `features/discovery/lib/*.test.ts`.

### Theming and responsive rules

- daisyUI theme `light` (`globals.css` `@plugin "daisyui/theme"`): primary `#41204b`, secondary/success `#387f6a`, info `#4cade9`, warning `#f9ab3e`, error `#fe4d57`.
- Role colour themes applied as `data-theme="purple|green|blue|orange|white"` (`THEME_*` in `lib/constants.ts`; `getThemeFromRole()` in `lib/utils.ts`: admin → blue, org admin → green, youth → purple). `.bg-theme`/`.text-theme` selectors in `globals.css`.
- Opportunity/credential type colours: `--color-type-*` in `colors.css`, consumed only via `lib/typeColours.ts`.
- Breakpoints are Tailwind defaults; `md` is the phone/desktop split used throughout (e.g. discovery hero, Filters dialog full-screen below `md`).

### Build, run, test

```bash
cd src/web
pnpm dev                # http://localhost:3000 (needs src/api docker compose up + Keycloak)
pnpm build && pnpm start
pnpm lint / pnpm format
pnpm test               # node:test unit tests, src/**/*.test.ts (register hook: test/register.mjs)
pnpm test:e2e           # Playwright, all projects; test:e2e:smoke = PR gate; :headed / :ui / :coverage / :gaps
pnpm analyze            # bundle analyzer
```

Local prerequisites: `src/api` docker compose (PostgreSQL, Keycloak, API), `127.0.0.1 keycloak` in `/etc/hosts`, `.env` from `.env.example`, `mise x -- pnpm exec playwright install chromium` once. Never run `pnpm build` while `pnpm dev` runs (shared `.next`).

Docker: `src/web/Dockerfile` (node:24-alpine, `pnpm deploy --filter=yoma-web`, standalone server on :3000; build args `NEXT_PUBLIC_ENVIRONMENT`, `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, `NEXT_PUBLIC_GA_MEASUREMENT_ID`).

### Tests

- **E2E** (`src/web/e2e/`, `playwright.config.ts`): projects `warmup`, `setup` (logs the three seeded roles in once → `e2e/.auth/<role>.json`), `anonymous` (`e2e/public`), `youth`, `org-admin`, `admin`, `flows` (cross-role `opportunity-lifecycle.spec.ts`). Import `{ test, expect }` from `e2e/support/test`; assert only on `e2e/seed.ts` data; locators are unique `id="…"` with an `// e2e` comment (no `data-testid`). Rules and route checklist: `docs/work/active/YOM-1311-automated-browser-tests-for-the-web-app/` (`README.md`, `handoffs/2026-11-03-c.md`, `sitemap.md`, `known-gaps.md`).
- **Unit**: co-located `*.test.ts` run by Node's test runner (no Jest/Vitest, despite `src/web/README.md`).
- **Agent roles** (opt-in): `.claude/agents/` designer/developer/reviewer/tester/writer.

---

## 3. UI/UX Documentation

### Figma (historical, for reference only)

These links are a history of designs over several years; the shipped UI has diverged. Treat them as context, not as the spec. Access: request from the product/design owner via the SRE team.

| Area                      | Link                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Home page                 | <https://www.figma.com/file/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?type=design&node-id=13799-35516&mode=design&t=O0UedzvbuJLOHP1w-0>                                                                                                                                                                                                                                                                     |
| Home / About us           | <https://www.figma.com/design/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?node-id=13799-35516&t=WGuNDf3SBn74tByL-1>                                                                                                                                                                                                                                                                                           |
| Yoma youth app            | <https://www.figma.com/file/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?type=design&node-id=9875%3A65631&mode=design&t=VkaLFpMR7vam05g4-1>                                                                                                                                                                                                                                                                    |
| Partner (OP/EP) dashboard | <https://www.figma.com/file/PyFVrNjFhBZE9aCSuorNAE/Yoma-OP%2FEP-Re-Design?type=design&node-id=4558-2209&mode=design&t=Fmnadu4ZanTpQYIT-4> · <https://www.figma.com/file/PyFVrNjFhBZE9aCSuorNAE/Yoma-OP%2FEP-Re-Design?type=design&node-id=2523-11221&mode=design> · <https://www.figma.com/file/PyFVrNjFhBZE9aCSuorNAE/Yoma-OP%2FEP-Re-Design?type=design&node-id=3264-2266&mode=design&t=BjhiV92j4FFTfoCN-0> |
| Yo-ID redesign (V3 demo)  | <https://www.figma.com/file/qowsvel2CwTkZ8SLoWf7E2/V3-Demo?type=design&mode=design&t=JlAQ3yIqi1gghx1q-0>                                                                                                                                                                                                                                                                                                      |
| Yo-ID discovery board     | <https://www.figma.com/board/pFU4xiXPvaOEM82wMkk0fO/Yoma-YoID-Discovery--Client-?node-id=465-339&p=f&t=05IZ7Gyf0MlSAcVf-0> · <https://www.figma.com/board/pFU4xiXPvaOEM82wMkk0fO/Yoma-YoID-Discovery--Client-?node-id=465-339&t=HclgKXFcCHdGCci9-1>                                                                                                                                                           |
| Marketplace               | <https://www.figma.com/file/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?type=design&node-id=13003-60726&mode=design>                                                                                                                                                                                                                                                                                          |
| Super admin portal        | <https://www.figma.com/file/HtijV702l4fRDhZkb7D6yk/Super-Admin-Portal?type=design&node-id=330%3A9283&mode=design&t=qnByMJUXmGVm51Ed-1>                                                                                                                                                                                                                                                                        |
| Referrals                 | <https://www.figma.com/design/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?node-id=16582-89994&t=MSmHgFyzBo1Ltdd3-0> · <https://www.figma.com/design/FpsYBvT8NHvv3DBQuphVsM/Yoma-UX?node-id=887-14&p=f> · <https://www.figma.com/design/RI9Bdjeia0PxJGxxDnIQ6y/Yoma-Youth-Re-Design?node-id=17127-66829&p=f&t=2Cik8pFarMkwN5cu-0>                                                                              |

### Design decisions recorded in the repo

Recent UI work was specified in `docs/work`, not Figma. Start here for current intent:

- `docs/work/active/YOM-1244-customizable-fields-framework/design/` — PO prototype review (2026-11-30), feedback to the designer (2026-12-08), type-colour palette (2026-10-21).
- `docs/work/active/YOM-1244-customizable-fields-framework/YOM-1330-yoma-search-filters-shortcut-chips/feature.md` — the latest discovery/opportunity-page/Yo-ID naming round and its Decisions log.
- `docs/work/active/YOM-1244-customizable-fields-framework/testing/` — plain-language testing guides for BA/testers.

### Design system in code

| Element                 | Source of truth                                                                                                                                                                                                                                                       |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Colour palette          | `src/styles/colors.css` (`--color-purple #41204b`, `--color-green #387f6a`, `--color-blue #4cade9`, `--color-orange #f9ab3e`, `--color-pink #fe4d57`, yellows, greys, beige; `--color-type-*` per opportunity type)                                                   |
| daisyUI semantic tokens | `src/styles/globals.css` `@plugin "daisyui/theme"` block                                                                                                                                                                                                              |
| Typography              | Nunito (headings/body, `--font-nunito`) and Open Sans (`--font-open-sans`), self-hosted; `src/lib/fonts.ts`                                                                                                                                                           |
| Role themes             | purple (youth) / green (org admin) / blue (admin) / orange / white — `data-theme` + `THEME_*` constants                                                                                                                                                               |
| Reusable components     | `components/Common/` (FormField, FormLabel, FormMessage, CustomModal, SafeHtml, buttonStyles.ts, ListPage/\*), `components/Status/`, `components/Layout/`, discovery building blocks in `features/discovery/components/{Discover,Filters,Personalize,Results,shared}` |
| Icons                   | `react-icons`                                                                                                                                                                                                                                                         |
| Toasts                  | `react-toastify`, `theme="colored"`                                                                                                                                                                                                                                   |
| Responsive              | Tailwind defaults; `md` split; `screenWidthAtom` for JS-side checks                                                                                                                                                                                                   |
| Accessibility hooks     | `aria-pressed` switches (e.g. `features/discovery/components/shared/ForYouSwitch.tsx`), `id` on every interactive element (also the e2e contract)                                                                                                                     |

No separate style guide document exists; the code above is the guideline.

---

## 4. API & Backend Integrations

### Backend

- .NET 10 API (`src/api`), base path `/api/v3`. Swagger UI is served at the API root and at `/docs`; JSON at `/swagger/v3/swagger.json` (`src/api/src/application/Yoma.Core.Api/Startup.cs`).
- Environments: Dev `https://v3api.dev.yoma.world/api/v3`, Stage `https://v3api.stage.yoma.world/api/v3`, Prod `https://api.yoma.world/api/v3` (`helm/yoma-web/conf/*/values.yaml`). Local `http://localhost:5000/api/v3`.
- Controllers: ActionLink, Analytics, ExternalPartner (B2B, not used by web), Lookup, MarketPlace, MyOpportunity, NewsFeed, Opportunity, Organization, Referral, SSI, Treasury, User, Webhook (not used by web).
- Partner-facing docs: `docs/b2b/README.md` (B2B API), `docs/sso/README.md` (SSO).

### Web service layer → endpoints (`src/web/src/api/services/`)

| Service file                    | Backend paths                                                                                                    | Exports |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------- |
| `opportunities.ts`              | `/opportunity`, `/opportunity/search…`, `/opportunity/import/*/csv`, `/opportunity/{id}/featured/{bool}`         | 33      |
| `myOpportunities.ts`            | `/myopportunity`, `/myopportunity/action/verify/{admin/files,csv}`                                               | 19      |
| `referrals.ts`                  | `/referral/program…`, `/referral/link…`, `/referral/block…`, `/referral/unblock`                                 | 36      |
| `marketplace.ts`                | `/marketplace/store/…`, `/marketplace/voucher/search`, `/marketplace/store/rule/…`                               | 16      |
| `lookups.ts`                    | `/lookup/{gender,country,language,timeInterval,skill,education,engagement,currency,accessibility,…}`             | 12      |
| `organisations.ts`              | `/organization` (multipart create/update, logo, settings, status, admins)                                        | 11      |
| `user.ts`                       | `/user`, `/user/photo`, `/user/settings`, `/user/goal`, `/user/preferences`                                      | 10      |
| `credentials.ts`                | `/ssi/schema…`, `/ssi/wallet/user/search`, `/ssi/wallet/user/{id}`                                               | 8       |
| `credentialSchemaAdmin.ts`      | wrapper over `credentials.ts`; mock via `lib/credentials/schemaAdminMockApi.ts` when `SCHEMA_ADMIN_MOCK_ENABLED` | 9       |
| `analytics.ts`                  | `/analytics/platform/metrics[/info]`, `/analytics/search/{engagement,opportunities,youth,sso,country}`           | 7       |
| `actionLinks.ts`                | `/actionLink/create/{sharing,instantVerify}`, `/actionLink/{id}…`, `/actionLink/search[/usage]`                  | 7       |
| `payout.ts`                     | `/user/payout/zlto` (POST `?amount=`, GET session), `/user/payout/{id}/cancel`, payout countries                 | 5       |
| `treasury.ts`                   | `/treasury`, `/treasury/conversion/zlto-usd`, payout transaction search                                          | 5       |
| `newsfeed.ts`                   | `/newsfeed/feeds`, article search                                                                                | 2       |
| `uploads.ts` + `tusProtocol.ts` | TUS resumable upload: `POST /uploads`, `PATCH /uploads/{id}` (`TUS_CHUNK_SIZE` in `lib/constants.ts`)            | 3 + 4   |
| `opportunitySearchPayload.ts`   | pure builder `toSearchFilterPayload` for `/opportunity/search` (+ `/admin`, `/admin/csv`)                        | 1       |
| `userPreferencesLive.ts`        | `/user/preferences` + anonymous preferences in localStorage                                                      | 5       |

Every service takes an optional `context`; with it the call goes through `ApiServer(context)` (SSR), without it through `ApiClient` (browser). Route params are validated before interpolation by `lib/apiPath.ts` (`uuidSegment`, `countryCodeSegment`).

### Request/response structures

- DTOs are **hand-written** TypeScript in `src/web/src/api/models/*.ts` (`opportunity.ts`, `myOpportunity.ts`, `organisation.ts`, `user.ts`, `userPreferences.ts`, `credential.ts`, `referrals.ts`, `marketplace.ts`, `payout.ts`, `treasury.ts`, `lookups.ts`, `analytics.ts`, `actionLinks.ts`, `newsfeed.ts`, `location.ts`, `organizationDashboard.ts`, `common.ts`). No OpenAPI code generation — when the API changes, update the model by hand against Swagger.
- Error body: `ErrorResponseItem[]` (`models/common.ts`), parsed by `lib/apiErrorUtils.ts` (`parseApiError`, `extractErrorMessage`, `formatApiErrorMessage`, `toLogSafeError` which strips bearer tokens before logging).
- Custom-field (metadata-driven) contracts shared with the API are documented in `docs/work/active/YOM-1244-customizable-fields-framework/README.md` ("Shared API Contract"); the UI renders them from definitions, so read that before touching opportunity forms/filters.

### Authentication

| Step                    | Detail                                                                                                                                                                                                                                                                                                                |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity provider       | Keycloak realm `yoma`, client `yoma-web` (confidential). `KEYCLOAK_ISSUER`, `KEYCLOAK_CLIENT_ID`, `KEYCLOAK_CLIENT_SECRET` server-side; `NEXT_PUBLIC_KEYCLOAK_DEFAULT_PROVIDER` selects the next-auth provider on the client (`lib/authUtils.ts`).                                                                    |
| Sign-in                 | `handleUserSignIn()` → `signIn("yoma-web", { callbackUrl }, { ui_locales })`. Keycloak login UI is themed in `src/keycloak`. Social (Google/Facebook), phone OTP and partner IdPs (WorkOS, IXO Auth Hub, Atingi, Geo-Wiki) are configured in Keycloak, not in the web.                                                |
| Session                 | next-auth JWT. `jwt` callback decodes `realm_access.roles` and fetches `GET /user` for `adminsOf`; `session` callback exposes `user.{id,name,email,image,roles,adminsOf}`, `accessToken`, `error`. Roles: `Admin`, `OrganisationAdmin`, `User` (`lib/constants.ts`).                                                  |
| Token refresh           | `refreshAccessToken()` — `refresh_token` grant against `${KEYCLOAK_ISSUER}/protocol/openid-connect/token`; failure sets `error: "RefreshAccessTokenError"`, which `Global.tsx` surfaces as a "session expired, log in again" dialog (`e2e/youth/session-expired.spec.ts` covers it).                                  |
| Bearer to API (browser) | `axiosClient.ts` request interceptor caches `getSession()` until expiry and sets `Authorization: Bearer`. On **401**: single-flight refresh (`isRefreshing` + queue), re-`getSession()`, retry once.                                                                                                                  |
| Bearer to API (SSR)     | `axiosServer.ts` reads `getServerAuthSession(context)`. **Always** use `getServerAuthSession` from `~/server/auth`, never `getServerSession` directly — each extra call appends ~6 KB of chunked cookie to `Set-Cookie` and pushes responses over the AWS ALB 32 KB header limit → 502 (YOM-1322, fixed in PR #2039). |
| Sign-out                | `handleUserSignOut()` → next-auth `signOut`; `events.signOut` posts a Keycloak back-channel logout with the refresh token; clears cookie `KEYCLOAK_SESSION`.                                                                                                                                                          |
| Cookies                 | `__Secure-` prefixed names in production; 24 h pkce/state lifetime.                                                                                                                                                                                                                                                   |

### Error handling

- Transport: `axiosClient.ts` response interceptor → NProgress stop, analytics events (`api_authentication_error`, `api_server_error`, `api_timeout_error`, `api_network_error`, `api_client_error`), Datadog `trackError`; `ECONNABORTED` → sticky "Network is slow" toast; slow-request warning toast after `SLOW_NETWORK_MESSAGE_TIMEOUT`; CSV uploads get a 10-minute timeout.
- Presentation: `components/Status/ApiErrors.tsx` (401/403/500 switch, else lists `ErrorResponseItem.message`), `components/Common/FormMessage.tsx`, `react-toastify`.
- Pages: `pages/404.tsx`, `pages/500.tsx` (→ `Status/InternalServerError`), `401.tsx`, `403.tsx`. No React `ErrorBoundary` and no `_error.tsx`.
- Forms: zod schemas with `zodResolver`; server-side validation messages mapped by `lib/{organisation,treasury,payout}/serverErrors.ts`; phone/email helpers in `lib/validate.ts` (`libphonenumber-js`).

### Integration dependencies (web side)

| Integration                          | Where                                                                                                                   | Notes                                                                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Keycloak                             | `server/auth.ts`, `lib/authUtils.ts`, rewrite `/auth/*`                                                                 | see above                                                                                                                             |
| Yoma API                             | all services                                                                                                            | SSR and browser both call it directly (no BFF proxy except the dev-only rewrite)                                                      |
| Google Maps (Places, Geocoding)      | `components/Location/googleMaps.ts`, `LocationInput.tsx`, `LocationPicker.tsx`, `OpportunityCompletionRead.tsx`         | key `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`                                                                                                 |
| Google Analytics 4                   | `lib/google-analytics.ts`, `components/GoogleAnalytics.tsx`                                                             | consent-gated; disabled on localhost                                                                                                  |
| Datadog RUM                          | `lib/datadog.ts`                                                                                                        | site `datadoghq.eu`, service `yoma-web`; consent-gated (`rumConsentAtom` / user setting); local stub logs to `window.DD_LOCAL_EVENTS` |
| Google Translate widget              | `pages/_document.tsx`, `public/scripts/lang-config.js`, `translation.js`                                                | the only "i18n"                                                                                                                       |
| Help Scout beacon                    | `public/scripts/help-scout.js` (loaded in `_document.tsx`)                                                              | support widget                                                                                                                        |
| ZLTO / marketplace / payout          | `services/marketplace.ts`, `services/payout.ts`, `lib/payout/handoff.ts` (opens hosted payout session in a new tab)     | wallet backend is API-side                                                                                                            |
| Credentials / Yo-ID (didx:me, Aries) | `services/credentials.ts` → `/ssi/*`                                                                                    | provider lives behind the API; UI gated by `NEXT_PUBLIC_PASSPORT_ENABLED`                                                             |
| Referrals                            | `services/referrals.ts`, `components/Referrals/*`, `react-share`                                                        | gated by `NEXT_PUBLIC_REFERRALS_ENABLED`                                                                                              |
| File export                          | `file-saver` in `MyOpportunity/OpportunityListItem.tsx`, `Opportunity/Admin/{OpportunityExport,VerificationExport}.tsx` | CSV downloads                                                                                                                         |
| Images                               | `next/image` with S3 bucket `remotePatterns` in `next.config.mjs`                                                       |                                                                                                                                       |

Feature flags: `MARKETPLACE_ENABLED` (server), `NEXT_PUBLIC_PASSPORT_ENABLED`, `NEXT_PUBLIC_REFERRALS_ENABLED` (client), plus `CI` disables the marketplace landing page at build time (`lib/utils.ts` `isBuilding`).

---

## 5. Outstanding Work & Known Issues

None.

---

## 6. User Access & Permissions

Request every item below from the **SRE team** unless stated otherwise. No credentials are stored in this repository; deployment secrets are SOPS-encrypted under `helm/*/conf/*/secrets.yaml` and owned by SRE.

| System                                       | Purpose                                                                                                                                                                                                    | Where / how                                                                                                                                                                    |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GitHub — `didx-xyz` organisation             | Repo write access, PR reviews, Actions runs, GHCR images (`ghcr.io/didx-xyz/yoma-web`)                                                                                                                     | <https://github.com/didx-xyz/yoma> — ask SRE to add you to the org                                                                                                             |
| Linear — YOMA team                           | Tickets, status, handoff links                                                                                                                                                                             | <https://linear.app/didx> — ask the PM/BA for a seat                                                                                                                           |
| Figma                                        | Historical designs (§3)                                                                                                                                                                                    | Ask the product/design owner for file access                                                                                                                                   |
| Vercel                                       | **Production web hosting.** Deploys from `vercel/prod` (pushed by CI on release); `master` builds are previews. Vercel project domain `yoma-six.vercel.app` (allowed origin in `helm/yoma-api/conf/stage`) | Ask SRE for a team seat; production env vars live in the Vercel project settings                                                                                               |
| Kubernetes (EKS) via Helm                    | **Dev** (`dev.yoma.world`) and **Stage** (`stage.yoma.world`) web, plus API/Keycloak in every environment. Deployed by `cicd.yml` only — no manual access needed for front-end work                        | Charts in `helm/yoma-web`; cluster access is SRE-only                                                                                                                          |
| Keycloak admin consoles                      | Realm `yoma` per environment: clients (`yoma-web`), themes, identity providers, test users                                                                                                                 | Ask SRE for the console URLs and an admin account per environment (dev/stage; prod on request)                                                                                 |
| API Swagger                                  | Endpoint reference and try-it-out per environment                                                                                                                                                          | Dev `https://v3api.dev.yoma.world/`, Stage `https://v3api.stage.yoma.world/`, Prod `https://api.yoma.world/` (UI at root and `/docs`); sign in with the environment's Keycloak |
| Google Cloud (project `yoma-v3`)             | Google project for Yoma client ids / API keys — _confirm_ exact scope with SRE                                                                                                                             | <https://console.cloud.google.com/welcome?project=yoma-v3>                                                                                                                     |
| Google Maps Platform (project `yoma-403807`) | Maps/Places/Geocoding API key used by the web                                                                                                                                                              | <https://console.cloud.google.com/google/maps-apis/home;onboard=true?project=yoma-403807>                                                                                      |
| Google Analytics                             | Web analytics property (GA4 measurement id per environment)                                                                                                                                                | <https://analytics.google.com/analytics/web/#/a165934052p426661739/reports/intelligenthome>                                                                                    |
| Datadog (EU)                                 | APM, product analytics, RUM for `yoma-web`                                                                                                                                                                 | <https://app.datadoghq.eu/apm/home> · <https://app.datadoghq.eu/product-analytics> · <https://app.datadoghq.eu/rum/performance-monitoring>                                     |
| Help Scout                                   | Support beacon shown in the app                                                                                                                                                                            | Ask the support/product owner                                                                                                                                                  |

Environment matrix:

| Env   | Web                                                                                           | API                                                       | Deploy trigger                                             |
| ----- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| Local | `http://localhost:3000`                                                                       | `http://localhost:5000/api/v3` (`src/api` docker compose) | —                                                          |
| Dev   | `https://dev.yoma.world` (EKS)                                                                | `https://v3api.dev.yoma.world`                            | PR / branch runs (`workflow_dispatch`, non-draft PR apply) |
| Stage | `https://stage.yoma.world` (EKS)                                                              | `https://v3api.stage.yoma.world`                          | push to `master`                                           |
| Prod  | `https://yoma.world` (Vercel; also `app.yoma.world`, `partner.yoma.world`, `app.yoma.africa`) | `https://api.yoma.world`                                  | GitHub release on a `vX.Y.Z` tag                           |

Ticket lifecycle the team follows (from `/AGENTS.md`): every change has a Linear ticket → status `In Progress` → `In Review` before pushing (comment linking PR + `docs/work` folder) → `Testing` after the Stage deploy (manual today) → done after the release. Agents and humans ask before committing, pushing, opening PRs or writing to Linear.
