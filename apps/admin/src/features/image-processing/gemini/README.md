# Gemini watermark cleanup

Removes the visible four-point Gemini star from a product photo, in the browser, before crop and upload. Tick **Remove Gemini watermark** before choosing photos, or use **Clean current photo** in Edit Product (main photo only). Nothing is uploaded until the crop dialog is confirmed. Invisible provenance marks are not touched.

## How `starLogo.ts` works
1. Searches the bottom-right 30% (of the short side) for a star with curved-in sides, radius 2% to 5% of the short side, about the same distance from the right and bottom edges (8% slack for cropped copies).
   **Clean current photo** also searches further in (bottom-right 60%, radius 1.5% to 7%, any margins), because a cut-out, re-centred photo moves the logo away from the corner. Transparent parts read as white and are never changed. Out there it also demands a steady strength near 0.5, so a fainter moved logo is skipped.
2. Needs at least 80% of the outline to be brighter inside than outside, and a score (that share and the brightness match, averaged) of 0.75 or more.
3. Nudges position, size, curve and softness to the best match, solves the overlay strength (0.15 to 0.6; the standard logo is 0.5), and skips it if parts of the outline are not brightened (a glow or glint).
4. Reverses the overlay, `(pixel - a*255) / (1 - a)`, and inpaints only the thin outline. Every pixel outside the star's box stays identical.

No star found: the original file is used unchanged. Bounds: 20 MB, 20 megapixels, 30 seconds, one image at a time in a Web Worker.

Known limits: only the white star; very faint tip marks can remain on busy textures; a logo far from the corner or outside those sizes is skipped, as is one on a near-white background (where it is barely visible). A photo already cut out or re-framed by the image worker may no longer match, so clean the original download.

Tests: `backend/src/lib/geminiWatermarkPixels.test.ts`.

`locatedLogo.ts` is no longer part of the upload flow; only `scripts/parivar/prepare-images.mjs` uses its reviewed-region repair.
