import type { FollowUp } from "./workspace";

function fold(line: string) {
  const encoder = new TextEncoder();
  let length = 0,
    result = "";
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (length + size > 75) {
      result += "\r\n ";
      length = 1;
    }
    result += char;
    length += size;
  }
  return result;
}
export function calendarEvent(item: FollowUp, now: Date) {
  const stamp = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const uid = Array.from(new TextEncoder().encode(item.id), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Huntscope//Follow-ups//EN",
    "BEGIN:VEVENT",
    "UID:" + uid + "@huntscope.local",
    "DTSTAMP:" + stamp,
    "DTSTART;VALUE=DATE:" + item.due.replaceAll("-", ""),
    "SUMMARY:Job search follow-up",
    "TRANSP:TRANSPARENT",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
export type Facts = { role: string; experience: string; interest: string };
export async function makeDraft(
  input: Facts,
  confirmed: boolean,
  compose: (facts: Facts) => Promise<string> = localDraft,
) {
  if (
    !confirmed ||
    !input.role.trim() ||
    !input.experience.trim() ||
    !input.interest.trim()
  )
    throw new Error("Confirm the role, experience and motivation first.");
  const text = await compose(input);
  if (!text.trim()) throw new Error("Draft unavailable");
  return text;
}
async function localDraft(f: Facts) {
  return `Dear hiring team,

I’m applying for the ${f.role.trim()} position. ${f.interest.trim()}

${f.experience.trim()}

I’d welcome the opportunity to discuss how this experience could help your team.

Thank you for your consideration.`;
}
