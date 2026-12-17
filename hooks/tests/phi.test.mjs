// Run: node --test hooks/tests/   (no dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectPhi, maskPhi, evaluate, auditEntry, maskDeep } from "../lib/phi.mjs";

const cats = (t) => detectPhi(t).map((f) => f.category);

test("detects each PHI category on synthetic text", () => {
  const cases = [
    ["SSN 123-45-6789 on file", "SSN"],
    ["MRN: 00482913", "MRN"],
    ["Member ID: XKH448812093", "MEMBER_ID"],
    ["write to j.doe@example.com", "EMAIL"],
    ["call (434) 555-0182 today", "PHONE"],
    ["call 434.555.0182", "PHONE"],
    ["DOB 03/14/1968", "DOB"],
    ["Date of birth: March 14, 1968", "DOB"],
    ["seen on 2026-03-03", "DATE"],
    ["lives at 1420 Willow Creek Rd, Charlottesville, VA 22901", "ADDRESS"],
    ["Patient: Dana Whitfield", "NAME"],
    ["spoke with Maria Lopez", "NAME"],
    ["Lopez, Maria - arrived late", "NAME"],
  ];
  for (const [text, cat] of cases) assert.ok(cats(text).includes(cat), `${cat} not found in: ${text}`);
});

test("does not flag clinical text without identifiers", () => {
  const clean = [
    "Draft a prior-auth letter for a knee MRI. ICD-10 M17.11, CPT 73721, payer policy MP-204.",
    "Summarize tomorrow's cardiology schedule: 14 visits, 3 new patients, 2 prior-auth pending.",
    "Patient is 58 years old with 6 weeks of conservative therapy.",
    "Use the referral intake skill v2.1 on the attached de-identified note.",
  ];
  for (const t of clean) assert.deepEqual(cats(t), [], t);
});

test("does not mistake an SSN-shaped invalid number or a CPT code for PHI", () => {
  assert.deepEqual(cats("ref 000-12-3456"), []);
  assert.deepEqual(cats("CPT 99213 billed"), []);
});

test("masking uses stable tokens and removes every value", () => {
  const t = "Patient: Maria Lopez, DOB 03/14/1968. Maria Lopez called from 434-555-0182.";
  const m = maskPhi(t);
  assert.equal(m, "Patient: [NAME_1], DOB [DOB_1]. [NAME_1] called from [PHONE_1].");
  for (const v of ["Maria", "Lopez", "1968", "0182"]) assert.ok(!m.includes(v));
});

test("policy: prompt with PHI is blocked, tool input is masked, SSN always blocks", () => {
  assert.equal(evaluate("Patient: Maria Lopez needs an MRI", "prompt").decision, "block");
  assert.equal(evaluate("Patient: Maria Lopez needs an MRI", "tool").decision, "mask");
  assert.equal(evaluate("SSN 123-45-6789", "tool").decision, "block");
  assert.equal(evaluate("knee MRI, ICD-10 M17.11", "prompt").decision, "allow");
});

test("audit entry carries ids and counts, never the text or values", () => {
  const text = "Patient: Maria Lopez, MRN 00482913, phone 434-555-0182";
  const r = evaluate(text, "prompt");
  const e = auditEntry({ eventId: "evt-1", ts: "2026-12-17T07:00:00Z", hookEvent: "UserPromptSubmit", sessionId: "s-1", decision: r.decision, counts: r.counts });
  const s = JSON.stringify(e);
  for (const v of ["Maria", "Lopez", "00482913", "434-555-0182"]) assert.ok(!s.includes(v), v);
  assert.deepEqual(e.phi_categories, { NAME: 1, MRN: 1, PHONE: 1 });
  assert.equal(e.phi_total, 3);
});

test("maskDeep masks nested tool input and keeps non-strings", () => {
  const out = maskDeep({ file_path: "notes.md", content: "Call Maria Lopez at 434-555-0182", n: 3 });
  assert.equal(out.content, "Call [NAME_1] at [PHONE_1]");
  assert.equal(out.n, 3);
  assert.equal(out.file_path, "notes.md");
});

test("a date alone is not PHI; a date next to an identifier is masked", () => {
  assert.equal(evaluate("Prepare the huddle summary for 2026-12-16", "prompt").decision, "allow");
  const r = evaluate("Maria Lopez was seen on 2026-03-03", "tool");
  assert.equal(r.decision, "mask");
  assert.equal(r.masked, "[NAME_1] was seen on [DATE_1]");
});
