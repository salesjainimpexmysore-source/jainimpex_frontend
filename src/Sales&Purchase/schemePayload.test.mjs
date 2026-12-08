/**
 * Tests for src/Sales&Purchase/schemePayload.js
 *
 * Regression origin: `SchemeManagement.jsx` read `res.data.data` for every list
 * call. Because the axios response interceptor already unwraps `response.data`,
 * that reached one level past the payload and always produced `undefined` — so a
 * scheme saved to the database never appeared in the UI, and the Progress /
 * Rewards / Reports tabs were permanently empty behind a "nothing yet" empty
 * state. Every call site had a `|| []` fallback that hid it.
 *
 * Pure ESM, no React, no DOM:  node src/Sales&Purchase/schemePayload.test.mjs
 */
import assert from 'node:assert';

import {
  isAxiosResponse,
  payloadOf,
  readField,
  firstArray,
  pluckArray
} from './schemePayload.js';

let passed = 0;
let failed = 0;

const section = (name) => console.log(`\n--- ${name} ---`);
const eq = (label, actual, expected) => {
  try {
    assert.deepStrictEqual(actual, expected);
    passed += 1;
    console.log(`  ok   ${label}`);
  } catch {
    failed += 1;
    console.log(`  FAIL ${label}\n       expected ${JSON.stringify(expected)}\n       actual   ${JSON.stringify(actual)}`);
  }
};
const check = (label, actual) => eq(label, Boolean(actual), true);

// ---------------------------------------------------------------------------
// What the interceptor actually hands us: the payload, unwrapped.
// ---------------------------------------------------------------------------
const SCHEMES_PAYLOAD = {
  success: true,
  data: [{ _id: 'a', schemeCode: 'OCT-01' }, { _id: 'b', schemeCode: 'OCT-02' }],
  pagination: { currentPage: 1, totalPages: 1, totalRecords: 2 }
};

// The same thing, as it would look if the interceptor were removed.
const SCHEMES_AXIOS = {
  data: SCHEMES_PAYLOAD,
  status: 200,
  headers: {},
  config: { url: '/api/schemes' }
};

// ---------------------------------------------------------------------------
section('isAxiosResponse');
// ---------------------------------------------------------------------------
check('a payload is NOT an axios response', !isAxiosResponse(SCHEMES_PAYLOAD));
check('an axios response IS one', isAxiosResponse(SCHEMES_AXIOS));
check('null is not', !isAxiosResponse(null));
check('an array is not', !isAxiosResponse([]));
check('a string is not', !isAxiosResponse('nope'));

// ---------------------------------------------------------------------------
section('payloadOf — identical result either way');
// ---------------------------------------------------------------------------
eq('unwrapped payload passes through', payloadOf(SCHEMES_PAYLOAD), SCHEMES_PAYLOAD);
eq('a full axios response is unwrapped', payloadOf(SCHEMES_AXIOS), SCHEMES_PAYLOAD);
eq('null -> {}', payloadOf(null), {});
eq('undefined -> {}', payloadOf(undefined), {});

// ---------------------------------------------------------------------------
section('THE BUG — the schemes list is no longer empty');
// ---------------------------------------------------------------------------
eq('the scheme rows are found', readField(SCHEMES_PAYLOAD, 'data', []), SCHEMES_PAYLOAD.data);
eq('...and the count is right', readField(SCHEMES_PAYLOAD, 'data', []).length, 2);
eq('the first code is readable', readField(SCHEMES_PAYLOAD, 'data', [])[0].schemeCode, 'OCT-01');
// The old expression, kept as a guard so nobody reintroduces it.
eq('the OLD res.data.data expression was always undefined', SCHEMES_PAYLOAD.data.data, undefined);
eq('...so its `|| []` fallback produced an empty list', SCHEMES_PAYLOAD.data.data || [], []);

// ---------------------------------------------------------------------------
section('the other four broken call sites');
// ---------------------------------------------------------------------------
// Filter options: an object, not an array.
const OPTIONS = { success: true, data: { schemes: [{ schemeCode: 'OCT-01' }], routes: ['North'], regions: [] } };
eq('options are found', readField(OPTIONS, 'data', null).routes, ['North']);

// Progress / rewards: arrays.
eq('progress rows are found', readField({ success: true, data: [{ _id: 1 }] }, 'data', []).length, 1);
eq('reward rows are found', readField({ success: true, data: [{ _id: 1 }, { _id: 2 }] }, 'data', []).length, 2);

// Report: an object.
const REPORT = { success: true, data: { byScheme: [{ schemeCode: 'X' }], byRoute: [] } };
eq('the report is found', readField(REPORT, 'data', null).byScheme.length, 1);

// Delete: a message, no data key at all.
const DELETED = { success: true, message: 'Scheme removed successfully' };
eq('the delete message is found', readField(DELETED, 'message', 'Scheme removed'), 'Scheme removed successfully');
eq('a missing message falls back', readField({ success: true }, 'message', 'Scheme removed'), 'Scheme removed');

// ---------------------------------------------------------------------------
section('falsy values are NOT swallowed by the fallback');
// ---------------------------------------------------------------------------
eq('an empty array stays an empty array', readField({ success: true, data: [] }, 'data', 'FALLBACK'), []);
eq('false is preserved', readField({ data: false }, 'data', 'FALLBACK'), false);
eq('0 is preserved', readField({ data: 0 }, 'data', 'FALLBACK'), 0);
eq('"" is preserved', readField({ data: '' }, 'data', 'FALLBACK'), '');
eq('undefined uses the fallback', readField({ success: true }, 'data', 'FALLBACK'), 'FALLBACK');
eq('null uses the fallback', readField({ data: null }, 'data', 'FALLBACK'), 'FALLBACK');

// ---------------------------------------------------------------------------
section('both interceptor behaviours agree for every endpoint');
// ---------------------------------------------------------------------------
const wrap = (payload) => ({ data: payload, status: 200, headers: {}, config: {} });
for (const [label, payload, expected] of [
  ['schemes', SCHEMES_PAYLOAD, 2],
  ['progress', { success: true, data: [{ _id: 1 }] }, 1],
  ['rewards', { success: true, data: [{ _id: 1 }] }, 1],
  ['options object', OPTIONS, undefined]
]) {
  const a = readField(payload, 'data', null);
  const b = readField(wrap(payload), 'data', null);
  eq(`${label}: unwrapped === not-unwrapped`, a, b);
  if (expected !== undefined) eq(`${label}: length ${expected}`, a.length, expected);
}

// ---------------------------------------------------------------------------
section('firstArray / pluckArray — the four master endpoints');
// ---------------------------------------------------------------------------
eq('firstArray picks the first array', firstArray('x', null, [1]), [1]);
eq('an empty array still counts as a match (it wins)', firstArray('x', [], [1]), []);
eq('firstArray with nothing -> []', firstArray(undefined, null, 'x'), []);

const BRANDS = { success: true, brands: [{ _id: 'b1' }], data: [{ _id: 'b1' }] };
const CATEGORIES = { success: true, categories: [{ _id: 'c1' }], data: [{ _id: 'c1' }] };
const SUBCATEGORIES = { success: true, subcategories: [{ _id: 's1' }] };          // no `data`
const PRODUCTS = { success: true, products: [{ _id: 'p1' }], pagination: {} };    // no `data`

eq('/brands', pluckArray(BRANDS, 'brands').length, 1);
eq('/categories', pluckArray(CATEGORIES, 'categories').length, 1);
eq('/subcategories (no `data` key)', pluckArray(SUBCATEGORIES, 'subcategories').length, 1);
eq('/products (no `data` key)', pluckArray(PRODUCTS, 'products').length, 1);
eq('a missing key -> []', pluckArray(PRODUCTS, 'brands'), []);
eq('a null response -> []', pluckArray(null, 'products'), []);
eq('works through a full axios response too', pluckArray(wrap(PRODUCTS), 'products').length, 1);

// The old expression for subcategories/products, for the record.
eq('OLD: p?.data?.data was undefined', PRODUCTS.data?.data, undefined);
eq('OLD: p?.data was undefined (no data key)', PRODUCTS.data, undefined);

// ---------------------------------------------------------------------------
console.log(`\n================ ${passed} passed, ${failed} failed ================\n`);
process.exit(failed === 0 ? 0 : 1);
