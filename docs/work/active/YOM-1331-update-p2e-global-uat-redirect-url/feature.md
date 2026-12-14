# Feature: YOM-1331 P2E UAT sign-in through the dev B2C tenant

## Meta

- **Feature**: Allow the `p2e-global` client to redirect to P2E's dev Azure AD B2C tenant
- **Epic**: none (partner request from Aapo Kuusela, P2E)
- **Ticket**: [YOM-1331](https://linear.app/didx/issue/YOM-1331/update-p2e-global-uat-redirect-url)
- **Owner**: Robbie
- **Areas**: keycloak
- **Status**: review — PR #2057 open, Stage check and P2E retest owed
- **Started**: 2026-12-09

## Problem / Goal

P2E is testing a new release from their UAT, which signs in through their dev B2C tenant (`learningpassportdev`). `p2e-global` in the `yoma` realm accepted only the prod tenant's redirect URI, so Keycloak rejected sign-ins from P2E's UAT.

## Plan

`p2e-global` reads `redirectUris` from `CLIENT_P2E_GLOBAL_REDIRECT_URIS`, a JSON array. This is the same pattern as `ixo-auth-hub`, because config-cli substitutes variables before it parses YAML. The new variable replaces `CLIENT_P2E_GLOBAL_URL_REDIRECT`.

| Environment | Prod tenant | Dev tenant |
|---|---|---|
| Local, Dev, Stage, Prod, `src/api/docker-compose.yml` | yes | yes |

## Tasks

- [x] Realm export and Helm values for every environment
- [x] `src/api/docker-compose.yml` local import variable
- [ ] Check `p2e-global` lists both URIs in the Stage admin console after deploy
- [ ] Ask Aapo to retest sign-in from P2E's UAT

## Decisions

- 2026-12-09: Prod excludes the dev tenant URI, by Robbie's call. All other environments include it.
- 2026-12-14: Prod now includes the dev tenant URI as well, by Robbie's call. Released from `current` in v3.13.18 alongside backports of PR #2042 and PR #2057.

## Links

- Ticket: [YOM-1331](https://linear.app/didx/issue/YOM-1331/update-p2e-global-uat-redirect-url)
- PRs: [#2057](https://github.com/didx-xyz/yoma/pull/2057)
- Related: PR #2044 (`ixo-auth-hub` JSON-array redirect URIs)
