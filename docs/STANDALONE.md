# Standalone search

Choose **Start or resume search**. A new search opens Profile. With an existing profile you return to Today. You can always edit your search from Profile. Your data lives in this browser on this site. Export a private JSON backup before clearing site data or switching browsers. **Try demo** opens a disposable workspace.

1. Enter role aliases separated by commas. Leave optional filters blank when unsure. Save the profile.
2. Use **Add vacancy** for one post or **CSV import** for a UTF-8 comma-separated file. A link alone can be completed later using **Edit details**. Paste the description to check keywords.
3. Preview rows and confirm the import. Exact repeats are skipped. Select **Keep separately** for distinct jobs flagged as similar.
4. In **Review**, check the evidence. Save or dismiss the job. After applying separately, choose **Mark applied**. Schedule a follow-up.
5. **Today** shows due contacts first, then saved vacancies awaiting applications and undecided matches. Complete or reschedule a contact there. The Discovery count covers loaded feeds before filters. An unavailable feed may be waiting for its refresh time.

## Daily workflow

- Use **New profile** for another search. Switching **Active profile** changes scoring and save or dismiss decisions. Applications, personal notes and follow-ups are shared across profiles.
- **Discover** combines enabled feeds. Search for several words together, narrow by location, remote status, source or match, and use **Clear filters** to start over. Filters stay in this browser per profile outside the backup. Existing filters move to the active profile on upgrade. Provider cooldowns are shared. Check the posting date and source cooldown before refreshing.
- Fit shows the percentage of positive criteria met, including preferences. A hard exclusion gives zero. Use excluded terms or exact company names in Profile. Check the evidence before applying.
- Exact repeats collapse and similar postings are flagged for comparison. Saving or dismissing a result keeps a reference in Review, so the link leaves Discover for the active profile. It can still appear in another profile until you record an application. Open Review to change the decision or add details. Provider descriptions stay out of the backup.
- Use **Start focused review** in Discover for one job at a time. Focus the review queue and use J for next, K for previous, S to save or D to dismiss. Shortcuts pause when typing or focusing controls. On touch screens use Previous, Next, Save or Dismiss. Open **Dismiss with a reason** to record a reason in the same step. Undo restores the card.
- For a link without a title, open **Add personal label** in Review. Your label appears in Today, Review and Board across profiles. It never affects scoring. Clear the label and save to remove it.
- After recording an application, open **Add follow-up**. The suggested date is seven local calendar days after the initial application. Choose it or enter another date and press **Schedule** to confirm. Past suggestions, closed applications and jobs with previous reminders are skipped. You can still schedule manually.
- In **Board**, use **Jump to column** or scroll sideways. Change **Stage** on a card or select several jobs and move them together. Moving a saved job to any application stage records an application locally. Apply on the employer site yourself. Expand the timeline to see changes.
- **Undo last change** reverses one workspace edit during the current session, including a bulk move. Export before reset or restore. Neither operation can be undone.
- Today and Board count the first recorded application stage, first Interview and first Offer per vacancy, plus completed follow-ups. The seven-day window includes today and six previous local calendar days.

Run `python scripts/check-daily.py` against a running build with Playwright and Chromium. It uses synthetic feeds and isolated desktop and mobile contexts, including a restore from a version 1 backup.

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

## Optional tools

In Discover, select Remotive for remote work. Enable and pause each provider independently. Remotive has a 24-hour publication delay and a six-hour request cooldown. Follow the source link to check work eligibility.

In Review, open **Draft a cover letter**. Enter the role, motivation and a real example. Confirm the facts, generate an editable local template and download your text. No external model, fee or submission is involved. Leaving the page discards the draft.

After saving a follow-up date, use **Export saved date (.ics)** in Review or Today. The all-day event has a generic title and contains no vacancy URL, notes or employer details. Import it in your calendar. After rescheduling, download again and check for duplicate events since clients differ in how they handle repeat imports. Completing a reminder in Huntscope leaves calendar copies untouched.

For calendar client verification, import the same synthetic reminder in two separate calendar clients. Check the all-day date across a DST boundary. Reschedule, reimport and record each client's update or duplicate behavior. Remove the test events afterward.

### Additional release checks

- Run `python scripts/check-local-source.py` to exercise the dashboard with a temporary Chromium filesystem and synthetic tracker. The test substitutes only the folder picker and discards the browser context on exit.
- Run `python scripts/check-discovery.py` without LIVE to verify that discovery and editing work with folder APIs disabled. The fixture checks request URLs, headers and bodies for marker values. Edit links are scoped to one workspace revision. Return to Review to reopen an expired link.
- For authenticated GitHub coverage, use a test account and a private copy of `fixtures/career-ops-repo`. Install the GitHub App on that repository alone. Sign in, select the repository, open the dashboard and verify the Acme row. Check that the source is read-only, sign out, reload and verify that the private tracker is no longer visible. Record browser and outcome without account details.
