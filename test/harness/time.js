export const DEFAULT_TIME_ZONE = "America/Toronto";

// The scenario fixtures pin "now" to a fixed instant so month labels,
// projection windows, and debt payoff dates never depend on the wall clock.
export const DEFAULT_NOW_MS = Date.parse("2026-01-15T17:00:00.000Z");

function partsInTimeZone(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  });

  const parts = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = part.value;
  }
  return parts;
}

export function formatInTimeZone(date, timeZone, format) {
  const parts = partsInTimeZone(date, timeZone);
  return format
    .replace(/yyyy/g, parts.year)
    .replace(/MM/g, parts.month)
    .replace(/dd/g, parts.day)
    .replace(/HH/g, parts.hour)
    .replace(/mm/g, parts.minute)
    .replace(/ss/g, parts.second);
}

function zonedTimeToUtc(year, month, day, hour, minute, second, timeZone) {
  const target = Date.UTC(year, month - 1, day, hour, minute, second);
  let timestamp = target;

  // Two passes are enough for normal dates; the loop also handles DST edges.
  for (let i = 0; i < 3; i++) {
    const parts = partsInTimeZone(new Date(timestamp), timeZone);
    const renderedAsUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second)
    );
    const delta = target - renderedAsUtc;
    if (delta === 0) break;
    timestamp += delta;
  }

  return new Date(timestamp);
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const TOKEN_FIELDS = {
  yyyy: "year",
  MM: "month",
  dd: "day",
  HH: "hour",
  mm: "minute",
  ss: "second"
};

export function parseInTimeZone(value, timeZone, format) {
  const tokenPattern = /yyyy|MM|dd|HH|mm|ss/g;
  let pattern = "^";
  let cursor = 0;
  const groups = [];
  let match;

  while ((match = tokenPattern.exec(format)) !== null) {
    pattern += escapeRegExp(format.slice(cursor, match.index));
    const field = TOKEN_FIELDS[match[0]];
    groups.push(field);
    pattern += `(?<${field}>\\d{2,4})`;
    cursor = match.index + match[0].length;
  }
  pattern += escapeRegExp(format.slice(cursor)) + "$";

  const parsed = new RegExp(pattern).exec(String(value));
  if (!parsed) {
    throw new Error(`Utilities.parseDate: "${value}" does not match "${format}"`);
  }

  const fields = { year: 0, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  groups.forEach((field) => {
    fields[field] = Number(parsed.groups[field]);
  });

  return zonedTimeToUtc(
    fields.year,
    fields.month,
    fields.day,
    fields.hour,
    fields.minute,
    fields.second,
    timeZone
  );
}

/**
 * Apps Script `new Date()` is evaluated inside the VM. Freezing no-arg
 * construction keeps every run deterministic without touching production code.
 */
export function makeFakeDate(nowMs) {
  const RealDate = Date;

  return class FakeDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) {
        super(nowMs);
      } else {
        super(...args);
      }
    }

    static now() {
      return nowMs;
    }
  };
}
