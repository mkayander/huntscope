# Standalone search

Choose **Start or resume search**. Your data lives in this browser on this site. Export a private JSON backup before clearing site data or switching browsers. **Try demo** opens a disposable workspace.

1. Enter role aliases separated by commas. Leave optional filters blank when unsure. Save the profile.
2. Use **Add vacancy** for one post or **CSV import** for a UTF-8 comma-separated file. A link alone can be completed later using **Edit details**. Paste the description to check keywords.
3. Preview rows and confirm the import. Exact repeats are skipped. Select **Keep separately** for distinct jobs flagged as similar.
4. In **Review**, check the evidence. Save or dismiss the job. After applying separately, choose **Mark applied**. Schedule a follow-up.
5. **Today** shows due contacts first, then matches without decisions or applications. Complete or reschedule a contact there.

## Release checks for #30

Use synthetic data and a fresh browser profile. Repeat on a phone and desktop, including a browser without folder access. Record browser version and pass or fail for each step.

- Navigate by keyboard at a narrow width. Confirm focus stays visible and all controls fit. Create an Accountant profile requiring Excel.
- Import the following fixture. Expect one selected, one duplicate and one invalid. Cancel once, verify nothing was written, then confirm.

```csv
title,company,description,url
Accountant,"Example, Inc.",Excel,https://example.org/jobs/1
Accountant,Example,Excel,https://example.org/jobs/1?utm_source=test
Assistant,Example,Payroll,invalid
```

- Verify Today shows the match. Save the job, then attempt to mark applied twice and confirm one application in the export. Schedule for today, reload, reschedule to yesterday, complete and verify removal.
- Export, reset and restore. Verify the decision, history and dates. Reject a future version without changing the saved search.
- Edit the demo and exit. Confirm local data is unchanged. Check folder and GitHub entry points still work with test sources.
- Inspect network requests while using local features. Verify no job text, links or profile values leave the browser. Do not follow external job links during this check.
- Run the [pilot protocol](pilot.md) and record actual aggregate outcomes before closing #30.

## Repeatable browser checks

With Python Playwright and its Chromium browser installed, start Huntscope at localhost port 3000 and run the following commands. Set `SITE` to test a deployment and optionally set `CHROMIUM` to a system browser executable.

```sh
python scripts/check-standalone.py
python scripts/check-vacancy-preview.py
```

The first script uses disposable desktop and Pixel 5 browser contexts and synthetic data. It checks the main workflow and looks for a test marker in request URLs and bodies. The second reproduces the edit-to-add transition at desktop and narrow widths. Physical devices, signed-in GitHub access and the participant pilot require separate checks.

## Discover European vacancies

Save your profile, open **Discover**, and choose **Enable Arbeitnow** for personal non-commercial use. Review the [source conditions](SOURCES.md). Each new workspace visit checks the latest page subject to cooldown. Use **Refresh now** to check manually. **Pause** stops collection and clears the displayed feed. A paused source stays paused across reloads.

Filter the ranked results and expand **Why this result?** to see matching evidence. **Save link to Review** keeps a bookmark. Add details manually in Review for persistent matching. Results and refresh preferences are outside the JSON backup. A reload during cooldown can leave results empty until the next eligible refresh.

Run `python scripts/check-discovery.py` with the browser setup above for controlled responses. Set `LIVE=1` for one public feed request per browser context.
