const PRODUCT_SEARCH_SEPARATORS = /[\s/._-]+/g;

const DEFAULT_PRODUCT_SEARCH_FIELDS = Object.freeze([
  'itemName',
  'productName',
  'name',
  'productCode',
  'code',
  'HSNCode',
  'hsnCode',
  'sku',
  'aliasName',
  'description',
]);

/**
 * Normalize product search text while keeping matching literal.
 * Common visual separators are ignored, so "AB-12/3" matches "ab 12_3".
 */
export const normalizeProductSearchText = (value) => {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) {
    return value.map(normalizeProductSearchText).filter(Boolean).join('');
  }
  if (typeof value === 'object') return '';

  return String(value).toLowerCase().replace(PRODUCT_SEARCH_SEPARATORS, '');
};

const toFieldList = (value) => {
  if (value === null || value === undefined) return [];
  return Array.isArray(value) ? value : [value];
};

const getFieldValue = (product, field) => {
  if (typeof field === 'function') return field(product);
  if (typeof field !== 'string' || !field) return undefined;

  return field.split('.').reduce(
    (value, segment) => (value !== null && value !== undefined ? value[segment] : undefined),
    product
  );
};

const valueMatchesQuery = (value, normalizedQuery) => {
  if (Array.isArray(value)) {
    return value.some((entry) => valueMatchesQuery(entry, normalizedQuery));
  }

  return normalizeProductSearchText(value).includes(normalizedQuery);
};

/**
 * Match a product against a case-insensitive literal substring query.
 *
 * The third argument may be a field/path array, a single field/path, or an
 * options object with `fields` (replaces defaults) and `extraFields` (extends
 * defaults). Dotted paths and selector functions are supported for explicit
 * nested profiles such as brand/category labels.
 */
export const matchesProductSearch = (product, query, fieldsOrOptions) => {
  const normalizedQuery = normalizeProductSearchText(query);
  if (!normalizedQuery) return true;
  if (!product || typeof product !== 'object') return false;

  let fields = DEFAULT_PRODUCT_SEARCH_FIELDS;
  let extraFields = [];

  if (Array.isArray(fieldsOrOptions) || typeof fieldsOrOptions === 'string' || typeof fieldsOrOptions === 'function') {
    fields = toFieldList(fieldsOrOptions);
  } else if (fieldsOrOptions && typeof fieldsOrOptions === 'object') {
    if (Object.prototype.hasOwnProperty.call(fieldsOrOptions, 'fields')) {
      fields = toFieldList(fieldsOrOptions.fields);
    }
    extraFields = toFieldList(fieldsOrOptions.extraFields);
  }

  return [...fields, ...extraFields].some((field) =>
    valueMatchesQuery(getFieldValue(product, field), normalizedQuery)
  );
};
