"""Playwright checks. Set LIVE=1 for one live remote feed request on desktop."""
import os
import re
from playwright.sync_api import sync_playwright, expect

site = os.getenv("SITE", "http://localhost:3000").rstrip("/")
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for i, device in enumerate(({}, pw.devices["Pixel 5"])):
            p = browser.new_page(**device)
            p.set_default_timeout(30000)
            requests = []
            p.on("request", lambda r: requests.append(r.url))
            if i or not os.getenv("LIVE"):
                p.route("https://remotive.com/api/**", lambda route: route.fulfill(
                    json={"jobs": [{"title": "Accountant", "id": 123,
                                    "company_name": "Acme", "url": "https://remotive.com/remote-jobs/demo"}]},
                    headers={"Access-Control-Allow-Origin": "*"}))

            def click(text):
                p.get_by_text(text, exact=True).first.click()

            p.goto(site + "/search/demo/review", timeout=90000)
            click("Draft a cover letter")
            p.locator('[name=interest]').first.fill("I love numbers.")
            p.locator('[name=experience]').first.fill("I reviewed 42 budgets.")
            expect(p.get_by_text("Create local draft").first).to_be_disabled()
            p.get_by_label("I confirm").first.check()
            click("Create local draft")
            draft = p.get_by_label("Review and edit").first
            expect(draft).to_have_value(re.compile("42 budgets"))
            draft.fill("Edited letter")
            with p.expect_download() as file:
                click("Download draft")
            assert file.value.path().read_text() == "Edited letter"
            click("Add follow-up")
            p.locator('[name=due]').first.fill("2027-03-14")
            click("Schedule")
            with p.expect_download() as file:
                click("Export saved date (.ics)")
            event = file.value.path().read_text()
            assert "DTSTART;VALUE=DATE:20270314" in event
            if os.getenv("ICAL_OUT"):
                file.value.save_as(os.environ["ICAL_OUT"])
            p.goto(site + "/search/local/profile")
            p.locator('[name=roles]').fill("Accountant")
            p.get_by_text("Save and add").click()
            expect(p.get_by_text("Preview vacancy")).to_be_visible()
            click("Discover")
            p.get_by_label("Job source").select_option("Remotive")
            assert not any("remotive.com/api" in url for url in requests)
            click("Enable Remotive")
            expect(p.get_by_text("Last success")).to_be_visible(timeout=25000)
            click("Refresh now")
            expect(p.get_by_text("Next request after")).to_be_visible()
            assert sum("remotive.com/api" in url for url in requests) == 1
            assert not p.evaluate("document.documentElement.scrollWidth > innerWidth")
            click("Save link to Review")
            click("Pause")
            click("Review")
            expect(p.get_by_text("Remotive · Open original")).to_be_visible()
            print("Passed", p.viewport_size)
            p.close()
