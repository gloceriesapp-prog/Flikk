# Gemini watermark cleanup

Optional client-side preprocessing for new product, gallery and flavour uploads.
Choose **Remove Gemini watermark** in the product image-style panel before selecting files. In Edit Product, **Clean current photo** downloads the saved main photo through an authenticated, bounded, public-product-host-only route. Review the crop, then save the product to publish the replacement. Checking the option alone never changes saved photos.

The pinned `@pilio/gemini-watermark-remover` 1.0.47 ImageData SDK runs only in a lazily loaded Web Worker. No extension, external processing service or runtime model download is used. Only Gemini's supported visible logo is targeted; this does not remove invisible provenance marks.

Flow: original selected file → conservative detection/removal → lossless PNG if changed → crop confirmation → existing upload/optimization → existing None, Standard or Premium background flow. No detection preserves the exact original file. Failures block the batch before upload; partial earlier uploads are not introduced by cleanup. One worker at a time, 20MB / 20MP bounds, 30-second timeout, termination on completion/cancel/unmount.

Scaled/inset exports can evade the SDK's corner anchors. If the SDK misses or reports a visible residual, a bounded coarse-to-fine template search checks only the lower-right region. A strong match (>= .87 normalized correlation) may use adjacent texture with a feathered, colour-compensated boundary to repair the small logo patch. This is **background reconstruction, not lossless recovery**; the form explicitly reports it and requires preview confirmation. The same template must fall below .35 after repair, otherwise it fails. The central product and every pixel outside that small patch remain untouched. The real `test gemini` upload is covered by a regression fixture.

Matching subtracts smooth illumination (linear and quadratic grid moments) so faint logos over light marble or curved plate shadows are recognized without lowering the confidence threshold. Adjacent texture is Poisson blended using a bounded harmonic boundary solve, preventing rectangular lighting seams. Both the real Ajmir Cake photo and the earlier inset photo are regression fixtures, alongside unmarked lighting, circle and texture negatives.

Cleanup results appear **inside** the crop dialog. For **Clean current photo**, a no-detection result stops before upload and leaves the saved photo unchanged; it never silently reuploads the same file as a successful cleanup. New uploads may explicitly retain undetected originals, with the unchanged count visible in the review dialog.

The checkbox is transient and defaults off. It does not alter image-style persistence or require a database migration. The SDK licence is available at `/licenses/gemini-watermark-remover.txt`.
