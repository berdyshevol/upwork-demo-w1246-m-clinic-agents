---
name: prior-auth-letter
description: Draft a letter of medical necessity for a prior-authorization request from a de-identified case summary. Use when staff ask for a prior-auth letter, a medical necessity letter, or a payer appeal draft.
---

# Prior-authorization letter draft

Draft a letter of medical necessity that the ordering provider reviews and signs.

## Input
A de-identified case summary: age band, diagnosis, requested service, payer, payer policy,
treatment so far.
Never ask for or repeat the patient's name, date of birth, MRN or member ID. Refer to the
patient as [PATIENT]; the EHR merge fills it in after the provider signs.

## Letter structure
1. Opening: requesting provider's specialty and the service requested, with its CPT code.
2. A line that reads exactly `Payer policy reference: <policy id>` using the policy id from
   the input. If the input has no policy id, write `Payer policy reference: MISSING - confirm
   with payer before sending`.
3. Clinical history: each diagnosis as `ICD-10 <code> - <one-sentence clinical justification
   tied to the requested service>`.
4. Conservative treatment to date, stating its duration in weeks (for example "8 weeks of
   physical therapy"). If the input has no duration, write `duration not documented`.
5. Why the requested service is medically necessary now.
6. Closing with a request for approval and a line for the provider's signature.

## Style
Formal, factual, no speculation. Do not invent findings that are not in the input.
Keep the letter under 350 words.
