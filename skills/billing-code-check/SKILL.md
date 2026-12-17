---
name: billing-code-check
description: Check a de-identified encounter's billing codes for common mismatches before claim submission. Use when revenue-cycle staff ask to check codes, review a claim, or validate CPT/ICD-10 pairing.
---

# Billing code check

Review CPT and ICD-10 codes on a de-identified encounter and flag likely problems.

## Checks
1. Every CPT code has at least one supporting ICD-10 code listed for it.
2. E/M level (99202-99215) is consistent with the documented visit time or complexity.
3. Modifier 25 is present when a significant, separately identifiable E/M is billed on the
   same day as a procedure.
4. No unspecified ICD-10 code (ending in .9) when the note documents laterality or a more
   specific diagnosis.

## Output
Start with `Verdict: READY` or `Verdict: REVIEW`. Then one line per finding:
`- [check number] <finding> -> <suggested fix>`. If there are no findings, write `- none`.
Never state that a claim is guaranteed to be paid.
