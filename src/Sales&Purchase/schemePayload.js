/**
 * Reading the result of an `apiService.*` call — shared, testable helpers.
 *
 * ## Why this module exists
 *
 * The shared axios instance (`src/services/api.js`) does
 * `return response.data` in its **response interceptor**. So the value we
 * `await` is NOT an axios response — it already IS the payload.
 *
 * Every scheme endpoint answers `{ success, data, pagination? }`, which puts the
 * records at `res.data`. Reading `res.data.data` therefore reached one level
 * PAST the payload and always came back `undefined`. Because each call site had
 * an `|| []` / `|| null` fallback, the failure was silent: a scheme that existed
 * in the database never appeared in the list, and the Progress / Rewards /
 * Reports tabs were permanently empty — all rendered as the innocent-looking
 * "nothing yet" empty state.
 *
 * ## Why not just `res.data ?? res`
 *
 * That idiom is ambiguous here, because the payload has its own `data` key. It
 * would return the records and lose the `success` / `pagination` envelope.
 * Detecting a real axios response is unambiguous instead: it always carries
 * `headers`, `config` AND `status`, which a JSON payload does not.
 *
 * Kept in its own module (not inline in the component) because a component file
 * must export only a component — React fast-refresh rule — and because that
 * makes these helpers unit-testable without any React or DOM setup.
 */

/** A real axios response, as opposed to a plain JSON payload. */
export const isAxiosResponse = (value) =>
  Boolean(value)
  && typeof value === "object"
  && !Array.isArray(value)
  && "headers" in value
  && "config" in value
  && "status" in value;

/**
 * The payload of an `apiService.*` result.
 *
 * Works whether or not the response interceptor unwrapped it.
 */
export const payloadOf = (res) => {
  if (!res || typeof res !== "object") return {};
  return isAxiosResponse(res) ? (res.data ?? {}) : res;
};

/**
 * Read a field off the payload.
 *
 * `fallback` is returned for `undefined` and `null` — but NOT for `false`, `0`
 * or `""`, so a legitimately falsy value is never swallowed.
 */
export const readField = (res, key, fallback) => {
  const value = payloadOf(res)?.[key];
  return value === undefined || value === null ? fallback : value;
};

/**
 * The first array among the candidates.
 *
 * The four master endpoints disagree on their key names, so a tolerant pluck is
 * the only thing that works for all of them:
 *   /brands        -> { success, brands, data }
 *   /categories    -> { success, categories, data }
 *   /subcategories -> { success, subcategories }        (no `data`)
 *   /products      -> { success, products, pagination }  (no `data`)
 */
export const firstArray = (...candidates) => candidates.find(Array.isArray) ?? [];

/**
 * Pluck a named array off a payload, tolerating all four master shapes.
 */
export const pluckArray = (res, key) => {
  const payload = payloadOf(res);
  return firstArray(payload?.[key], payload?.data?.[key], payload?.data, payload);
};

export default { isAxiosResponse, payloadOf, readField, firstArray, pluckArray };
