# Standalone pilot protocol

Recruit ten active seekers, five per profession, including one outside IT. Include phone and desktop users. Before timing, explain local storage and deletion. Ask permission to observe and tally anonymous outcomes. Participants can stop at any time. Avoid recordings, names, posting text, employer names and URLs. Keep paired measurements with participants and collect aggregate counts and percentage changes only.

## First use (#30)

Ask each person to bring a real, unfamiliar vacancy. Start from a clean browser with the post ready to paste. Read the following prompt once.

> Set up your search, add your vacancy, review the recommendation and record whether you want to pursue it.

Start when the landing page appears. Stop when a save, dismissal or application persists. At five minutes stop scoring and offer help. Count assistance, demo use, timeout or missing profile as unsuccessful. Record the step where progress stopped. Require eight unaided successes out of ten. Ask which sources supplied vacancies last week and tally distinct users per source to inform #31.

## Repeat use (#33)

Prepare two comparable sets of 20 unseen posts per person matched by role, source and seniority. Alternate which set is manual and which method runs first. Time from opening each list through recording all 20 decisions, including import and corrections. Calculate each person's percentage saving as 100 × (manual seconds − assisted seconds) / manual seconds. Report median and complete pair count. Target at least 30%.

At the start of each week ask who is still seeking. Count everyone answering yes in that week's denominator even if they never return. Track withdrawals, unknowns and hires separately. Each participant keeps this diary for both weeks.

| Week | Active at start | Sourced jobs reviewed | Decisions on sourced jobs | Due contacts completed | Repeats / seen | Missed / excluded checked |
| ---- | --------------- | --------------------- | ------------------------- | ---------------------- | -------------- | ------------------------- |
| 1    |                 |                       |                           |                        |                |                           |
| 2    |                 |                       |                           |                        |                |                           |

Each week randomly review up to five excluded jobs per person together. Count jobs they would have pursued and classify the failed rule. Investigate misses before adding feeds. Ask participants active both weeks whether they decided on a sourced job each week. Target six of ten continuing seekers. Report reduced samples explicitly and leave the gate pending if insufficient.

## Aggregate report

| Measure                                  | Result | Denominator or context |
| ---------------------------------------- | ------ | ---------------------- |
| Unaided successes and failure steps      |        |                        |
| Source demand                            |        |                        |
| Weekly active and weekly decision counts |        |                        |
| Both-week decisions                      |        |                        |
| Hires, withdrawals and unknowns          |        |                        |
| Median time saved                        |        |                        |
| Repeats and missed opportunities         |        |                        |
| Release decision and next fix            |        |                        |

## First-use kit

Invitation draft for volunteers

> Are you currently looking for work? We’re testing a job-search tool in a short session. Bring one unfamiliar public posting. You’ll use your own device, and we’ll ask which job sites you use. Participation is voluntary. We record anonymous counts and timing only. You can stop at any point.

Open [the scorecard](pilot-scorecard.html) locally in a separate window. Read the prompt above after consent. Enter whole elapsed seconds rounded up. Mark assistance or failure even if the participant eventually finishes. Count each source once per seeker, including sources outside the shortlist. Copy only aggregate results into the report before closing. The scorecard retains nothing after reload.

## Two-week analysis

Copy [the blank header](pilot-template.csv) to a private CSV outside the repository. Enter one anonymous row per participant, combining both weeks. Use active, hired, withdrew or unknown for weekly status at the start of each week. Enter weekly sourced decisions, total posts seen, repeats, excluded postings checked and missed opportunities as counts. Use zero counts for inactive rows. Enter paired seconds for comparable 20-post sets or leave both times empty.

Run `python scripts/pilot-report.py < private.csv` from the repository root. Share only aggregate output. Check pair count and attrition before interpreting the median. Numeric targets alone cannot authorize expansion. Review each missed opportunity and record which follow-up features participants requested. See the [scheduled collection decision](SCHEDULED_COLLECTION.md).

## Evidence handoff

For #30 and #31, use **Download aggregate report** after entering ten outcomes and all source counts in the scorecard. The browser file contains totals only. Record zero for a source only when nobody named it. Add common failure steps, the two broad professions and any missing sources separately. Keep the two cohorts anonymous.

For #33 and #37, count decisions on distinct postings. Include all reviewed postings in the weekly posts total, even repeats and excluded samples. A zero denominator yields a null rate. The report now leaves the numeric result pending if fewer than ten participants continued or any continuing participant lacks paired times. This conservative reporting rule avoids a success judgment from one timing pair. The available median is still shown. Inspect missed matches and the sources people actually used before drawing conclusions.

Share only the two aggregate reports and anonymized observations. Keep the working CSV outside Git. Run `python scripts/test_pilot_report.py` and `python scripts/check-scorecard.py` to validate the calculators with synthetic cases.
