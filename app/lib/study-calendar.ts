export function isStudyDay(value: unknown): value is string {
 if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
 const date = new Date(value + 'T12:00:00Z');
 return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function studyDay(epoch: number, timezone: string) {
 return new Intl.DateTimeFormat('en-CA', {timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(epoch * 1000));
}

// A heartbeat credits at most 45 seconds. Split at local midnight without
// constructing an expensive timezone formatter for every credited second.
export function focusDayBuckets(start: number, seconds: number, timezone: string): Record<string, number> {
 if (seconds <= 0) return {};
 const format = new Intl.DateTimeFormat('en-CA', {timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit'});
 const day = (second: number) => format.format(new Date(second * 1000));
 const first = day(start), last = day(start + seconds - 1);
 if (first === last) return {[first]: seconds};
 let low = 1, high = seconds;
 while (low < high) {
  const middle = Math.floor((low + high) / 2);
  if (day(start + middle) === first) low = middle + 1;
  else high = middle;
 }
 return {[first]: low, [last]: seconds - low};
}
