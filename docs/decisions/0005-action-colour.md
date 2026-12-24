# 0005 — Lead action colour (OPEN)

- Status: proposed — waiting for the owner

## Context
The code today: action controls use `actionColors.fill = #F81947` (`apps/customer/src/theme/tokens.ts`). Brand colours are lime `#A8D93A` and ink `#101C10`; `colors.primary = #155DFC` also exists. Some designs used brand green `#1E5B33`, others blue.

## Decision
Not made. Until the owner decides, keep using `actionColors` as they are and do not introduce a new action colour.

## Consequences
The design-system work (one action token for all apps) is blocked on this choice.
