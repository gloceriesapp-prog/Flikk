# Header sky

An animated sky behind Home's header, per quick category: Admin → Category header colours → Header effect
(`home.tabHeaderSky.<tabId>` = `day` | `night`). While on, it replaces that tab's colours, the day sky keeps black header text and the
night sky uses white, tabs are flat and black, and it wins over the campaign cards / deal grid header colour.

| File | What it does |
|---|---|
| `HeaderSky.tsx` | Gradient plus the scene, drawn by `top-header/HomeScrollingHeader.tsx` |
| `SnowNight.tsx`, `ShootingStar.tsx` | Falling snow and a shooting star (the star is shared with the emerald sky) |
| `SunAndClouds.tsx` | Sun glow and drifting clouds |
| `skyRamp.ts` | One smooth colour curve, sliced for the header and the search row |
| `skyScenes.ts` | Colours, also handed to the header store for the search row |
| `useSkyMotion.ts`, `useLoop.ts` | Motion stops off screen, in the background and with reduce motion |
