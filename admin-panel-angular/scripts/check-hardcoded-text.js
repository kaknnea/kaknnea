const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '../src/app');
const reportDir = path.join(__dirname, '../reports');

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if ((full.endsWith('.ts') || full.endsWith('.html')) && !full.endsWith('.spec.ts')) {
      files.push(full);
    }
  }
  return files;
}

function lineNumber(content, index) {
  return content.slice(0, index).split(/\r?\n/).length;
}

function stripNoise(value) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

function isIgnorable(value) {
  if (!value || value.length < 2) return true;
  if (!/[A-Za-z]/.test(value)) return true;
  if (/^[A-Z0-9_/#%+.\- ]+$/.test(value)) return true;
  if (/^\{\{.*\}\}$/.test(value)) return true;
  if (/^(GET|POST|PUT|PATCH|DELETE|OK|ID|SKU|POS|PDF|KHR|USD|A4|QR|VAT)$/i.test(value)) return true;
  if (/^(KAKNNEA|SYSTEM|K)$/i.test(value)) return true;
  return false;
}

function templateSegments(file, content) {
  if (file.endsWith('.html')) return [{ offset: 0, content }];
  const segments = [];
  const template = /template\s*:\s*`([\s\S]*?)`/g;
  let match;
  while ((match = template.exec(content)) !== null) {
    segments.push({ offset: match.index + match[0].indexOf(match[1]), content: match[1] });
  }
  return segments;
}

const hits = [];
for (const file of walk(root)) {
  const content = fs.readFileSync(file, 'utf8');
  const textNode = />\s*([^<>{}\n][^<>{}\n]{1,120}?)\s*</g;
  const attr = /\b(?:placeholder|title|aria-label|alt)=["']([^"']*[A-Za-z][^"']*)["']/g;

  for (const segment of templateSegments(file, content)) {
    for (const regex of [textNode, attr]) {
      regex.lastIndex = 0;
      let match;
      while ((match = regex.exec(segment.content)) !== null) {
        const text = stripNoise(match[1]);
        if (isIgnorable(text)) continue;
        if (text.includes('{{') || text.includes('t(')) continue;
        hits.push({
          file: file.replace(path.join(__dirname, '..') + path.sep, ''),
          line: lineNumber(content, segment.offset + match.index),
          text
        });
      }
    }
  }
}

hits.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.text.localeCompare(b.text));

if (!fs.existsSync(reportDir)) fs.mkdirSync(reportDir, { recursive: true });
fs.writeFileSync(
  path.join(reportDir, 'i18n-hardcoded-text.json'),
  JSON.stringify({ generatedAt: new Date().toISOString(), count: hits.length, hits }, null, 2),
  'utf8'
);

console.log(`Hardcoded visible text candidates: ${hits.length}`);
console.log('Wrote report to reports/i18n-hardcoded-text.json');
for (const hit of hits.slice(0, 50)) {
  console.log(`${hit.file}:${hit.line} ${hit.text}`);
}
