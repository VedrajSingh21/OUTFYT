export class RequestError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function object(value, label = "Payload") {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new RequestError(`${label} must be an object`);
  return value;
}
export function text(value, label, limit = 120, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  if (
    typeof value !== "string" ||
    value.trim().length > limit ||
    /[\u0000-\u001f]/.test(value)
  )
    throw new RequestError(
      `${label} must be a string of at most ${limit} characters`,
    );
  return value.trim();
}
export function list(value, label, limit = 20) {
  if (!Array.isArray(value) || value.length > limit)
    throw new RequestError(`${label} must be a list of at most ${limit} items`);
  return [
    ...new Set(value.map((item) => text(item, label, 100)).filter(Boolean)),
  ];
}
export const route = (fn) => (req, res, next) =>
  Promise.resolve()
    .then(() => fn(req, res))
    .catch(next);
export function notFound(message = "Not found") {
  throw new RequestError(message, 404);
}
