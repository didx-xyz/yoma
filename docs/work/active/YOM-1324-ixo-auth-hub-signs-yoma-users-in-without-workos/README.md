# Epic: YOM-1324 — IXO Auth Hub signs Yoma users in without WorkOS

## Meta

- **Epic**: [YOM-1324](https://linear.app/didx/issue/YOM-1324)
- **Owners**: Robbie (keycloak), Adrian (API hand-off)
- **Areas**: keycloak, api
- **Status**: review
- **Started**: 2026-11-25
- **Branch**: `feature/yom-1324-ixo-auth-hub-signs-yoma-users-in-without`

## Why This Epic Exists

IXO's Auth Hub signs Yoma users in through WorkOS, which uses the `ixo-webos` Keycloak client. WorkOS needs an email address and sends an extra email code at every sign-in, so phone-only users cannot sign in. IXO is moving the hub to Keycloak directly through a new client. `ixo-webos` stays until IXO says it can be switched off.

## Child Features

| Folder | Ticket | Area | Status |
| --- | --- | --- | --- |
| [`YOM-1324-ixo-auth-hub-signs-yoma-users-in-without-workos/`](./YOM-1324-ixo-auth-hub-signs-yoma-users-in-without-workos/feature.md) | [YOM-1324](https://linear.app/didx/issue/YOM-1324) | keycloak, api | review |

## API Hand-off Follow-up (2026-11-30)

IXO confirmed its `/users/access` endpoint supports phone-only accounts with Yoma sign-in through Keycloak SSO (not authentication using a Yo-ID credential).
Remove the API's legacy email-only skip without changing the existing payload: Yoma's phone number is
already sent as `profile.mobile`. Implementation and Stage acceptance are tracked in the feature below.
This follow-up does not change Keycloak, Helm, credentials or the existing environment gates.

### Verified-contact follow-up

PR #2052 deployed to Stage; IXO confirmed email sign-in and then requested a phone-confirmation flag.
Adrian proposed a different contract: include only verified contacts, omit each unconfirmed contact,
and require at least one verified email or phone. Michael subsequently accepted this matrix and the
no-flag contract on 2026-11-30. Omitted contacts may be absent or null; mobile must use E.164 with a
leading `+`. IXO is updating its test endpoint; deployment readiness and end-to-end acceptance still
need confirmation. No confirmation fields are added.

The domain owns contact eligibility; IXO infrastructure omits null `profile.email` / `profile.mobile`.
`profile.userId` and `profile.username` remain unchanged identity metadata, not assertions of contact
verification. IXO must use the verified contact fields, not infer ownership from `username`.
Alison retains email-only authentication rules; Umuzi retains its ID-only correlation redirect.

## Out of Scope (whole epic)

- Switching off `ixo-webos`. IXO tells us when.
- Sending the client secret to IXO. Robbie sends it through a 1Password share.
