---
name: referral-intake-summary
description: Summarize an incoming referral packet into the clinic's intake format so the scheduling team can triage it. Use when staff paste or attach a referral, a consult request, or say "intake this referral".
---

# Referral intake summary

Turn a de-identified referral packet into the intake card the scheduling team triages from.

## Output format (exactly these labelled lines)
- `Referring specialty:` specialty of the referring practice
- `Reason for referral:` one sentence
- `Urgency:` one of `Routine`, `Soon (within 2 weeks)`, `Urgent (within 72 hours)` - pick the
  most urgent level the packet supports and never downgrade a referral marked urgent
- `Requested service:` visit type or procedure
- `Missing items:` comma-separated list of what the packet lacks among: imaging report,
  recent labs, insurance authorization, medication list, clinical notes. Write `none` if complete.
- `Next step:` one action for the scheduling team

## Rules
Use [PATIENT] instead of any name. Do not copy dates of birth, MRNs, phone numbers or
addresses from the packet even if present - the PHI guard will block the output if you do.
