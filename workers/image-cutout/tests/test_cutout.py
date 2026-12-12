import os
import sys
import unittest

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import cutout as c  # noqa: E402


def product(w, h, canvas=(1000, 1000), hole=False):
    """An opaque red rectangle of w x h centred on a transparent canvas."""
    img = Image.new("RGBA", canvas, (0, 0, 0, 0))
    x, y = (canvas[0] - w) // 2, (canvas[1] - h) // 2
    ImageDraw.Draw(img).rectangle([x, y, x + w - 1, y + h - 1], fill=(200, 30, 30, 255))
    if hole:
        ImageDraw.Draw(img).rectangle([x + w // 4, y + h // 4, x + 3 * w // 4, y + 3 * h // 4], fill=(0, 0, 0, 0))
    return img


class FitTest(unittest.TestCase):
    def assert_frame(self, result):
        img = result.image
        self.assertEqual(max(img.size), 800)
        self.assertEqual(img.mode, "RGBA")  # transparent: the app draws tile and shadow
        w, h = img.size
        for xy in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)]:
            self.assertEqual(img.getpixel(xy), c.BACKGROUND)

    def assert_centred_on_base_line(self, result):
        w, h = result.image.size
        left, top, right, bottom = result.box
        self.assertEqual(bottom, round(h * 0.9))  # stands on the base line
        self.assertLessEqual(abs(top - (h - bottom)), 1)  # centred vertically
        self.assertLessEqual(abs(left - (w - right)), 1)  # centred horizontally

    def test_wide_product_is_centred_on_a_wide_canvas(self):
        r = c.fit(product(800, 400))
        self.assert_frame(r)
        self.assert_centred_on_base_line(r)
        self.assertEqual(r.image.size, (800, 420))
        self.assertEqual(r.box, (64, 42, 736, 378))
        self.assertIsNone(r.reason)

    def test_tall_product_is_centred_on_a_tall_canvas(self):
        r = c.fit(product(300, 900))
        self.assert_frame(r)
        self.assert_centred_on_base_line(r)
        w, h = r.image.size
        self.assertEqual(h, 800)
        self.assertLess(w, h)
        left, top, right, bottom = r.box
        self.assertEqual((top, bottom), (80, 720))
        self.assertAlmostEqual((right - left) / (bottom - top), 300 / 900, delta=0.01)

    def test_square_product_keeps_the_padding(self):
        r = c.fit(product(500, 500))
        self.assert_centred_on_base_line(r)
        w, h = r.image.size
        left, top, right, bottom = r.box
        self.assertEqual((top, h - bottom), (round(h * 0.1), round(h * 0.1)))
        self.assertGreaterEqual(left, round(w * 0.08) - 1)

    def test_faint_pixels_do_not_widen_crop(self):
        img = product(400, 400)
        ImageDraw.Draw(img).rectangle([0, 0, 50, 50], fill=(0, 0, 0, 40))
        r = c.fit(img)
        left, top, right, bottom = r.box
        self.assertEqual(right - left, bottom - top)  # still the square, not the haze

    def test_two_x_upscale_is_low_resolution(self):
        r = c.fit(product(250, 250))  # needs 2.62x
        self.assertEqual(r.reason, c.REASON_LOW_RES)
        self.assert_frame(r)

    def test_under_two_x_is_fine(self):
        self.assertIsNone(c.fit(product(370, 370)).reason)  # 1.77x

    def test_over_three_x_is_not_enlarged(self):
        r = c.fit(product(200, 200))  # needs 3.28x
        self.assertEqual(r.reason, c.REASON_TOO_SMALL)
        self.assertIsNone(r.image)

    def test_cutout_is_transparent_product_only(self):
        img = Image.new("RGBA", (1000, 1000), (0, 0, 0, 0))
        ImageDraw.Draw(img).ellipse([100, 300, 899, 699], fill=(200, 30, 30, 255))  # 800x400 oval
        r = c.fit(img)
        self.assertEqual(r.cutout.mode, "RGBA")
        self.assertEqual(r.cutout.size, (672, 336))  # the product, no frame
        self.assertEqual(r.cutout.getpixel((336, 168))[3], 255)  # middle opaque
        self.assertEqual(r.cutout.getpixel((0, 0))[3], 0)  # corner see-through
        data = c.to_webp(r.cutout)
        from io import BytesIO
        from PIL import Image as I
        self.assertEqual(I.open(BytesIO(data)).mode, "RGBA")  # alpha survives export

    def test_webp_export(self):
        data = c.to_webp(c.fit(product(500, 500)).image)
        self.assertEqual(data[:4], b"RIFF")
        self.assertEqual(data[8:12], b"WEBP")


class QualityTest(unittest.TestCase):
    def test_clean_cutout_passes(self):
        self.assertTrue(c.check_quality(product(600, 700)).ok)

    def test_tiny_product_fails_coverage(self):
        q = c.check_quality(product(100, 100))
        self.assertFalse(q.ok)
        self.assertLess(q.coverage, c.MIN_COVERAGE)

    def test_nothing_removed_fails_coverage(self):
        self.assertFalse(c.check_quality(product(1000, 1000)).ok)

    def test_hole_fails(self):
        q = c.check_quality(product(600, 700, hole=True))
        self.assertFalse(q.ok)
        self.assertGreater(q.holes, c.MAX_HOLES)

    def test_soft_edges_fail(self):
        img = product(600, 700)
        ImageDraw.Draw(img).rectangle([200, 150, 799, 849], fill=(200, 30, 30, 120))
        q = c.check_quality(img)
        self.assertFalse(q.ok)
        self.assertGreater(q.soft_edge, c.MAX_SOFT_EDGE)

    def test_empty_fails(self):
        self.assertFalse(c.check_quality(Image.new("RGBA", (100, 100))).ok)


class ModelTest(unittest.TestCase):
    def test_default_job_gets_fallback_retry(self):
        self.assertIsNone(c.pinned_model("isnet-general-use"))
        self.assertIsNone(c.pinned_model(None))

    def test_rerun_pins_birefnet(self):
        self.assertEqual(c.pinned_model("birefnet-general"), "birefnet-general")

    def test_bria_is_refused(self):
        with self.assertRaises(ValueError):
            c.remove_background(Image.new("RGB", (10, 10)), "bria-rmbg")


if __name__ == "__main__":
    unittest.main()
