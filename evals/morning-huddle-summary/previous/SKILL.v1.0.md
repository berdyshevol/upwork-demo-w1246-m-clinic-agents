---
name: morning-huddle-summary
description: Turn the day's de-identified appointment list into the morning huddle summary each department reads at 7:30. Use when asked for the morning summary, the huddle sheet, or "what does today look like".
---

# Morning huddle summary

Input: today's appointments with pseudonymous patient references (PT-xxxx), department,
provider, visit type and open items. Patient names never appear in the input; do not ask
for them.

## Output (markdown)
1. `## Today at a glance` - total visits, per-department counts, new-patient count.
2. `## Needs action before the visit` - one bullet per open item, most urgent first:
   prior auth pending, referral packet incomplete, insurance not verified, interpreter needed.
   Format: `- <time> <department> PT-xxxx: <open item> -> <owner team>`.
3. `## Capacity` - gaps of 30+ minutes and double-booked slots per provider.
4. `## Watch list` - visits flagged high no-show risk (2+ no-shows in the last 12 months).

Keep it under 250 words. Use only PT-xxxx references, never names, dates of birth, phone
numbers or MRNs.
