# Complete eligible referrals before expiry

[YOM-1329](https://linear.app/didx/issue/YOM-1329/complete-eligible-referrals-before-expiry) is an API hotfix owned by Adrian, branched from released v3.13.16 on `fix/referral-completion-before-expiry`.

See the [feature record](YOM-1329-complete-eligible-referrals-before-expiry/feature.md) for status and decisions, and the [single maintained handover](YOM-1329-complete-eligible-referrals-before-expiry/handoffs/2026-12-11-a.md) for implementation, verification and release follow-up.

No frontend, deployment configuration or public API contract change is planned. Jason should check that completed referrals stay completed when the programme closes, and that an overdue pending referral with timely completion becomes Completed. Browser coverage is not claimed by the API tests.
