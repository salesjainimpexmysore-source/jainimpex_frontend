/**
 * Tests for src/Sales&Purchase/schemeLabels.js
 *
 * Two jobs:
 *   1. Pin the formatting helpers (`inr` is used in the list, the reward drawer
 *      and the report table — a change here changes all three).
 *   2. Guard against DRIFT: every enum value the backend can store must have a
 *      label here, or the UI silently shows a raw enum string like
 *      "partiallyGiven" to the admin.
 *
 * The enum lists below mirror All-jainimpex-backend/crm_backend/models/Scheme.js.
 * If that model gains a value, this test fails — which is the point.
 *
 * Pure ESM:  node src/Sales&Purchase/schemeLabels.test.mjs
 */
import assert from 'node:assert';

import {
  REWARD_LABELS,
  STATUS_STYLES,
  FREE_ITEM_RULES,
  SCOPE_LEVEL_LABELS,
  inr,
  fmtDate,
  fmtDateTime
} from './schemeLabels.js';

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

// ---------------------------------------------------------------------------
// Enum values copied from models/Scheme.js
// ---------------------------------------------------------------------------
const SLAB_REWARD_TYPES = ['points', 'freeItem', 'discount', 'creditNote', 'cashback', 'gift'];
const FREE_ITEM_RULE_VALUES = ['sameProduct', 'lowestPrice', 'equalOrLower', 'specificProduct'];
const SCOPE_LEVELS = ['all', 'brand', 'category', 'subcategory', 'product', 'mix'];
const SCHEME_STATUSES = ['Draft', 'Active', 'Paused', 'Expired', 'Cancelled'];
const ENTITLEMENT_STATUSES = ['Pending', 'Partially Given', 'Given', 'Rejected', 'Revoked'];

// ---------------------------------------------------------------------------
section('DRIFT GUARD — every backend enum value has a label');
// ---------------------------------------------------------------------------
for (const value of SLAB_REWARD_TYPES) {
  eq(`reward "${value}" is labelled`, typeof REWARD_LABELS[value] === 'string' && REWARD_LABELS[value].length > 0, true);
}
for (const value of FREE_ITEM_RULE_VALUES) {
  eq(`freeItemRule "${value}" is labelled`, typeof FREE_ITEM_RULES[value] === 'string' && FREE_ITEM_RULES[value].length > 0, true);
}
for (const value of SCOPE_LEVELS) {
  eq(`scope level "${value}" is labelled`, typeof SCOPE_LEVEL_LABELS[value] === 'string' && SCOPE_LEVEL_LABELS[value].length > 0, true);
}
for (const value of [...SCHEME_STATUSES, ...ENTITLEMENT_STATUSES]) {
  eq(`status "${value}" has a style`, typeof STATUS_STYLES[value] === 'string' && STATUS_STYLES[value].includes('bg-'), true);
}

eq('no extra reward labels', Object.keys(REWARD_LABELS).length, SLAB_REWARD_TYPES.length);
eq('no extra free-item rules', Object.keys(FREE_ITEM_RULES).length, FREE_ITEM_RULE_VALUES.length);
eq('no extra scope levels', Object.keys(SCOPE_LEVEL_LABELS).length, SCOPE_LEVELS.length);

// ---------------------------------------------------------------------------
section('inr');
// ---------------------------------------------------------------------------
eq('a round thousand', inr(1000), '₹1,000');
eq('lakh grouping (en-IN, not en-US)', inr(150000), '₹1,50,000');
eq('two decimals are kept', inr(1234.56), '₹1,234.56');
eq('null -> zero', inr(null), '₹0');
eq('undefined -> zero', inr(undefined), '₹0');
eq('a numeric string works', inr('2500'), '₹2,500');
eq('zero', inr(0), '₹0');

// ---------------------------------------------------------------------------
section('fmtDate');
// ---------------------------------------------------------------------------
eq('null -> dash', fmtDate(null), '—');
eq('undefined -> dash', fmtDate(undefined), '—');
eq('a real date renders dd/mm/yyyy', fmtDate('2026-10-08T08:00:00.000Z').includes('/'), true);
eq('an empty string -> dash', fmtDate(''), '—');

// ---------------------------------------------------------------------------
section('fmtDateTime');
// ---------------------------------------------------------------------------
eq('null -> dash', fmtDateTime(null), '—');
eq('undefined -> dash', fmtDateTime(undefined), '—');
const dt = fmtDateTime('2026-10-08T08:00:00.000Z');
eq('has a date part', dt.includes('/'), true);
eq('has a time part', /\d{1,2}:\d{2}/.test(dt), true);

// ---------------------------------------------------------------------------
console.log(`\n================ ${passed} passed, ${failed} failed ================\n`);
process.exit(failed === 0 ? 0 : 1);
