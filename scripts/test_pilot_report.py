"""Run with python scripts/test_pilot_report.py."""
import csv
from pathlib import Path
import runpy
import unittest

root = Path(__file__).resolve().parents[1]
report = runpy.run_path(str(root / "scripts/pilot-report.py"))["report"]
with (root / "docs/pilot-template.csv").open() as template:
    fields = next(csv.reader(template))
row = dict(zip(fields, "active,1,20,2,5,0,active,1,20,1,5,0,100,70".split(","), strict=True))


class ReportTests(unittest.TestCase):
    def test_exact_threshold(self):
        result = report([row] * 6 + [dict(row, decisions2="0")] * 4)
        self.assertEqual(result["numeric_targets"], "targets met")
        self.assertEqual(result["recurring_percent"], 60)
        self.assertEqual(result["weeks"][1]["duplicate_percent"], 5)
        self.assertEqual(result["median_percent_saved"], 30)

    def test_missing_pairs(self):
        result = report([row] + [dict(row, manual="", assisted="")] * 9)
        self.assertEqual(result["numeric_targets"], "pending")
        self.assertEqual(result["missing_pairs"], 9)

    def test_attrition(self):
        left = dict(row, week2="hired", decisions2="0", posts2="0",
                    repeats2="0", checked2="0")
        result = report([left])
        self.assertIsNone(result["weeks"][1]["decision_percent"])
        self.assertIsNone(result["recurring_percent"])
        self.assertEqual(result["weeks"][1]["hired"], 1)

    def test_misses(self):
        result = report([dict(row, missed1="1")] * 10)
        self.assertTrue(result["review_misses"])
        self.assertEqual(result["weeks"][0]["missed_percent"], 20)

    def test_invalid(self):
        for bad in [dict(row, posts2="0"), dict(row, missed2="6"), dict(row, assisted="-1")]:
            with self.assertRaises(ValueError):
                report([bad])


if __name__ == "__main__":
    unittest.main()
