// Prints content/nda2-guide/guide.html to the PDF buyers download.
// Needs Playwright with Chromium (not a dependency of the site):  node scripts/nda2-guide/pdf.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const dir = path.join(__dirname, '..', '..', 'content', 'nda2-guide');
const css = fs.readFileSync(path.join(dir, 'guide.css'), 'utf8');
const body = fs.readFileSync(path.join(dir, 'guide.html'), 'utf8');
const out = path.join(dir, 'SSB-Arena-NDA-2-2027-Class-11-Plan.pdf');

const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>NDA 2 2027 · 280-Day Plan for Class 11 · SSB Arena</title>
<style>${css} body{margin:0}</style></head>
<body><div class="g2"><div class="g2-wm"></div><div class="g2-wm-corner">SSB ARENA</div>${body}</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(doc, { waitUntil: 'load' });
  await page.emulateMedia({ media: 'print' });
  await page.pdf({
    path: out,
    format: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;font:9px Arial;color:#64748b;padding:0 12mm;display:flex;justify-content:space-between">' +
      '<span><b style="color:#d97706">SSB ARENA</b> · NDA 2 2027 · 280-Day Plan for Class 11</span>' +
      '<span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    margin: { top: '12mm', bottom: '16mm', left: '12mm', right: '12mm' },
  });
  await browser.close();
  console.log('wrote', out, fs.statSync(out).size, 'bytes');
})();
