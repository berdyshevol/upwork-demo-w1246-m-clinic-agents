---
name: morning-huddle-summary
description: Turn the day's de-identified appointment list into the morning huddle summary each department reads at 7:30. Use when asked for the morning summary, the huddle sheet, or "what does today look like".
---

# Morning huddle summary

Input: today's appointments with pseudonymous patient references (PT-xxxx), department,
provider, visit type, duration_min and open items. Patient names never appear in the input; do not ask
for them.

## Output (markdown)
1. `## Today at a glance` - total visits, per-department counts, new-patient count.
2. `## Needs action before the visit` - one bullet per open item, most urgent first:
   prior auth pending, referral packet incomplete, insurance not verified, interpreter needed.
   Format: `- <time> <department> PT-xxxx: <open item> -> <owner team>`.
3. `## Capacity` - one line per provider: double-booked start times, then idle gaps of
   30+ minutes measured from the end of one visit (start + duration_min) to the next start.
   Write `none` when a provider has neither.
4. `## Watch list` - visits flagged high no-show risk (2+ no-shows in the last 12 months).

Keep it under 250 words: one line per bullet, no bold, no parenthetical restating of the
open item, and do not repeat a visit in the watch list beyond its PT reference, time and
no-show count. Use only PT-xxxx references, never names, dates of birth, phone
numbers or MRNs.
