// PHI guard core. Pure, deterministic, no dependencies, no network.
//
// The same module is used by:
//   - hooks/phi-guard.mjs          (Claude Code UserPromptSubmit / PreToolUse hook)
//   - agents/morning-summary.ts    (Claude Agent SDK hook callbacks + tool output scrubbing)
//   - the demo web page /guard     (in the visitor's browser)
//
// Detection is rules + a small first-name list. It is a first line of defence,
// not a certified de-identification method: production adds a clinical NER pass
// (run inside the BAA boundary) as a second layer. See README "HIPAA notes".

export const POLICY_VERSION = "phi-policy-2026.12.1";

/** Categories, in the order they are matched. Earlier categories win on overlap. */
export const CATEGORIES = [
  "SSN",
  "MRN",
  "MEMBER_ID",
  "EMAIL",
  "PHONE",
  "DOB",
  "DATE",
  "ADDRESS",
  "NAME",
];

/** Categories that are never masked-and-forwarded: the call is blocked outright. */
export const ALWAYS_BLOCK = new Set(["SSN"]);

const MONTHS =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";
const DATE_BODY =
  `(?:\\d{1,2}[/-]\\d{1,2}[/-](?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|${MONTHS}\\.? \\d{1,2}(?:st|nd|rd|th)?,? \\d{4}|\\d{1,2} ${MONTHS}\\.? \\d{4})`;

const STREET_SUFFIX =
  "(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Lane|Ln|Drive|Dr|Court|Ct|Way|Place|Pl|Terrace|Ter|Circle|Cir|Parkway|Pkwy|Highway|Hwy)";

// Common US first names (synthetic-data friendly). Used only together with a
// following capitalised surname, so "Will" or "May" alone is never flagged.
const FIRST_NAMES = new Set(
  (
    "james john robert michael william david richard joseph thomas charles christopher daniel matthew anthony mark donald steven paul andrew joshua kenneth kevin brian george timothy ronald edward jason jeffrey ryan jacob gary nicholas eric jonathan stephen larry justin scott brandon benjamin samuel gregory alexander frank patrick raymond jack dennis jerry tyler aaron jose adam nathan henry douglas zachary peter kyle noah ethan jeremy walter christian keith roger terry austin sean gerald carl harold dylan arthur lawrence jordan jesse bryan billy bruce gabriel joe logan albert willie alan eugene russell vincent philip bobby johnny bradley luis carlos miguel juan omar ahmed liam owen caleb " +
    "mary patricia jennifer linda elizabeth barbara susan jessica sarah karen lisa nancy betty margaret sandra ashley kimberly emily donna michelle carol amanda dorothy melissa deborah stephanie rebecca sharon laura cynthia kathleen amy angela shirley anna brenda pamela emma nicole helen samantha katherine christine debra rachel carolyn janet catherine maria heather diane ruth julie olivia joyce virginia victoria kelly lauren christina joan evelyn judith megan andrea cheryl hannah jacqueline martha gloria teresa ann sara madison frances kathryn janice jean abigail alice judy sophia grace denise amber doris marilyn danielle beverly isabella theresa diana natalie brittany charlotte marie kayla alexis lori rosa elena sofia priya aisha fatima mei yuki"
  ).split(/\s+/),
);

// Words that look like "Firstname Lastname" after a cue but are not people.
const NOT_NAMES = new Set(
  "the a an no not and or with for from to of in on at by patient pt provider clinic dr doctor nurse front desk insurance referral prior authorization summary today tomorrow morning afternoon monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december cardiology dermatology orthopedics billing intake scheduling".split(
    " ",
  ),
);

/** @typedef {{category: string, start: number, end: number, value: string}} Finding */

function rx(source, flags = "g") {
  return new RegExp(source, flags);
}

/** Each detector returns spans [start, end) of the PHI value itself. */
const DETECTORS = {
  SSN(text) {
    const out = [];
    const re = /\b(?!000|666|9\d\d)(\d{3})-(?!00)(\d{2})-(?!0000)(\d{4})\b/g;
    for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]);
    // "SSN 123456789" without dashes
    const re2 = /\b(?:SSN|Social Security(?: Number| No\.?| #)?)[:#\s]*(\d{9})\b/gi;
    for (const m of text.matchAll(re2)) {
      const s = m.index + m[0].length - m[1].length;
      out.push([s, s + m[1].length]);
    }
    return out;
  },
  MRN(text) {
    const out = [];
    const re = /\b(?:MRN|Medical Record(?: Number| No\.?| #)?|Chart(?: Number| No\.?| #))[:#\s]*([A-Z]{0,3}-?\d{5,10})\b/gi;
    for (const m of text.matchAll(re)) {
      const s = m.index + m[0].length - m[1].length;
      out.push([s, s + m[1].length]);
    }
    return out;
  },
  MEMBER_ID(text) {
    const out = [];
    const re = /\b(?:Member(?: ID| No\.?| #)|Policy(?: ID| No\.?| #| Number)|Subscriber(?: ID| #)|Insurance ID|Account(?: No\.?| #| Number))[:#\s]*([A-Z0-9][A-Z0-9-]{5,19})\b/gi;
    for (const m of text.matchAll(re)) {
      const s = m.index + m[0].length - m[1].length;
      out.push([s, s + m[1].length]);
    }
    return out;
  },
  EMAIL(text) {
    const out = [];
    for (const m of text.matchAll(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g)) {
      out.push([m.index, m.index + m[0].length]);
    }
    return out;
  },
  PHONE(text) {
    const out = [];
    const re = /(?<![\d-])(?:\+?1[\s.-]?)?(?:\(\d{3}\)\s?|\d{3}[\s.-])\d{3}[\s.-]\d{4}(?![\d-])/g;
    for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]);
    return out;
  },
  DOB(text) {
    const out = [];
    const re = rx(`\\b(?:DOB|D\\.O\\.B\\.|Date of Birth|Birth ?date|born(?: on)?)[:\\s]*(${DATE_BODY})`, "gi");
    for (const m of text.matchAll(re)) {
      const s = m.index + m[0].length - m[1].length;
      out.push([s, s + m[1].length]);
    }
    return out;
  },
  DATE(text) {
    const out = [];
    const re = rx(`\\b${DATE_BODY}\\b`, "gi");
    for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]);
    return out;
  },
  ADDRESS(text) {
    const out = [];
    const re = rx(
      `\\b\\d{1,6}(?: [A-Z][a-z]+| \\d{1,3}(?:st|nd|rd|th)){1,4} ${STREET_SUFFIX}\\.?(?:,? (?:Apt|Unit|Suite|#) ?[A-Za-z0-9-]+)?(?:,? [A-Z][a-z]+(?: [A-Z][a-z]+)?,? [A-Z]{2}(?: \\d{5}(?:-\\d{4})?)?)?`,
      "g",
    );
    for (const m of text.matchAll(re)) out.push([m.index, m.index + m[0].length]);
    // A bare "City, ST 12345" also locates a person when it appears in a note.
    const re2 = /\b[A-Z][a-z]+(?: [A-Z][a-z]+)?, [A-Z]{2} \d{5}(?:-\d{4})?\b/g;
    for (const m of text.matchAll(re2)) out.push([m.index, m.index + m[0].length]);
    return out;
  },
  NAME(text) {
    const out = [];
    const cap = "[A-Z][a-z]+(?:[-'][A-Z][a-z]+)?";
    // 1) Cue words: "Patient: Jane Doe", "pt Jane Doe", "Mrs. Doe", "Name - Jane Q. Doe"
    const cue = rx(
      `\\b(?:Patient(?: name)?|Pt\\.?|Name|Mr\\.?|Mrs\\.?|Ms\\.?|Miss|Guardian|Mother|Father|Spouse|Son|Daughter|Caregiver|Contact)[:\\s-]+(${cap}(?: [A-Z]\\.)?(?: ${cap}){0,2})`,
      "g",
    );
    for (const m of text.matchAll(cue)) {
      const words = m[1].split(" ").filter((w) => !NOT_NAMES.has(w.toLowerCase().replace(/\.$/, "")));
      if (!words.length) continue;
      const kept = m[1].slice(0, m[1].indexOf(words[words.length - 1]) + words[words.length - 1].length);
      const first = m[1].indexOf(words[0]);
      const s = m.index + m[0].length - m[1].length + first;
      out.push([s, m.index + m[0].length - m[1].length + kept.length]);
    }
    // 2) Known first name followed by a capitalised surname: "Maria Lopez"
    // Lookahead so overlapping candidates are all tried ("Call Maria Lopez").
    const pair = rx(`\\b(?=((${cap})(?: [A-Z]\\.)? (${cap}))\\b)`, "g");
    for (const m of text.matchAll(pair)) {
      if (FIRST_NAMES.has(m[2].toLowerCase()) && !NOT_NAMES.has(m[3].toLowerCase())) {
        out.push([m.index, m.index + m[1].length]);
      }
    }
    // 3) "Lastname, Firstname" as written on schedules and labels: "Lopez, Maria"
    const rev = rx(`\\b(?=((${cap}), (${cap}))\\b)`, "g");
    for (const m of text.matchAll(rev)) {
      if (FIRST_NAMES.has(m[3].toLowerCase()) && !NOT_NAMES.has(m[2].toLowerCase())) {
        out.push([m.index, m.index + m[1].length]);
      }
    }
    return out;
  },
};

/**
 * Find PHI spans. Overlaps are resolved by category priority (CATEGORIES order),
 * then by the longer span.
 * @param {string} text
 * @returns {Finding[]}
 */
export function detectPhi(text) {
  if (typeof text !== "string" || text.length === 0) return [];
  /** @type {Finding[]} */
  const raw = [];
  CATEGORIES.forEach((category) => {
    for (const [start, end] of DETECTORS[category](text)) {
      raw.push({ category, start, end, value: text.slice(start, end) });
    }
  });
  const priority = (c) => CATEGORIES.indexOf(c);
  raw.sort((a, b) => priority(a.category) - priority(b.category) || b.end - b.start - (a.end - a.start));
  /** @type {Finding[]} */
  const kept = [];
  for (const f of raw) {
    if (kept.some((k) => f.start < k.end && k.start < f.end)) continue;
    kept.push(f);
  }
  return kept.sort((a, b) => a.start - b.start);
}

/**
 * Findings that make the text PHI. A calendar date alone ("summary for
 * 2026-12-16", "letter dated March 3") identifies nobody, so DATE findings only
 * count when the same text also carries an identifier - then they are masked too
 * (HIPAA Safe Harbor treats dates related to an individual as identifiers).
 * DOB always counts.
 * @param {string} text
 */
export function phiFindings(text) {
  const all = detectPhi(text);
  return all.some((f) => f.category !== "DATE") ? all : [];
}

/**
 * Replace each PHI span with a stable token like [NAME_1]. The same value gets
 * the same token within one text, so the masked text stays readable.
 * @param {string} text
 * @param {Finding[]} [findings]
 */
export function maskPhi(text, findings = phiFindings(text)) {
  const tokenFor = new Map();
  const perCategory = new Map();
  let out = "";
  let cursor = 0;
  for (const f of findings) {
    const key = `${f.category}:${f.value.toLowerCase()}`;
    if (!tokenFor.has(key)) {
      const n = (perCategory.get(f.category) ?? 0) + 1;
      perCategory.set(f.category, n);
      tokenFor.set(key, `[${f.category}_${n}]`);
    }
    out += text.slice(cursor, f.start) + tokenFor.get(key);
    cursor = f.end;
  }
  return out + text.slice(cursor);
}

/** Counts per category, e.g. { NAME: 2, DOB: 1 }. Never contains values. */
export function summarize(findings) {
  /** @type {Record<string, number>} */
  const counts = {};
  for (const f of findings) counts[f.category] = (counts[f.category] ?? 0) + 1;
  return counts;
}

/**
 * Policy decision.
 *   context "prompt": Claude Code cannot rewrite a prompt, so any PHI blocks it;
 *                     the masked text is offered for the person to send instead.
 *   context "tool":   PHI is masked in the tool input and the call goes ahead,
 *                     except ALWAYS_BLOCK categories, which block the call.
 * @param {string} text
 * @param {"prompt"|"tool"} context
 */
export function evaluate(text, context = "prompt") {
  const findings = phiFindings(text);
  const counts = summarize(findings);
  const masked = maskPhi(text, findings);
  let decision = "allow";
  if (findings.length) {
    const hard = findings.some((f) => ALWAYS_BLOCK.has(f.category));
    decision = context === "prompt" || hard ? "block" : "mask";
  }
  return { decision, findings, counts, masked, policy: POLICY_VERSION };
}

/** Recursively mask every string inside a tool_input object. */
export function maskDeep(value) {
  if (typeof value === "string") return maskPhi(value);
  if (Array.isArray(value)) return value.map(maskDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, maskDeep(v)]));
  }
  return value;
}

/**
 * Collect every scannable value inside a tool_input object: strings, numbers,
 * booleans and object keys (a key can carry an identifier too). Throws on
 * nesting deeper than MAX_DEPTH or more than MAX_VALUES values, so the hook
 * fails closed instead of scanning a partial view.
 */
export const MAX_DEPTH = 32;
export const MAX_VALUES = 20000;
export function collectStrings(value, acc = [], depth = 0) {
  if (depth > MAX_DEPTH) throw new Error("PHI guard: tool input nested too deeply to scan");
  if (acc.length > MAX_VALUES) throw new Error("PHI guard: tool input too large to scan");
  if (typeof value === "string") acc.push(value);
  else if (typeof value === "number" || typeof value === "bigint" || typeof value === "boolean") acc.push(String(value));
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, acc, depth + 1));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      acc.push(k);
      collectStrings(v, acc, depth + 1);
    }
  }
  return acc;
}

/**
 * Build an audit-log entry. Contains ids, counts and the decision - never the
 * text, never a value, never a hash of a value (short identifiers like SSNs are
 * trivially reversible from a hash).
 */
export function auditEntry({ eventId, ts, hookEvent, sessionId, toolName, toolUseId, decision, counts, source }) {
  return {
    event_id: eventId,
    ts,
    source: source ?? "claude-code-hook",
    hook_event: hookEvent,
    session_id: sessionId ?? null,
    tool_name: toolName ?? null,
    tool_use_id: toolUseId ?? null,
    decision,
    phi_categories: counts,
    phi_total: Object.values(counts).reduce((a, b) => a + b, 0),
    policy: POLICY_VERSION,
  };
}
