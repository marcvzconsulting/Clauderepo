// Laat testbrowsers de webfonts (Carlito, Selawik), ExcelJS en PptxGenJS uit node_modules halen in plaats van jsdelivr
const fs = require('fs'), path = require('path');
const pkgDir = p => path.dirname(require.resolve(p + '/package.json'));
const XLS = require.resolve('exceljs/dist/exceljs.min.js');
const PPTX = require.resolve('pptxgenjs/dist/pptxgen.bundle.js');
module.exports = async ctx => {
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/exceljs@4\.4\.0\/dist\/exceljs\.min\.js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(XLS) }));
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/pptxgenjs@3\.12\.0\/dist\/pptxgen\.bundle\.js/, r => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(PPTX) }));
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/@fontsource\/(carlito|selawik)@[^/]+\/files\/([^/?]+)$/, r => {
    const m = /@fontsource\/(carlito|selawik)@[^/]+\/files\/([^/?]+)$/.exec(r.request().url());
    const f = path.join(pkgDir('@fontsource/' + m[1]), 'files', path.basename(m[2]));
    if (fs.existsSync(f)) r.fulfill({ status: 200, contentType: 'font/woff2', body: fs.readFileSync(f) }); else r.abort();
  });
};
// fontconfig wijst "Segoe UI" in deze container naar Inter; voor realistische screenshots gebruiken we Selawik (maatvast aan Segoe UI)
module.exports.segoe = async t => t.addInitScript(() => {
  document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root{--num:Selawik,sans-serif !important}'; document.head.appendChild(s); });
});
