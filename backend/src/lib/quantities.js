export const QUANTITY_SCALE = 1000;

export function toMilli(value) {
  const number = typeof value === 'string' ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(number)) return null;
  return Math.round(number * QUANTITY_SCALE);
}

export function fromMilli(value) {
  return Number(value || 0) / QUANTITY_SCALE;
}

export function formatQuantity(value) {
  const number = Number(value || 0);
  if (Number.isInteger(number)) return String(number);
  return number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

export function hasValidPrecision(value) {
  const number = typeof value === 'string' ? Number(value.trim()) : Number(value);
  if (!Number.isFinite(number)) return false;
  return Math.abs(number * QUANTITY_SCALE - Math.round(number * QUANTITY_SCALE)) < 1e-6;
}

export function quantityStatus(orderedMilli, receivedMilli) {
  if (receivedMilli <= 0) return 'pending';
  if (receivedMilli < orderedMilli) return 'shortage';
  if (receivedMilli === orderedMilli) return 'complete';
  return 'excess';
}
