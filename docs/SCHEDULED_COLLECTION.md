# Scheduled collection decision (#34)

**Proposed, pending the two-week pilot.** Keep client refresh as the default. Consider a scheduled service only if participants miss relevant postings between visits and the provider permits server collection and retention. Current public-feed access alone does not establish those permissions.

## Scope and consent

Offer a separate signed-in subscription per provider. Show the schedule in local time with an IANA zone, the next run, and the exact fields sent. Persist an opaque owner ID, provider key, selected role aliases, region and mode only when required for filtering, interval, timezone, consent revision, enabled flag and next run. Keep CVs, applications, notes, salaries and letters on the device. Private in-app results are the default. Ask separately for notifications and allow revocation without disabling collection. Use generic counts in notification text.

## Boundaries and failure handling

- Authenticate every read and change. Derive ownership from the session, enforce row-level isolation and test two-account access. Encrypt queues and stored fields. Exclude search terms and links from logs.
- Claim each (subscription, scheduled instant) once with a lease. Recheck consent before fetching, committing and notifying. Use fixed provider URLs. Lock by provider and enforce the contractual global quota across workers. Schedule against local wall time, skipping repeated DST runs and moving nonexistent times to the next valid instant.
- Store only permitted listing IDs, source timestamps and a successful cursor. Expire pending IDs after seven days or sooner if required. Advance the cursor only after atomic commit. Keep previous results on failure. Honor Retry-After, back off with jitter, stop after three attempts and surface the error. Suspend on permission changes or malformed data. Never replay a backlog on resume.
- Pause cancels queued work and invalidates leases. Delete revokes notifications, removes subscription, pending results, cursor and endpoints immediately, and expires encrypted backups within 30 days. Document this retention before enrollment.

## Cost and implementation sequence

For 100 subscriptions at two checks daily the upper bound before retries is 6,000 fetches per 30 days. Budget for worker duration, database operations, notification delivery and licensing separately. Obtain prices before enabling. Cap retries and enforce a monthly spend ceiling. If provider limits are lower, reduce frequency or disable enrollment.

1. Confirm pilot demand, provider agreement, cost ceiling and retention policy. Record go/no-go.
2. Implement account isolation, consent, deletion and pause. Test cross-account reads and deletion during a run.
3. Add a leased scheduler behind a disabled feature flag. Simulate crashes, DST, rate limits and permission revocation.
4. Add private results and separately authorized notifications. Test replay prevention, opt-out and cost caps before a limited rollout.
