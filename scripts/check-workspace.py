"""Use synthetic fixtures only. No account or real folder access required."""
import os
import time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

site = os.getenv("SITE", "http://localhost:3000")
files = os.getenv("SYNTHETIC_DATA")
company = os.getenv("SYNTHETIC_COMPANY", "Example1")
header = """# Applications

| # | Date | Company | Via | Role | Location | Score | Status | PDF | Report | Notes | URL |
|---|------|---------|-----|------|----------|-------|--------|-----|--------|-------|-----|
"""
blank = {"applications.md": header, "pipeline.md": "# Pipeline\n\n## Pending\n\n## Processed\n"}
sample = dict(blank)
sample["applications.md"] += "| 1 | 2026-03-01 | Example1 | — | Designer | — | N/A | Applied | ❌ | — | imported | https://example.org/1 |\n"
if files:
    sample = {name: (Path(files) / name).read_text(encoding="utf-8") for name in blank}

def run(browser, options, case):
    ctx = browser.new_context(**options, service_workers="block")
    page = ctx.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: errors.append("private marker in request")
            if company in r.url + (r.post_data or "") else None)
    if case == "mobile":
        page.add_init_script("delete window.showDirectoryPicker; Object.defineProperty(navigator,'clipboard',{value:undefined})")
    else:
        page.add_init_script("window.showDirectoryPicker=async()=>{throw new DOMException('Canceled','AbortError')}")
        ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    start = time.monotonic()
    page.goto(site, timeout=60000)
    expect(page.get_by_role("heading", name="Your Career Ops dashboard")).to_be_visible()
    button = page.get_by_text("Open local folder", exact=True).first
    if case=="mobile":
        expect(page.get_by_text("Folder picking is not supported", exact=False)).to_be_visible()
    else:
        button.press("Enter")
        expect(button).to_be_visible()
    if case in ["sample","empty"]:
        page.evaluate("""async files=>{
          const project=await navigator.storage.getDirectory();
          const data=await project.getDirectoryHandle('data',{create:true});
          for(const [name,text] of Object.entries(files)){
            const file=await data.getFileHandle(name,{create:true});
            const writer=await file.createWritable();
            await writer.write(text);
            await writer.close();
          }
          window.showDirectoryPicker=async()=>project;
        }""", sample if case=="sample" else blank)
        button.click()
        page.wait_for_url("**/dashboard**")
        if case=="sample":
            row = page.locator("#dashboard-tracker").get_by_text(company, exact=True)
            expect(row).to_have_count(1)
            expect(row).to_be_visible()
            if "Example2" in sample["applications.md"]:
                expect(page.get_by_text("Example2", exact=True).first).to_be_visible()
        else:
            expect(page.get_by_text("No applications in this repository yet.")).to_be_visible()
    else:
        if case=="desktop":
            page.evaluate("window.showDirectoryPicker=()=>navigator.storage.getDirectory()")
            button.click()
            expect(page.get_by_text("Choose the data folder",exact=False)).to_be_visible()
        copy=page.get_by_role("button", name="Copy setup prompt")
        if case=="desktop":
            copy.press("Enter")
            expect(page.get_by_text("Prompt copied",exact=True)).to_be_visible()
            page.get_by_text("Review prompt and cloud setup").click()
        else:
            copy.click()
            expect(page.get_by_text("Select and copy the prompt below.")).to_be_visible()
        field=page.get_by_label("Setup prompt",exact=True)
        expect(field).to_be_visible()
        link=page.get_by_text("Inspect the pinned setup guide",exact=False).get_attribute("href")
        template="mkayander/career-ops-data-template"
        create=page.get_by_role("link", name="Create private workspace")
        expect(create).to_be_visible()
        expect(create).to_have_attribute("href",f"https://github.com/{template}/generate")
        expect(page.get_by_text("Private", exact=True).first).to_be_visible()
        assert link.startswith(f"https://raw.githubusercontent.com/{template}/")
        assert f"https://github.com/{template}.git" in field.input_value()
        assert link in field.input_value() and "/main/" not in link
        if case=="desktop":
            # Windows exposes CRLF even when the textarea uses LF.
            assert page.evaluate("navigator.clipboard.readText()").replace("\r\n", "\n") == field.input_value()
        assert page.locator("a[href^='codex:'],a[href*='cursor.com']").count()==0
        assert not page.evaluate("document.documentElement.scrollWidth > innerWidth")
    assert not errors,errors
    print("PASS",case,page.viewport_size,round(time.monotonic()-start,2),"seconds")
    ctx.close()

with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        for case in ["sample","empty","desktop","mobile"]:
            run(browser,{"viewport":{"width":320 if case=="mobile" else 1440,"height":900}},case)
