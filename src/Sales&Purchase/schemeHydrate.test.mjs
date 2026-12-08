/**
 * Tests for src/Sales&Purchase/schemeHydrate.js
 *
 * Regression origin: the Edit Scheme form spread the API's `scope` straight into
 * form state. `scope.brand` is a POPULATED ref there — `{ _id, name }` — but the
 * searchable dropdown matches with `options.find((o) => o._id === value)`, a
 * strict comparison against a string. Nothing matched, so a scheme that clearly
 * had a brand (the View Details drawer showed it) rendered an empty Brand field
 * in Edit.
 *
 * Pure ESM:  node src/Sales&Purchase/schemeHydrate.test.mjs
 */
import assert from 'node:assert';

import {
  refId,
  refIds,
  hydrateScope,
  hydrateReward,
  hydrateProductSlabs,
  hydrateSlabs
} from './schemeHydrate.js';

let passed = 0;
let failed = 0;
const failures = [];

const section = (name) => console.log(`\n${name}`);
const eq = (label, actual, expected) => {
  try {
    assert.deepStrictEqual(actual, expected);
    passed += 1;
    console.log(`  ok   ${label}`);
  } catch {
    failed += 1;
    failures.push(label);
    console.log(`  FAIL ${label}\n         expected ${JSON.stringify(expected)}\n         actual   ${JSON.stringify(actual)}`);
  }
};
const check = (label, actual) => eq(label, Boolean(actual), true);

// ---------------------------------------------------------------------------
section('refId');
// ---------------------------------------------------------------------------
eq('a populated ref -> its id', refId({ _id: 'b1', name: 'CERA' }), 'b1');
eq('a raw id passes through', refId('b1'), 'b1');
eq('undefined -> ""', refId(undefined), '');
eq('null -> ""', refId(null), '');
eq('"" -> ""', refId(''), '');
eq('an object with no _id -> ""', refId({ name: 'CERA' }), '');
eq('a number id is stringified', refId({ _id: 42 }), '42');

// ---------------------------------------------------------------------------
section('refIds');
// ---------------------------------------------------------------------------
eq('populated products -> ids', refIds([{ _id: 'p1' }, { _id: 'p2' }]), ['p1', 'p2']);
eq('mixed ids and refs', refIds(['p1', { _id: 'p2' }, null]), ['p1', 'p2']);
eq('a non-array -> []', refIds(undefined), []);
eq('a non-array -> [] (string)', refIds('p1'), []);

// ---------------------------------------------------------------------------
section('THE BUG — a brand-scoped scheme now shows its brand in Edit');
// ---------------------------------------------------------------------------
// Exactly what GET /api/schemes returns (populateScheme populates these).
const apiScope = {
  level: 'brand',
  brand: { _id: 'brand-1', name: 'CERA' },
  category: undefined,
  subcategory: undefined,
  products: [],
  mixGroups: []
};

const hydrated = hydrateScope(apiScope);
eq('brand becomes an id, not an object', hydrated.brand, 'brand-1');
eq('the dropdown can now match it',
  [{ _id: 'brand-1', name: 'CERA' }].find((o) => o._id === hydrated.brand)?.name, 'CERA');
eq('level is untouched', hydrated.level, 'brand');
eq('unset selectors stay ""', hydrated.category, '');
eq('unset selectors stay "" (sub)', hydrated.subcategory, '');

// The old behaviour, kept as a guard: an object never matches.
eq('the OLD object value never matched',
  [{ _id: 'brand-1', name: 'CERA' }].find((o) => o._id === apiScope.brand), undefined);

// ---------------------------------------------------------------------------
section('the other populated refs');
// ---------------------------------------------------------------------------
const productScope = hydrateScope({
  level: 'product',
  products: [{ _id: 'p1', itemName: 'Pipe A' }, { _id: 'p2', itemName: 'Pipe B' }]
});
eq('products become ids', productScope.products, ['p1', 'p2']);

const mixScope = hydrateScope({
  level: 'mix',
  mixGroups: [
    { groupName: 'Pipes', brand: { _id: 'b1', name: 'CERA' }, products: [{ _id: 'p1' }], minQuantity: 5, ratioPercentage: 50 },
    { groupName: 'Fittings', category: { _id: 'c1', name: 'Fittings' }, products: [], minQuantity: 1, ratioPercentage: 50 }
  ]
});
eq('group 1 brand -> id', mixScope.mixGroups[0].brand, 'b1');
eq('group 1 products -> ids', mixScope.mixGroups[0].products, ['p1']);
eq('group 1 keeps its minimum', mixScope.mixGroups[0].minQuantity, 5);
eq('group 1 keeps its ratio', mixScope.mixGroups[0].ratioPercentage, 50);
eq('group 2 category -> id', mixScope.mixGroups[1].category, 'c1');
eq('group 2 has no brand', mixScope.mixGroups[1].brand, '');

eq('a missing scope -> safe defaults', hydrateScope(undefined).level, undefined);
eq('a null scope -> empty products', hydrateScope(null).products, []);
eq('a null scope -> empty mixGroups', hydrateScope(null).mixGroups, []);

// ---------------------------------------------------------------------------
section('free-item product on a slab');
// ---------------------------------------------------------------------------
eq('a populated free product -> id',
  hydrateReward({ type: 'freeItem', freeItemQuantity: 1, freeItemProduct: { _id: 'p9', itemName: 'Free Pipe' } }).freeItemProduct, 'p9');
eq('an unset free product -> ""', hydrateReward({ type: 'freeItem' }).freeItemProduct, '');
eq('other reward fields pass through', hydrateReward({ points: 50 }).points, 50);
eq('a null reward -> safe', hydrateReward(null).freeItemProduct, '');

// ---------------------------------------------------------------------------
section('per-product ladders');
// ---------------------------------------------------------------------------
const ps = hydrateProductSlabs([
  { product: { _id: 'p1', itemName: 'Pipe A' }, label: '', slabs: [{ seq: 1, from: 0, to: null }] },
  { product: 'p2', label: 'Named ladder', slabs: [] }
]);
eq('product 1 -> id', ps[0].product, 'p1');
eq('an empty label falls back to the product name', ps[0].label, 'Pipe A');
eq('product 2 stays an id', ps[1].product, 'p2');
eq('an explicit label is kept', ps[1].label, 'Named ladder');
eq('slabs pass through', ps[0].slabs.length, 1);
eq('a non-array -> []', hydrateProductSlabs(undefined), []);

// ---------------------------------------------------------------------------
section('slab ladders');
// ---------------------------------------------------------------------------
const DEFAULT_REWARD = { type: 'points', points: 0, percentage: 0, amount: 0, freeItemQuantity: 0, freeItemRule: 'sameProduct', freeItemProduct: '', giftName: '', description: '' };
const slabs = hydrateSlabs([
  { seq: 1, from: 0, to: 4, reward: { type: 'points', points: 0 } },
  { seq: 2, from: 5, to: null, reward: { type: 'freeItem', freeItemQuantity: 1, freeItemProduct: { _id: 'p9', itemName: 'X' } } }
], DEFAULT_REWARD);

eq('a partial reward is filled from the defaults', slabs[0].reward.percentage, 0);
eq('a partial reward keeps its own values', slabs[0].reward.points, 0);
eq('the free product is normalised', slabs[1].reward.freeItemProduct, 'p9');
eq('payment terms default to untargeted', slabs[0].paymentTerms, { label: '', fromCreditDays: 0, toCreditDays: null });
eq('an existing payment window is kept',
  hydrateSlabs([{ seq: 1, from: 0, to: null, paymentTerms: { fromCreditDays: 30, toCreditDays: null } }], DEFAULT_REWARD)[0]
    .paymentTerms.fromCreditDays, 30);
eq('the slab range is untouched', slabs[1].from, 5);
eq('a non-array -> []', hydrateSlabs(undefined), []);

// ---------------------------------------------------------------------------
section('round trip: hydrate -> save payload is clean');
// ---------------------------------------------------------------------------
const payloadScope = hydrateScope(apiScope);
check('no value in the payload is an object',
  !Object.values(payloadScope).some((v) => v && typeof v === 'object' && !Array.isArray(v)));
eq('JSON has no nested _id objects',
  JSON.stringify(payloadScope).includes('"name"'), false);

// ---------------------------------------------------------------------------
console.log(`\n================ ${passed} passed, ${failed} failed ================`);
if (failed > 0) {
  console.log('\nFailures:');
  for (const f of failures) console.log(`  - ${f}`);
}
console.log('');
process.exit(failed === 0 ? 0 : 1);
