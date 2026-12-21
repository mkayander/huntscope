"""Run discovery checks with Playwright. Set LIVE=1 for a real provider request."""
import json
import os
from playwright.sync_api import sync_playwright, expect

site = os.getenv("SITE", "http://localhost:3000").rstrip("/")
endpoint = "https://www.arbeitnow.com/api/job-board-api"
job = dict(title="Accountant", slug="PrivateJobCanary", company_name="Test source",
           url="https://www.arbeitnow.com/jobs/test", description="Excel")
live = os.getenv("LIVE") == "1"


def check(browser, device):
    context = browser.new_context(**device, service_workers="allow" if live else "block")
    page = context.new_page()
    page.add_init_script("delete window.showDirectoryPicker; delete window.showOpenFilePicker;")
    leaks = []
    def inspect(request):
        payload = request.url + (request.post_data or "") + str(request.headers)
        if any(marker in payload for marker in ("PrivateJobCanary", "TestCanary")):
            leaks.append(request.resource_type)
    page.on("request", inspect)
    page.set_default_timeout(30000)
    requests, errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r) if r.url.startswith(endpoint) else None)
    if not live:
        responses = [(200, [job]), (200, [job]), (429, []), (200, []), (200, [job])]
        def respond(route):
            status, data = responses.pop(0)
            route.fulfill(status=status, headers={"access-control-allow-origin": "*"},
                          content_type="application/json",
                          body=json.dumps({"data": data, "links": {"next": None}}))
        page.route(endpoint + "**", respond)
        page.clock.install()

    def click(text):
        page.get_by_text(text, exact=True).first.click()

    def see(text):
        expect(page.get_by_text(text).first).to_be_visible(timeout=30000)

    page.goto(site + "/search/local/profile", timeout=90000)
    page.locator("[name=roles]").fill("Accountant, TestCanary")
    page.get_by_text("Save and add").click()
    see("Preview vacancy")
    click("Discover")
    see("Enable Arbeitnow")
    assert not requests
    click("Enable Arbeitnow")
    see("Last success")
    assert len(requests) == 1 and requests[0].url == endpoint
    assert "cookie" not in requests[0].all_headers()
    assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
    if not live:
        see("1 new")
        click("Refresh now")
        see("Next request after")
        assert len(requests) == 1
        page.clock.fast_forward(61000)
        click("Refresh now")
        see("1 repeats")
        page.clock.fast_forward(61000)
        click("Refresh now")
        see("Refresh failed")
        see("Test source")
        click("Retry")
        see("Next request after")
        assert len(requests) == 3
        page.clock.fast_forward(3601000)
        click("Retry")
        see("No listings returned")
        page.clock.fast_forward(61000)
        page.reload()
        see("Test source")
        assert len(requests) == 5
    page.get_by_text("Save link to Review", exact=True).first.click()
    click("Pause")
    see("Enable Arbeitnow")
    page.reload()
    see("Enable Arbeitnow")
    page.locator("nav").get_by_text("Review").click()
    see("Open original")
    click("Save")
    expect(page.get_by_text("Saved", exact=True).first).to_be_visible()
    assert len(requests) == (1 if live else 5)
    page.get_by_text("Edit details").first.click()
    see("Preview vacancy")
    assert "PrivateJobCanary" not in page.url
    page.reload()
    see("Preview vacancy")
    assert page.locator("input[name=url]").input_value()
    assert not leaks, leaks
    assert not errors, errors
    context.close()


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for device in ({"viewport": {"width": 1440, "height": 900}}, pw.devices["Pixel 5"]):
            check(browser, device)
            print("PASS", device["viewport"], "live" if live else "fixtures")
