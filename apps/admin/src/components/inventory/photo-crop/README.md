# Product image crop review

All product cover/gallery uploads use `useProductPhotoCrop` before upload. Gemini cleanup, when selected, remains before the crop review.

The default **Centre product · 4:5** exports a transparent 1000 × 1250 canvas. The preview and export share the draw plan in `lib/productPhotoCrop.ts`. Alpha bounds exclude empty transparent borders; the visible product is contained without distortion and centred on both axes. Default size occupies up to 88% of the frame. Size adjustments keep the same centre. Opaque photos retain their whole scene; subject isolation remains the separate manual background-removal action.

**Fill frame · 4:5** allows manual crop position and zoom. **Keep full original** bypasses client re-encoding. Photos are reviewed per file and exported sequentially; cancelling a batch uploads nothing.

The upload route preserves confirmed 1000 × 1250 framing. The manual cutout route uses `packages/server-media/productCardFrame.cjs` to trim transparent margins and centre the result in the same frame, while retaining the existing preview/Use cutout confirmation. Existing stored photos and the legacy automatic worker placement are unchanged.
