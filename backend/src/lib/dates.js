const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value) {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function isValidDateRange(from, to) {
  if (from && to && from > to) return false;
  return true;
}
