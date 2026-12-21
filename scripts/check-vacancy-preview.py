"""Run with Python Playwright and Chromium. Set SITE to target a deployment."""

import os
from playwright.sync_api import expect, sync_playwright


def check_preview(page):
    site = os.environ.get("SITE", "http://localhost:3000").rstrip("/")
    page.goto(site + "/search/demo/review", timeout=60000)
    page.get_by_text("Edit details").first.click()
    company = page.locator('[name="company"]')
    company.fill("Preview regression")
    page.get_by_text("Preview vacancy").click()
    confirm = page.get_by_text("Confirm save")
    expect(confirm).to_be_visible()
    page.locator("nav").get_by_text("Add vacancy").click()
    page.wait_for_url("**/demo/import")
    expect(company).to_have_value("")
    expect(confirm).to_have_count(0)


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for width in (1280, 320):
            page = browser.new_page(
                viewport={"width": width, "height": 750},
                is_mobile=width == 320,
                has_touch=width == 320,
            )
            check_preview(page)
            print(f"Preview cleared at {width}px")
            page.close()
