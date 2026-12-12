import http from 'node:http';
import {createHmac, randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';

const origin = 'https://hanxiaochi.github.io';
const day = 86400000;
export function feedbackServer(filename) {
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS feedback(id TEXT PRIMARY KEY, at INTEGER NOT NULL, message TEXT NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS trial_counts(day TEXT, action TEXT, total INTEGER NOT NULL, PRIMARY KEY(day, action))');
  const actions = new Set(['visit','procurement','supervision','import','worksheet','submit','complete']);
  const increment = db.prepare('INSERT INTO trial_counts VALUES(?,?,1) ON CONFLICT(day,action) DO UPDATE SET total=total+1 WHERE total<100000');
  const key = randomBytes(32);
  const recent = new Map();
  function clean(now) {
    db.prepare('DELETE FROM trial_counts WHERE day < ?').run(new Date(now - 30 * day).toISOString().slice(0,10));
    db.prepare('DELETE FROM feedback WHERE at < ?').run(now - 30 * day);
    for (const [id, at] of recent) if (at <= now - 60000) recent.delete(id);
  }
  clean(Date.now());
  const timer = setInterval(() => clean(Date.now()), 60000).unref();
  const server = http.createServer({requestTimeout:10000, headersTimeout:10000}, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Vary', 'Origin');
    const reply = (status, body = {}) => {
      res.writeHead(status, {'Content-Type':'application/json; charset=utf-8'});
      res.end(JSON.stringify(body));
    };
    if (req.url !== '/public/trial-feedback') return reply(404);
    if (req.headers.origin !== origin) return reply(403);
    res.setHeader('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return reply(204);
    }
    if (req.method !== 'POST') return reply(405);
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply(415);
    try {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 8192) return reply(413);
        chunks.push(chunk);
      }
      let data;
      try { data = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return reply(400); }
      if (data && Object.keys(data).length === 1 && actions.has(data.action)) {
        const now = Date.now();
        const source = req.headers['x-feedback-client'] || req.socket.remoteAddress || '';
        const bucket = data.action + ':' + createHmac('sha256',key).update(source).digest('hex');
        if (recent.get(bucket) > now - 60000 || recent.size >= 50000) return reply(429);
        increment.run(new Date(now).toISOString().slice(0,10), data.action);
        recent.set(bucket, now);
        return reply(204);
      }
      if (!data || Object.keys(data).length !== 2 || typeof data.id !== 'string' ||
          !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(data.id) ||
          typeof data.message !== 'string' || !data.message.trim() || data.message.length > 800) return reply(400);
      const message = data.message.trim();
      const now = Date.now();
      clean(now);
      const prior = db.prepare('SELECT message FROM feedback WHERE id=?').get(data.id);
      if (prior) return prior.message === message ? reply(200, {receipt:data.id}) : reply(409);
      // The gateway overwrites this header. No network identifier is written to SQLite.
      const client = createHmac('sha256', key).update(req.headers['x-feedback-client'] || req.socket.remoteAddress || '').digest('hex');
      if (recent.has(client) || db.prepare('SELECT count(*) AS n FROM feedback WHERE at >= ?').get(now-day).n >= 100) return reply(429);
      db.prepare('INSERT INTO feedback VALUES (?,?,?)').run(data.id, now, message);
      recent.set(client, now);
      return reply(201, {receipt:data.id});
    } catch { if (!res.headersSent) reply(503); }
  });
  server.on('close', () => {clearInterval(timer); db.close();});
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  feedbackServer(process.env.FEEDBACK_DB || '/data/feedback.sqlite').listen(4190,'0.0.0.0');
}
