"""Verify the offline first-use report using synthetic inputs only."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        p = browser.new_page(viewport={"width": 360, "height": 780})
        p.set_content((Path(__file__).resolve().parents[1] / "docs/pilot-scorecard.html").read_text())
        download = p.locator("#export")
        expect(download).to_be_disabled()
        for i in range(10):
            p.locator("form input").nth(i).fill("300" if i < 9 else "301")
            p.locator("select").nth(i).select_option(index=2 if i == 8 else 1)
        expect(download).to_be_disabled()
        for field in p.locator("#sources input").all():
            field.fill("0")
        p.locator("#sources input").first.fill("11")
        expect(download).to_be_disabled()
        p.locator("#sources input").first.fill("7")
        with p.expect_download() as file:
            download.click()
        result = json.loads(file.value.path().read_text())
        assert result == dict(total=10, passed=8, assisted=1, incomplete=0, late=1,
                              thresholdMet=True, sourceCounts=dict(Arbeitnow=7, Remotive=0,
                              Greenhouse=0, Lever=0, Adzuna=0))
        print("PASS scorecard")
