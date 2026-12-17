---
name: appointment-reminder-copy
description: Write appointment reminder text (SMS and email) for a visit type, following the clinic's tone and the minimum-necessary rule. Use when staff ask for reminder copy, confirmation texts, or pre-visit instructions.
---

# Appointment reminder copy

Write one SMS (max 160 characters) and one short email for a visit type.

## Minimum necessary
Reminders are seen on lock screens and shared inboxes. Never include the patient's name,
diagnosis, procedure name or provider specialty in the SMS. Use the merge fields
`{first_name}`, `{date}`, `{time}`, `{location}` only; the messaging system fills them.

## SMS
- Starts with `Northfield Specialty Clinic:`
- Contains `{date}` and `{time}`
- Ends with `Reply C to confirm, R to reschedule.`

## Email
- Subject line, then a greeting with `{first_name}`
- Preparation instructions for the visit type, if any, in at most 3 bullets
- The clinic phone placeholder `{clinic_phone}` for questions
