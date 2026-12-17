// Minimum-necessary view of the schedule: what the model is allowed to see.
// Names, DOB and phone never leave this function; free-text notes go through the
// PHI guard and only their masked form is passed on.
import { evaluate } from "../../hooks/lib/phi.mjs";

/**
 * @param {{schedule_date: string, appointments: any[]}} raw
 * @returns {{ date: string, appointments: any[], guardEvents: {pt_ref: string, decision: string, counts: Record<string, number>}[] }}
 */
export function deidentifySchedule(raw) {
  const guardEvents = [];
  const appointments = raw.appointments
    .map((a) => {
      let note = a.front_desk_note || "";
      if (note) {
        const r = evaluate(note, "tool");
        if (r.decision !== "allow") {
          guardEvents.push({ pt_ref: a.pt_ref, decision: r.decision === "block" ? "dropped" : "masked", counts: r.counts });
          note = r.decision === "block" ? "[note withheld by PHI guard]" : r.masked;
        }
      }
      return {
        time: a.time,
        department: a.department,
        provider: a.provider,
        visit_type: a.visit_type,
        duration_min: a.duration_min,
        pt_ref: a.pt_ref,
        open_items: a.open_items,
        no_shows_12mo: a.no_shows_12mo,
        front_desk_note: note,
      };
    })
    .sort((x, y) => x.time.localeCompare(y.time) || x.department.localeCompare(y.department));
  return { date: raw.schedule_date, appointments, guardEvents };
}
