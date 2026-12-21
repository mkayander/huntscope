"""Desktop and mobile daily workflow. All provider responses are synthetic."""
import json
import os
from playwright.sync_api import sync_playwright, expect

site = os.getenv("SITE", "http://localhost:3000").rstrip("/")
source = {"title": "Designer", "company_name": "Studio", "description": "Figma",
          "location": "Berlin", "created_at": 1704067200, "slug": "one",
          "url": "https://www.arbeitnow.com/jobs/one"}
remote = dict(source, id=1, candidate_required_location="Worldwide",
              publication_date="2026-03-12T10:00:00", description="Figma Sketch",
              url="https://remotive.com/remote-jobs/one")
legacy = dict(version=1, revision=2, id="older", vacancies=[], decisions=[],
              applications=[], followUps=[], profiles=[dict(id="p", roles=["Designer"],
              modes=[], required=["Figma"], preferred=["Sketch"])])


def run(browser, options):
    ctx = browser.new_context(**options, service_workers="block")
    p = ctx.new_page()
    p.set_default_timeout(12000)
    errors = []
    p.on("pageerror", lambda error: errors.append(str(error)))
    p.on("dialog", lambda d: d.accept("hours") if d.type == "prompt" else d.accept())
    p.on("request", lambda r: errors.append("private marker in request")
         if "PrivateCanary" in r.url + (r.post_data or "") else None)

    def simulate(url, payload):
        p.route(url, lambda route: route.fulfill(json=payload, headers={"access-control-allow-origin": "*"}))

    simulate("https://www.arbeitnow.com/api/**", {"data": [source, source], "links": {"next": None}})
    simulate("https://remotive.com/api/**", {"jobs": [remote]})

    def click(text):
        p.get_by_text(text, exact=True).filter(visible=True).first.click()

    def nav(text):
        p.locator("nav").get_by_text(text, exact=True).click()
        expect(p.locator("h1")).to_have_text(text)

    def see(text):
        expect(p.get_by_text(text).filter(visible=True).first).to_be_visible(timeout=12000)
        assert not p.evaluate("document.documentElement.scrollWidth > innerWidth"), p.url

    def restore(data):
        p.locator("input[type=file]").set_input_files(
            {"name": "backup.json", "mimeType": "application/json", "buffer": data})
        click("Replace workspace")
        see("Restored")

    p.goto(site + "/search/local/settings", timeout=60000)
    restore(json.dumps(legacy).encode())
    nav("Discover")
    click("Enable Arbeitnow")
    see("67% fit")
    p.get_by_label("Job source").select_option("Remotive")
    click("Enable Remotive")
    see("2 of 2 available jobs")
    see("Possible duplicate")
    see("Posted")
    see("Refresh in")
    see("100% fit")
    p.get_by_label("Remote only").check()
    see("1 of 2 available jobs")
    p.get_by_label("Search jobs").fill("Studio sketch")
    p.get_by_label("Filter by source").select_option("Arbeitnow")
    see("0 of 2 available jobs")
    click("Clear filters")
    p.get_by_label("Location", exact=True).fill("Berlin")
    nav("Today")
    nav("Discover")
    expect(p.get_by_label("Location", exact=True)).to_have_value("Berlin")
    click("Dismiss")
    see("Dismissed.")
    click("Undo last change")
    see("1 of 2 available jobs")
    click("Clear filters")
    click("Save link to Review")
    see("1 of 1 available jobs")
    click("Save link to Review")
    see("0 of 0 available jobs")
    nav("Board")
    expect(p.locator(".board article")).to_have_count(2)
    click("Personal notes")
    p.locator("textarea[name=notes]:visible").fill("PrivateCanary")
    click("Save notes")
    see("Personal notes · added")
    click("Select all")
    click("Move 2 jobs")
    see("Timeline · 1")
    click("Undo last change")
    expect(p.locator(".lane").first.locator("article")).to_have_count(2)
    click("Select all")
    p.get_by_label("Move selected to").select_option("Screening")
    click("Move 2 jobs")
    see("Timeline · 1")
    p.locator(".board select").first.select_option("Interview")
    see("Timeline · 2")
    p.get_by_label("Jump to column").select_option(label="Interview (1)")
    expect(p.locator(".lane:focus")).to_have_attribute("aria-label", "Interview")
    click("Timeline · 2")
    see("Screening ·")
    p.reload()
    see("Personal notes · added")
    see("Timeline · 2")
    nav("Profile")
    click("New profile")
    p.locator("input[name=roles]").fill("Engineer")
    p.locator("input[name=name]").fill("Engineering")
    p.locator("input[name=blocked]").fill("Studio")
    p.locator("input[name=excluded]").fill("contract")
    p.get_by_text("Save and review").click()
    see("Active profile")
    expect(p.locator("h1")).to_have_text("Review")
    p.get_by_label("Active profile").select_option("p")
    see("Saved")
    nav("Backup")
    with p.expect_download() as file:
        click("Download JSON")
    data = file.value.path().read_bytes()
    result = json.loads(data)
    assert len(result["profiles"]) == 2 and result["profiles"][1]["blocked"] == ["Studio"]
    assert sum(len(a["history"]) for a in result["applications"]) == 3
    assert result["vacancies"][0]["notes"] == "PrivateCanary"
    click("Reset search")
    see("Search reset")
    restore(data)
    nav("Board")
    see("Timeline · 2")
    see("Personal notes · added")
    assert not errors, errors
    print("PASS daily", p.viewport_size)
    ctx.close()


with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for device in ({"viewport": {"width": 1440, "height": 900}}, pw.devices["Pixel 5"]):
            run(browser, device)
