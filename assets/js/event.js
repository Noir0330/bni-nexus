export const event = Object.freeze({
  title: "BNI NEXUS салбарын WEEKLY MEETING",
  start: "2026-12-01T07:30:00+08:00",
  end: "2026-12-01T10:30:00+08:00",
  location: "IBIS Ulaanbaatar hotel, 6-р давхар, IBIS HALL, Улаанбаатар хот, Хан-Уул дүүрэг, 20-р хороо",
  sourceUrl: "https://bniyarmag.mn/mega-visitor-day",
  registrationUrl: "https://bniyarmag.mn/mega-visitor-day#visit",
});

export function countdownParts(target, now = Date.now()) {
  const remaining = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(remaining / 86400000),
    hours: Math.floor(remaining / 3600000) % 24,
    minutes: Math.floor(remaining / 60000) % 60,
    seconds: Math.floor(remaining / 1000) % 60,
    ended: remaining === 0,
  };
}

const calendarDate = (value) => new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const calendarText = (value) => value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/[,;]/g, "\\$&");

// Calendar lines are limited to 75 UTF-8 octets, including folded Cyrillic text.
export function foldCalendarLine(line) {
  let result = "";
  let bytes = 0;
  const encoder = new TextEncoder();
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) { result += "\r\n "; bytes = 1; }
    result += char;
    bytes += size;
  }
  return result;
}

export function calendarFile(now = new Date()) {
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//BNI Nexus Invitation//MN",
    "CALSCALE:GREGORIAN", "BEGIN:VEVENT", "UID:20261201-bni-nexus-mega-visitor-day",
    `DTSTAMP:${calendarDate(now)}`, `DTSTART:${calendarDate(event.start)}`,
    `DTEND:${calendarDate(event.end)}`, `SUMMARY:${calendarText(event.title)}`,
    `LOCATION:${calendarText(event.location)}`, `URL:${event.sourceUrl}`,
    "BEGIN:VALARM", "TRIGGER:-PT12H", "ACTION:DISPLAY",
    `DESCRIPTION:${calendarText(event.title)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR",
  ].map(foldCalendarLine).join("\r\n") + "\r\n";
}
