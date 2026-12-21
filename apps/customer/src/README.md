# Customer app source

Read [the current Codex handoff](../CODEX_HANDOFF.md) for recent design decisions
and unfinished work. It was refreshed against the repository on 2026-12-18.
Verify current files and Git status before edits; older chat designs are not all
still active.

## Source map

| Directory | Responsibility |
| --- | --- |
| `api/` | Backend resource clients and shared request handling |
| `components/` | Shared UI, product detail sheets, cart bar and bottom navigation |
| `features/` | Account/session, onboarding, language, tracking and recovery flows |
| `location/` | Native GPS acquisition/filtering and geocoding helpers |
| `navigation/` | Typed routes, navigators and the shared Home shell |
| `screens/` | Browse, location/address, cart/payment, orders and account screens |
| `store/` | Zustand client state for cart, auth and selected delivery location |
| `theme/` | Application colours, fonts and other design tokens |

## Current Home and navigation

`screens/home/app-tiles/` defines Glo Now, Meat & Seafood, Mallige & Puja,
Pre order and Send. Glo Now uses the shopping feed; Meat selects the meat tab;
the other three tiles have dedicated in-place Home views. Send is currently a
UI implementation, not a completed delivery-booking service.

`screens/home/HomeScreen.tsx` coordinates tile/category selection and feed
content. `header-theme/` owns header palettes, `top-header/` owns shared header
presentation, and `browse/` owns virtualised feed rendering. Quick-category
icons fold into a compact label row during scrolling.

`components/BottomNavBar/navMode.ts` centralises shopping, schedule and Send
navigation, compact bar sizing, cart visibility and Call to order visibility.
Scheduling is offered through Pre order mode; ordinary shopping can direct
customers there when a slot is required.

The scheduled home bento entry is `screens/home/today-grid/TodayGridSection.tsx`.
Admin/server content takes precedence over the local schedule fallback.

## Existing commerce and location flows

Cart, checkout, payments, saved addresses and order flows are implemented;
they are not placeholders. Check the relevant code before changing behaviour:

- [Cart and payment flow](screens/cart/README.md)
- [Location, GPS and map configuration](screens/location/README.md)
- [Address flow](screens/address/README.md)
- [Category browsing](screens/categories/README.md)
- [Order summary](screens/order-summary/README.md)

`api/client.ts` centralises backend connectivity. `store/useAuthStore.ts`
owns account/session state; `navigation/types.ts` defines route parameters.
`useLocationStore` holds the selected delivery location, which must remain
distinct from live device GPS. Complete address-book entries are saved through
the backend address API.

## Checks

Run customer checks from `apps/customer`, not the monorepo root:

```sh
npx tsc --noEmit
npx jest --runInBand --watchman=false <focused-test-paths>
```

Choose tests for the changed flow. A passing unit test is not evidence of a
successful live payment, deployed backend or physical-device visual review.
