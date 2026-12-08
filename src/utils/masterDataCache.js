// Lightweight in-memory, per-company cache for master data used by the
// Sales Order and Dealer Invoice flows.
//
// Rules of thumb:
//  - Static lists (categories, subcategories, brands, warehouses, dealer types,
//    regions, dealers) change rarely → cache with a long TTL.
//  - Products affect price/GST → cache with a SHORT TTL so edits surface quickly.
//  - Stock must NEVER be cached for order/invoice decisions — always read live.
//
// The cache lives for the browser session (resets on full page reload), which
// is exactly what we want: instant repeat modal opens without risking stale
// data across logins.

const memoryCache = {};
const pendingFetches = {};

// Common TTLs (ms)
export const TTL = {
  STATIC: 10 * 60 * 1000, // 10 min — categories, brands, warehouses, regions, dealer types
  DEALERS: 5 * 60 * 1000, //  5 min — dealer list
  PRODUCTS: 3 * 60 * 1000, // 3 min — products (price/GST sensitive)
  PRICING: 3 * 60 * 1000, //  3 min — dealer pricing
};

const getCompany = () => {
  try {
    return localStorage.getItem("selectedCompany") || "default";
  } catch {
    return "default";
  }
};

const keyFor = (key) => `${getCompany()}:${key}`;

export const getCached = (key, ttlMs) => {
  const entry = memoryCache[keyFor(key)];
  if (entry && Date.now() - entry.t < ttlMs) {
    return entry.v;
  }
  return null;
};

export const setCached = (key, value) => {
  memoryCache[keyFor(key)] = { v: value, t: Date.now() };
};

export const clearCached = (key) => {
  if (key) {
    const scopedKey = keyFor(key);
    // A logical key also invalidates its parameter-specific contracts. For
    // example, clearCached('products') clears products_order_* and
    // products_invoice_* without coupling Product Master to every form key.
    const matchesKey = candidate => candidate === scopedKey || candidate.startsWith(`${scopedKey}_`);
    Object.keys(memoryCache).forEach((candidate) => {
      if (matchesKey(candidate)) delete memoryCache[candidate];
    });
    Object.keys(pendingFetches).forEach((candidate) => {
      if (matchesKey(candidate)) delete pendingFetches[candidate];
    });
    return;
  }
  // Clear everything for the current company
  const prefix = `${getCompany()}:`;
  Object.keys(memoryCache).forEach((k) => {
    if (k.startsWith(prefix)) delete memoryCache[k];
  });
  Object.keys(pendingFetches).forEach((k) => {
    if (k.startsWith(prefix)) delete pendingFetches[k];
  });
};

/**
 * Return a cached value if fresh, otherwise run fetchFn, cache the result and
 * return it. Only successful responses are cached (result.success !== false).
 */
export const cachedFetch = async (key, ttlMs, fetchFn) => {
  const hit = getCached(key, ttlMs);
  if (hit !== null) return hit;

  const scopedKey = keyFor(key);
  if (pendingFetches[scopedKey]) {
    return pendingFetches[scopedKey];
  }

  const pending = Promise.resolve()
    .then(fetchFn)
    .then((result) => {
      // Cache under the company that initiated this request. If the cache was
      // cleared or a replacement request started meanwhile, discard this
      // stale completion rather than contaminating either company/session.
      if (result && result.success !== false && pendingFetches[scopedKey] === pending) {
        memoryCache[scopedKey] = { v: result, t: Date.now() };
      }
      return result;
    })
    .finally(() => {
      if (pendingFetches[scopedKey] === pending) {
        delete pendingFetches[scopedKey];
      }
    });

  pendingFetches[scopedKey] = pending;
  return pending;
};

/**
 * Read every page of the live lightweight stock summary. Stock is intentionally
 * never cached; paging prevents the API response cap from silently hiding
 * product/warehouse balances in large company databases.
 */
export const fetchCompleteStockSummary = async (getStock, limit = 20000) => {
  const rows = [];
  let page = 1;
  let lastResponse = null;

  do {
    lastResponse = await getStock({ page, limit, summary: true });
    if (!lastResponse?.success) return lastResponse;
    rows.push(...(lastResponse.data || []));
    page += 1;
  } while (lastResponse.pagination?.hasNextPage);

  return {
    ...lastResponse,
    data: rows,
    pagination: {
      ...(lastResponse?.pagination || {}),
      currentPage: 1,
      totalPages: page - 1,
      totalRecords: rows.length,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
};

export default { TTL, getCached, setCached, clearCached, cachedFetch, fetchCompleteStockSummary };
