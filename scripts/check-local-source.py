"""Use an isolated Chromium filesystem to exercise the existing career-ops route."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

fixture = Path(__file__).resolve().parents[1] / "fixtures/career-ops-repo/data"
with sync_playwright() as pw:
    with pw.chromium.launch(executable_path=os.getenv("CHROMIUM")) as browser:
        p = browser.new_page()
        p.set_default_timeout(30000)
        p.goto(os.getenv("SITE", "http://localhost:3000"), timeout=90000)
        p.evaluate("""async files => {
          const root = await navigator.storage.getDirectory();
          const project = await root.getDirectoryHandle('pilot-test', {create:true});
          const data = await project.getDirectoryHandle('data', {create:true});
          for (const [name,text] of Object.entries(files)) {
            const file = await data.getFileHandle(name,{create:true});
            const writer = await file.createWritable();
            await writer.write(text);
            await writer.close();
          }
          window.showDirectoryPicker = async () => project;
        }""", {f.name: f.read_text() for f in fixture.glob("*.md")})
        p.get_by_text("Open local folder", exact=True).first.click()
        p.wait_for_url("**/dashboard**")
        expect(p.get_by_text("Acme", exact=True).first).to_be_visible(timeout=30000)
        print("PASS local career-ops fixture")
