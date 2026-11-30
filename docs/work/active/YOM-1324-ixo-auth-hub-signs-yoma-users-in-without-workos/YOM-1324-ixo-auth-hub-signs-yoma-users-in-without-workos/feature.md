# Feature: ixo-auth-hub Keycloak client

## Meta

- **Feature**: `ixo-auth-hub` client in the `yoma` realm
- **Epic**: [YOM-1324](../README.md)
- **Ticket**: [YOM-1324](https://linear.app/didx/issue/YOM-1324)
- **Owner**: Robbie (Keycloak), Adrian (API hand-off)
- **Areas**: keycloak, api
- **Status**: review — verified-contact matrix tested locally and accepted by IXO; pending Adrian review and Stage rollout
- **Started**: 2026-11-25

## Problem / Goal

IXO's Auth Hub needs its own confidential OIDC client so it can sign Yoma users in without WorkOS. IXO's spec: authorization code flow only, a client secret, PKCE with S256, RS256 ID tokens, scopes `openid profile email phone`, no `offline_access`, exact callback URIs, post-logout URIs with a trailing `*`, no web origins.

## Out of Scope

- Changes to `ixo-webos`.
- Client secrets in `helm/keycloak/conf/*/secrets.yaml`. Robbie adds them.

## Plan

The client is in `src/keycloak/exports/01-yoma-realm.yaml`, after `ixo-webos`. Per-environment values:

| Env var | Where | Value |
| --- | --- | --- |
| `CLIENT_IXO_AUTH_HUB_ENABLED` | `helm/keycloak/values.yaml`, compose | `"true"` |
| `CLIENT_IXO_AUTH_HUB_REDIRECT_URIS` | `conf/{local,dev,stage,prod}/values.yaml`, compose | JSON array |
| `CLIENT_IXO_AUTH_HUB_POST_LOGOUT_REDIRECT_URIS` | same | one string joined with `##` |
| `CLIENT_IXO_AUTH_HUB_SECRET` | `conf/{dev,stage,prod}/secrets.yaml` under `config-cli.secrets`, compose | per environment |

Local, Dev and Stage use IXO's non-production hubs (`dev.auth.ixo.earth`, `test.auth.ixo.earth`). Prod uses `auth.ixo.earth`.

## Tasks

- [x] Add the client to the realm export
- [x] Add env values for compose, Local, Dev, Stage and Prod
- [x] Verify on the local compose stack (see Decisions, 2026-11-25)
- [x] Add `CLIENT_IXO_AUTH_HUB_SECRET` to Local, Dev, Stage and Prod `secrets.yaml`
- [x] Deploy to Dev
- [x] Merge PR #2044, which deploys to Stage, then send IXO the Stage client ID and secret
- [x] IXO tests on Stage (IXO confirmed on 2026-11-26)
- [x] Enable on Prod by removing the `CLIENT_IXO_AUTH_HUB_ENABLED: "false"` override
- [ ] Cherry-pick the client and the Prod enable into `current`, cut a patch release, and send IXO the Prod secret

## Decisions

- 2026-11-30 (approved package maintenance): Adrian requested stable updates while retaining .NET 10. Updated only Sentry.AspNetCore 7.0.1 -> 7.1.0, Schick.Keycloak.RestApiClient 26.7.4 -> 26.8.2 and AWSSDK.S3 4.1.2.1 -> 4.1.3. All targets remain net10.0; no Microsoft/EF/Npgsql major upgrades. Full solution restore/build and formatting were verified explicitly with SDK 10.0.403, since the machine's default SDK is 11.0.100. Full suite after restore: 2,529 total, zero errors/failures/skips, three not run.
- 2026-11-30 (partner acceptance): Michael accepted the matrix and presence-means-verified contract without confirmation flags. Missing contacts may be omitted or null. Mobile must be E.164 including `+` for exact matching to the Keycloak token. Yoma's user upsert already normalizes phone to E.164 and validates international format; IXO mapping preserves the stored value (trimming only). HTTP regression coverage asserts the leading `+` and country code. IXO's corresponding test-endpoint update is not yet confirmed deployed.
- 2026-11-30 (follow-up): Supersedes the IXO-only part of the earlier verified-email gate decision below. A confirmed phone permits IXO hand-off even when email exists but is unconfirmed. Filter both contacts independently using nonblank value plus confirmation exactly `true`; null/false confirmation is not verified. If neither remains, return a validation error before the provider call. Do not mutate the user record or add confirmation flags. Partner approval of the proposed contract remains outstanding; see the epic README.
- 2026-11-30 (follow-up): Use explicit partner switches for contact and profile rules. Alison and Umuzi retain their existing behaviour. SAYouth, Jobberman, JobJack and unknown future partners throw `NotSupportedException` if user authentication is enabled without implemented rules; the existing warning/default-URL fallback handles this without calling a provider or saving a link. Partners without the capability continue to bypass this path.
- 2026-11-30: IXO confirmed `/users/access` now supports users without email. Authentication is Yoma sign-in through Keycloak SSO, not through a Yo-ID credential. Remove the legacy email-only return in `IXOClient.Authenticate`. Keep the existing `UserAccessRequest`: `profile.userId` is Yoma's application user ID (not a newly introduced Keycloak subject), `profile.username` is the username, `profile.mobile` comes from `User.PhoneNumber`, and `profile.email` remains nullable. No phone number is fabricated or substituted into email.
- 2026-11-30: The shared profile validator must no longer bypass IXO when email is missing. First name, surname and country remain required; missing values should reach the UI as validation errors, not be swallowed as a failed hand-off. Preserve Alison's email-less fallback and linked-user rules. Keep the verified-email requirement when an email is present; this request removes the missing-email skip, not that security check.
- 2026-11-30: Keep environment gating, response validation, token URL encoding, partner-user mapping and best-effort fallback on partner failure unchanged. Regression tests mock the provider HTTP boundary. Real Jambo sign-in remains an IXO Stage acceptance test; no live partner call is made by the unit suite.

## API Hand-off Follow-up Tasks

- [x] Trace existing phone mapping through the shared service and IXO request serializer.
- [x] Remove the IXO email-only skip and align required-profile validation.
- [x] Add regression tests for null/empty/whitespace email, email-only and email-plus-phone payloads, tokenized navigation, partner mapping, disabled sync and failure/invalid-response handling.
- [x] Adrian reviewed and shipped the initial email-guard removal via PR #2052.
- [x] Initial change deployed to Stage; IXO confirmed email accounts work end to end.
- [ ] IXO confirms Jambo sign-in and opportunity context for a phone-only account; verify an email account still works.

### Verified-contact follow-up tasks

- [x] Implement the contact matrix in domain and omit filtered contacts in the IXO JSON payload.
- [x] Explicitly enumerate current partners and reject unsupported authentication rules by default.
- [x] Add coverage for absent, empty, whitespace and present contacts with true/false/null confirmation.
- [x] Complete local build, regression and formatting checks: final review expanded coverage to 656 PartnerSync tests, all passing. Full runner reports 2,529 total, zero failures/errors/skips and three not run. Changed-file formatting passes.
- [ ] Adrian reviews the uncommitted change.
- [x] IXO accepts the no-flag contact contract before rollout (Michael's reply, 2026-11-30).
- [ ] Deploy approved follow-up to Stage and test both-contact and phone-only SSO cases with IXO.

| Email | Phone | Contact payload / outcome |
| --- | --- | --- |
| Absent | Absent | Block |
| Absent | Unconfirmed | Block |
| Absent | Confirmed | Phone only |
| Unconfirmed | Absent | Block |
| Unconfirmed | Unconfirmed | Block |
| Unconfirmed | Confirmed | Phone only |
| Confirmed | Absent | Email only |
| Confirmed | Unconfirmed | Email only |
| Confirmed | Confirmed | Both |

Absent includes empty/whitespace. Unconfirmed includes null confirmation. A true flag without a
nonblank contact value does not satisfy verification. The user's stored profile is unchanged.

### Stage Acceptance

With IXO user authentication enabled, sign in to Yoma using a phone-only account with first name,
surname and country, then open a pull-synced IXO opportunity and select **Go to opportunity**.
Confirm Jambo receives the hand-off token and signs the same user in at the selected opportunity.
Repeat with an email account. A phone-only profile missing required details must receive the existing
profile-completion validation rather than silently bypassing the hand-off. Tokens must not be copied
into tickets or screenshots. No historical user/contact data backfill is required.

## Keycloak Decisions (existing)

- 2026-11-25: Multi-value URIs come from one env var each. keycloak-config-cli substitutes variables into the raw file before it parses YAML (`KeycloakImportProvider.substituteImportResource`, v6.5.1), so `redirectUris: $(env:X)` with `X='["a","b"]'` becomes a YAML list. `post.logout.redirect.uris` is a string attribute, so its env var uses Keycloak's `##` separator. New clients with several URIs should follow this pattern. Existing single-URL clients are unchanged.
- 2026-11-25: No env var defaults. With `import.var-substitution.undefined-is-error=true` (the config-cli default), a missing secret or URI fails the import loudly instead of creating a client with an empty secret.
- 2026-11-25: `basic` is a default scope. Since Keycloak 25 `auth_time` comes only from the `basic` scope mapper. `ixo-webos` and the realm's `defaultDefaultClientScopes` do not include `basic`.
- 2026-11-25: `fullScopeAllowed: false` and no `roles`, `yoma-api` or `audience_scope` scopes. The hub does not call the Yoma API, so tokens carry no roles or Yoma API audience.
- 2026-11-25: `frontchannelLogout: false`. IXO gave no front-channel logout URL.
- 2026-11-25: Verified on the local compose stack (Keycloak 26.8.1, config-cli 6.5.1) with a password user carrying email and a verified phone:
  - config-cli imported cleanly. The client had both redirect URIs, the `##` post-logout string, PKCE S256, RS256 and default scopes `basic profile email phone` with no optional scopes.
  - Code flow with PKCE and the secret returned an RS256 ID token with `iss`, `sub`, `auth_time`, `email`, `email_verified`, `phone_number` and `phone_number_verified`.
  - Requests without PKCE, with `plain` PKCE, with `offline_access` (`invalid_scope`), with a wrong or suffixed callback, or with a wrong secret all failed.
  - Silent SSO returned a code. `prompt=login` and `max_age=0` both showed the login form, and `auth_time` advanced after the new sign-in.
  - Logout redirected to `.../logged-out?foo=bar`. An unlisted post-logout URI was rejected.
  - `sub` stayed the same after the user's email and phone number changed.

## Gotchas

- The issuer follows the request host (`--hostname-strict=false`). IXO must use `https://stage.yoma.world/auth/realms/yoma` and `https://yoma.world/auth/realms/yoma`. `auth.` and `keycloak.` hosts give different issuers.
- The deployed realm file comes from git at the deployed commit. Merging without the secrets in Dev, Stage and Prod `secrets.yaml` fails the config-cli import on the next deploy, including Prod, where the client is disabled.
- `max_age=0` re-prompts only once the last sign-in is at least one second old (`OIDCLoginProtocol.isAuthTimeExpired`). IXO also sends `prompt=login`, so this does not matter in practice.
- Google and Facebook users see the Keycloak login page again, but Google or Facebook may sign them back in without a password.
- A user who deletes their account and registers again gets a new `sub`. A Dev reset changes every `sub`.

## Links

- Epic: [YOM-1324](../README.md)
- Ticket: [YOM-1324](https://linear.app/didx/issue/YOM-1324)
- PRs: [#2044](https://github.com/didx-xyz/yoma/pull/2044), [#2047](https://github.com/didx-xyz/yoma/pull/2047) (Prod enable)
- Related: YOM-1298 and YOM-1300 (`ixo-webos`), YOM-1299 (`offline_access` and SSO sessions)
