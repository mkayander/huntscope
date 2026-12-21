# First job feed decision (#31)

The user authorized Arbeitnow for an opt-in European rollout before the #30 pilot. Participant demand is still unverified. Technical observations below come from one public GET per provider with the Huntscope production Origin header. CORS headers indicate browser compatibility only. They grant no redistribution rights.

| Provider                                                      | Reach and access                           | Observed response and constraints                                                                                                                                      |
| ------------------------------------------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Arbeitnow](https://www.arbeitnow.com/blog/job-board-api)     | European boards, free without a key        | HTTP 200, wildcard CORS. Sample contained 300 listings across five domains, 12 marked remote and 291 with a location. Limit header 50, window unconfirmed.             |
| [Remotive](https://remotive.com/remote-jobs/api)              | Remote, public feed, paid private option   | HTTP 200, wildcard CORS. 24-hour delay, attribution and original link required. Restrictions on redistribution and signup walls. Reconsider for a remote-first cohort. |
| [Greenhouse](https://developers.greenhouse.io/job-board.html) | One employer board per token, public reads | Stripe board returned 200 with wildcard CORS. Requests may be limited. Useful if seekers track specific employers.                                                     |
| [Lever](https://github.com/lever/postings-api)                | One employer per site, public listings     | Sample returned 200 with wildcard CORS. Published support for cross-origin requests is limited to company domains. Avoid relying on broader access.                    |
| [Adzuna](https://developer.adzuna.com/overview)               | Country searches, app ID and key required  | Unauthenticated GB query returned 400. Requires credential management and confirmation of plan costs and quotas.                                                       |

## Integration boundaries

The [site terms](https://www.arbeitnow.com/terms) grant temporary personal viewing under §2. Section 11 requires a link to Arbeitnow.com and permits revocation. The [live feed](https://www.arbeitnow.com/api/job-board-api) describes a free public API, hourly updates, asks for responsible use and asks commercial users to contact the provider and propose a monthly fee in euros. This release targets personal non-commercial use. Obtain separate terms before any commercial rollout.

Discover links to Arbeitnow and original postings. It requests the latest page directly without credentials, profile data or referrers. Full listings stay in memory. Users explicitly bookmark individual URLs. Browser preferences include refresh metadata and up to 3,000 recent identifiers for repeat detection. Resetting the search clears these preferences. No server mirrors or background jobs.

The [API documentation](https://documenter.getpostman.com/view/18545278/UVJbJdKh) does not establish a guaranteed quota window. Huntscope serializes requests across tabs with Web Locks and spaces them by at least one minute. After HTTP 429 it waits at least one hour, respecting longer Retry-After values when exposed to the browser. Refresh failures keep existing in-session results and saved links.

The [pilot](pilot.md) will measure actual demand and coverage before further providers are selected.

## Remote market trial

The alternative source is [Remotive](https://remotive.com/remote-jobs/api). The first Arbeitnow sample included 12 remote listings out of 300, which motivates a technical coverage trial. Participant demand is still unknown.

[Public API rules](https://github.com/remotive-com/remote-jobs-api) require naming Remotive and linking to each original vacancy. Do not redistribute to other boards or require signup or email to access listings. The public feed is delayed 24 hours. The adapter fetches up to 100 listings, sends no profile fields and enforces a six-hour interval per browser across tabs, including failed attempts. A fresh browser or clearing storage resets that local limit. Reopening before the interval expires may show no in-memory results. Pause each provider individually.

Worldwide jobs accept a regional profile. Other remote region labels that differ from the profile need human review. Job text stays in the source language. Pay text is unstructured and is left unscored. Different pay periods and currencies require review. Interface translation, regional aliases, localized draft wording and structured pay extraction remain gaps. Calendar follow-ups are all-day dates independent of UTC offsets.

Run `python scripts/check-search-tools.py` with the [browser setup](STANDALONE.md). Set LIVE=1 to request Remotive once on desktop. Mobile uses a fixture. The remaining incident and cost decisions for server-side work are in [scheduled collection](SCHEDULED_COLLECTION.md).
