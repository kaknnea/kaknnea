const fs = require('fs');
const path = require('path');

const requiredKeys = [
  // core nav labels that must display in Khmer for sanity
  'nav.item.sales-pos.label',
  'nav.item.sales-transactions.label',
  'nav.item.purchasing-orders.label',
  'nav.item.purchasing-grn.label',
  'nav.item.purchasing-returns.label',
  'nav.item.catalog-modifiers.label',
  'nav.item.catalog-bundles.label',
  'nav.item.admin-settings.label',
  'nav.item.admin-company.label',
  'nav.item.admin-payment-methods.label',
  'nav.item.admin-currencies.label',
  'nav.item.admin-units.label',
  'nav.item.admin-printers.label',
  'nav.item.admin-users.label',
  'nav.item.operations-shifts.label',
  'nav.item.operations-branches.label',
  'nav.item.operations-tables.label'
];

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const kh = loadJson(path.join(__dirname, '../src/assets/i18n/nav.kh.json'));

let ok = true;
for (const key of requiredKeys) {
  if (!(key in kh)) {
    console.error(`Missing nav translation key: ${key}`);
    ok = false;
  }
}

if (!ok) {
  process.exitCode = 1;
  console.error('Nav translation sanity check failed. Please add missing keys to nav.kh.json.');
} else {
  console.log('Nav translation sanity check passed (all required keys present).');
}
