# LESSONS - auto-maintained by scripts/lessons.py

> Machine-owned. Do NOT hand-edit. Changes are overwritten on the next `lessons.py` write.
> Canonical state lives in `.specs/lessons.json`. Edit lessons only via the script.
> promote_threshold=2 distinct features · window_days=45 · quarantine_threshold=2

## Confirmed (load these at Specify/Design)

Corroborated across multiple features. Safe to apply as guidance.

_none_

## Candidates (under observation - do NOT load as guidance yet)

Seen once or not yet corroborated. Tracked, not trusted.

### L-001 - Test component empty states explicitly in unit specs, not only populated list fixtures
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `angular-components` · harmful: 0
- features: jogos-de-fe
- evidence: AC 1.1 (jogos-de-fe.component.spec.ts) (angular-components)
- last seen: 2026-12-28T13:42:48Z

### L-002 - Test modal edit flows in components for both pre-fill state and update submission, not only create flows
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `angular-components` · harmful: 0
- features: jogos-de-fe
- evidence: AC 1.3, AC 3.4 (jogos-de-fe.component.spec.ts, jogo-fe-detalhe.component.spec.ts) (angular-components)
- last seen: 2026-12-28T13:42:48Z

### L-003 - Add explicit unit tests for every edge case listed in spec.md, including cross-mode data preservation
- signal: `ac_gap` · recurrence: 1 feature(s) · scope: `domain-utils` · harmful: 0
- features: jogos-de-fe
- evidence: Edge Case 7 (jogos-de-fe.utils.spec.ts) (domain-utils)
- last seen: 2026-12-28T13:42:48Z

## Quarantined (failed when applied - ignore)

A confirmed lesson that recurred alongside failure. Kept for the maintainer to review.

_none_
