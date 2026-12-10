# 2026-W50 blog run — published by hand on 2026-12-10

Post: `is-iso-9001-worth-it-small-business`, published 2026-12-10, status `published`.

Written in an interactive session at the owner's request ("get one done and live"),
so it skipped the email review loop. The owner's request is the approval.

## Topic evidence (search-console-2026-11-12.csv, freshness: stale, 28 days)

- `is iso 9001 worth it`: 1 impression, 0 clicks, position 3.0
- `for a small business owner`: 1 impression, 0 clicks, position 4.0
- The ISO 9001 cost cluster (about 21 phrasings, 168 impressions, 0 clicks) is the hub
  this post feeds. The cost guide answers "worth it" in one paragraph only, so this
  is a sub-question, not cannibalisation.

## Source gate

`node scripts/blog-verify-sources.mjs` exit 0. OK 12, MISSING 0, UNVERIFIED 5 of 17.
UNVERIFIED hosts: iso.org (3, refuses scripted fetches as always),
guyanachronicle.com (1), dpi.gov.gy (1). Both quotes were read on the page by hand on
2026-12-10. No page carries more than three claims.

## AI detection

AI-DETECTION: UNVERIFIED. ZeroGPT read the human control at 100% and the machine
control at 100%, and the post body at 100%. The instrument is not discriminating, so
per `humanize-gate.json` `onControlFailure: report-and-proceed` the post went ahead.

## Gates

check:vocab clean · lint clean · tsc clean · test:unit 208/208 · build exit 0.
Rendered locally at 375px and 1280px: no horizontal overflow, 6 ld+json blocks.

## Photos

Three Unsplash photos, all looked at on a contact sheet first. One candidate was
dropped for a white subject and one 1974 archive photo was dropped as dated.

## Housekeeping

Removed `content/blog/runs/PENDING-REVIEW.md`. It still listed
`what-an-iso-9001-auditor-opens-first` as awaiting review, but that post went live on
2026-11-02, and the review queue file it described does not exist.
