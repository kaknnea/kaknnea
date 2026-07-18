const fs = require('fs');
const path = require('path');

function walk(dir, filelist = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(full, filelist);
    } else if (full.endsWith('.ts') || full.endsWith('.html')) {
      // Ignore unit test files, as they often contain placeholder test values.
      if (full.endsWith('.spec.ts') || full.endsWith('.test.ts')) continue;
      filelist.push(full);
    }
  }
  return filelist;
}

function findKeys() {
  const files = walk(path.join(__dirname, '../src/app'));
  const keySet = new Set();
  const usage = {};
  const regex = /(?:\bthis\.i18n\.t|(?<![\w$])t)\(\s*['"]([^'"]+)['"]\s*\)/g;
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = regex.exec(content)) !== null) {
      const key = m[1];
      keySet.add(key);
      usage[key] = usage[key] || new Set();
      usage[key].add(file.replace(path.join(__dirname, '..') + '/', ''));
    }
  }
  return { keys: [...keySet].sort(), usage };
}

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const { keys, usage } = findKeys();
const en = loadJson(path.join(__dirname, '../src/assets/i18n/en.json'));
const km = loadJson(path.join(__dirname, '../src/assets/i18n/km.json'));

const missingEn = keys.filter((k) => !(k in en));
const missingKm = keys.filter((k) => !(k in km));

// Find keys where km translation is identical to en translation, indicating a likely untranslated string.
const likelyUntranslated = keys.filter((k) => {
  if (!(k in en) || !(k in km)) return false;
  const enValue = en[k];
  const kmValue = km[k];
  if (enValue !== kmValue) return false;

  // Some keys are intentionally the same (placeholders, IDs, test values, etc.)
  const ignoredKeys = new Set([
    'anna',
    'customers.form.placeholder.phone',
    'purchases.grn.table.num',
    'purchases.po.table.num',
    'purchases.rfq.table.num',
    'thermal',
    'truetype'
  ]);
  if (ignoredKeys.has(k)) return false;

  // Skip obvious non-translatable values like API URLs, codes, or IDs.
  if (/^\/?api\//i.test(enValue)) return false;
  if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(enValue)) return false;
  if (/^[0-9+ ]+$/.test(enValue)) return false;
  if (/^[0-9]+(-[0-9]+)*$/.test(enValue)) return false;
  if (/^[A-Z0-9_\-]+$/.test(enValue)) return false;
  if (enValue === '?') return false;
  return true;
});

console.log('Total keys found:', keys.length);
console.log('Missing in en.json:', missingEn.length);
console.log('Missing in km.json:', missingKm.length);
console.log('Likely untranslated (km === en):', likelyUntranslated.length);

if (missingEn.length > 0) {
  console.log('--- Missing in en.json ---');
  console.log(missingEn.join('\n'));
}
if (missingKm.length > 0) {
  console.log('--- Missing in km.json ---');
  console.log(missingKm.join('\n'));
}
if (likelyUntranslated.length > 0) {
  console.log('--- Likely untranslated (km === en) ---');
  console.log(likelyUntranslated.join('\n'));
}

// Write a report file linking keys to file usage
const reportDir = path.join(__dirname, '../reports');
if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  totalKeys: keys.length,
  missingEn: missingEn.length,
  missingKm: missingKm.length,
  likelyUntranslated: likelyUntranslated.length,
  missingEnKeys: missingEn,
  missingKmKeys: missingKm,
  likelyUntranslatedKeys: likelyUntranslated,
  usage: Object.fromEntries(
    Object.entries(usage).map(([k, set]) => [k, [...set].sort()])
  )
};

fs.writeFileSync(path.join(reportDir, 'i18n-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log('Wrote report to reports/i18n-report.json');

// Also write a plain-text list of likely untranslated keys for quick reference.
if (likelyUntranslated.length > 0) {
  fs.writeFileSync(
    path.join(reportDir, 'i18n-untranslated.txt'),
    likelyUntranslated.join('\n') + '\n',
    'utf8'
  );
  console.log('Wrote report to reports/i18n-untranslated.txt');
}
