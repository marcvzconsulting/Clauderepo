// Paden voor de tests: de app staat in ../app (relatief aan budgettool/tests), uitvoer in ./out of $BT_OUT
const path = require('path'), fs = require('fs');
const APP = path.resolve(__dirname, '../../app');
const INDEX = path.join(APP, 'index.html');
const OUT = process.env.BT_OUT || path.resolve(__dirname, '../out');
const out = name => { const d = path.join(OUT, name || ''); fs.mkdirSync(d, { recursive: true }); return d; };
const url = (hash = '') => 'file://' + INDEX + hash;
module.exports = { APP, INDEX, OUT, out, url };
