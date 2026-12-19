/* The board service on this machine, for trying the page against it: node server/dev.js [port]
   The Worker's own code over an SQLite database in memory; open the private build with ?api=http://127.0.0.1:8787 */
const { DatabaseSync } = require('node:sqlite'), fs = require('fs'), http = require('http'), port = +(process.argv[2] || 8787);
const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(__dirname + '/schema.sql', 'utf8'));
const DB = { prepare: function (sql) { const st = db.prepare(sql); let args = []; const api = { bind: function () { args = Array.from(arguments); return api; }, first: async function () { const r = st.all.apply(st, args); return r.length ? r[0] : null; }, all: async function () { return { results: st.all.apply(st, args) }; }, run: async function () { const r = st.run.apply(st, args); return { meta: { changes: Number(r.changes) } }; } }; return api; } };
import('./worker.js').then(function (W) {
  http.createServer(function (q, res) {
    const chunks = []; q.on('data', function (c) { chunks.push(c); }); q.on('end', async function () {
      const body = Buffer.concat(chunks), r = await W.default.fetch(new Request('http://127.0.0.1:' + port + q.url, { method: q.method, headers: q.headers, body: body.length ? body : undefined }), { DB: DB, ADMIN_KEY: 'dev', SALT: 'dev' }, null);
      const h = {}; r.headers.forEach(function (v, k) { h[k] = v; }); res.writeHead(r.status, h); res.end(Buffer.from(await r.arrayBuffer()));
    });
  }).listen(port, '127.0.0.1', function () { console.log('boards at http://127.0.0.1:' + port); });
});
