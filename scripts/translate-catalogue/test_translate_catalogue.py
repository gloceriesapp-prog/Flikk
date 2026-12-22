import unittest
from translate_catalogue import kanglish, split_brand, split_pack, valid

BRANDS = sorted(['Nandini', "Ching's Secret", 'MTR', 'Cadbury Dairy Milk', 'Cadbury'], key=len, reverse=True)


class Rules(unittest.TestCase):
    def test_brand_stays_english_longest_prefix(self):
        self.assertEqual(split_brand('Nandini Toned Milk 500 ml', '', BRANDS), ('Nandini', 'Toned Milk 500 ml'))
        self.assertEqual(split_brand('Cadbury Dairy Milk Silk Bar', '', BRANDS), ('Cadbury Dairy Milk', 'Silk Bar'))
        self.assertEqual(split_brand('MTRS Masala', '', BRANDS), ('', 'MTRS Masala'))
        self.assertEqual(split_brand('Sugar', 'Parishuddha', BRANDS), ('', 'Sugar'))

    def test_pack_size_kept_verbatim(self):
        self.assertEqual(split_pack('Vanilla Ice Cream, 500 ml'), ('Vanilla Ice Cream', '500 ml'))
        self.assertEqual(split_pack('Basmati Rice 1 kg Pouch'), ('Basmati Rice', '1 kg Pouch'))
        self.assertEqual(split_pack('Toor Dal'), ('Toor Dal', ''))

    def test_valid_needs_kannada_and_same_numbers(self):
        self.assertTrue(valid('Nandini Milk 500 ml', 'Nandini ಹಾಲು 500 ml'))
        self.assertFalse(valid('Nandini Milk 500 ml', 'Nandini ಹಾಲು 50 ml'))
        self.assertFalse(valid('Milk', 'Milk'))

    def test_kanglish_alias(self):
        self.assertEqual(kanglish('ಸಕ್ಕರೆ'), 'sakkare')
        self.assertEqual(kanglish('Nandini ಹಾಲು 500 ml'), 'halu')
        self.assertEqual(kanglish('ತೊಗರಿ ಬೇಳೆ'), 'togari bele')


if __name__ == '__main__':
    unittest.main()
