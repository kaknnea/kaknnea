const fs = require('fs');
const path = require('path');

function walk(dir, filelist = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      walk(full, filelist);
    } else if (full.endsWith('.ts') || full.endsWith('.html')) {
      filelist.push(full);
    }
  }
  return filelist;
}

function findKeys() {
  const files = walk(path.join(__dirname, '../src/app'));
  const keySet = new Set();
  const regex = /t\(\s*['\"]([^'\"]+)['\"]\s*\)/g;
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = regex.exec(content)) !== null) {
      keySet.add(m[1]);
    }
  }
  return [...keySet].sort();
}

function loadJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const keys = findKeys();
const en = loadJson(path.join(__dirname, '../src/assets/i18n/en.json'));
const km = loadJson(path.join(__dirname, '../src/assets/i18n/km.json'));

const missingEn = keys.filter((k) => !(k in en));
const missingKm = keys.filter((k) => !(k in km));

console.log('Total keys found:', keys.length);
console.log('Missing in en.json:', missingEn.length);
console.log('Missing in km.json:', missingKm.length);
if (missingEn.length > 0) {
  console.log('--- Missing in en.json ---');
  console.log(missingEn.join('\n'));
}
if (missingKm.length > 0) {
  console.log('--- Missing in km.json ---');
  console.log(missingKm.join('\n'));
}
