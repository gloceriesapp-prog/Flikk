# Campaign cards

Big sliding cards under the quick categories on Home's All tab. The top of the app takes the colour of
the card in front and blends to the next one as the row slides.

Edited in admin → Welcome block → Campaign cards. Stored in `app_content.copy` (`home.campaigns.*`),
rules in `packages/home-content/campaignCards.js`. Shown instead of the welcome gifts / festive panel
(`festive-panel/useHomeTopPanel.ts`); switched off with that block in "What's on Home".

| File | What it does |
|---|---|
| `CampaignCarousel.tsx` | Endless auto-sliding row and the dashes |
| `CampaignCard.tsx`, `CampaignTile.tsx` | One card and one of its tiles |
| `campaignLayout.ts` | Sizes for the screen width |
| `campaignTintStore.ts` | Front card and scroll position shared with the header |
| `CampaignTint.tsx` | Colour layers drawn in the status strip, header and category row |

Artwork: header 1080 × 310; tiles 400 × 400 cut-outs with no background.
