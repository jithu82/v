const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pool, initDb, ensureDb } = require('./db');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_SECRET = process.env.SESSION_SECRET || 'our-secret-classroom-ribbons-2026';

const PASSWORDS = {
  ilovehermore: 'writer',
  helovesmemore: 'reader'
};

const VALID_THEMES = new Set([
  'minecraft',
  'movies',
  'music',
  'medical_students',
  'couples',
  'girl_energy',
  'living_together',
  'marriage',
  'family_with_kids',
  'intimacy'
]);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

function signToken(role) {
  const payload = Buffer.from(JSON.stringify({ role, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (data.role === 'writer' || data.role === 'reader') return data.role;
    return null;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const cookies = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      cookies[k] = decodeURIComponent(v);
    }
  }
  return cookies;
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(body);
}

function readBody(req) {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return Promise.resolve(req.body ? JSON.parse(req.body) : {});
      } catch {
        return Promise.reject(new Error('Invalid JSON'));
      }
    }
    return Promise.resolve(req.body || {});
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Payload too large'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function getAuthRole(req) {
  const cookies = parseCookies(req);
  return verifyToken(cookies.love_session);
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const fullPath = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }
  fs.readFile(fullPath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    const ext = path.extname(fullPath).toLowerCase();
    const headers = { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' };
    if (ext === '.html' || ext === '.css' || ext === '.js') {
      headers['Cache-Control'] = 'no-cache';
    }
    res.writeHead(200, headers);
    res.end(content);
  });
}

function parseOpenAtMs(dateLabel) {
  if (!dateLabel || typeof dateLabel !== 'string') return null;
  const trimmed = dateLabel.trim();
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) return null;
  const ms = Date.parse(trimmed);
  return Number.isFinite(ms) ? ms : null;
}

function mapLetterRow(row, role = 'writer') {
  const openAtMs = parseOpenAtMs(row.date_label);
  const locked = openAtMs !== null && openAtMs > Date.now();
  return {
    id: row.id,
    title: row.title,
    body: locked && role !== 'writer' ? '' : row.body,
    theme: row.theme,
    dateLabel: row.date_label,
    locked,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;

  if (!pathname.startsWith('/api/')) {
    return serveStatic(req, res, pathname);
  }

  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
  const secureAttr = isHttps ? '; Secure' : '';

  try {
    if (process.env.VERCEL && !process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
      return sendJson(res, 500, {
        error: 'Database not configured. Add DATABASE_URL in Vercel Environment Variables.'
      });
    }

    await ensureDb();

    if (req.method === 'POST' && pathname === '/api/login') {
      const body = await readBody(req);
      const pw = typeof body.password === 'string' ? body.password.trim() : '';
      const role = PASSWORDS[pw];
      if (!role) {
        return sendJson(res, 401, { error: 'That secret word doesn’t match ours.' });
      }
      const token = signToken(role);
      return sendJson(
        res,
        200,
        { role },
        { 'Set-Cookie': `love_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=2592000` }
      );
    }

    if (req.method === 'POST' && pathname === '/api/logout') {
      return sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `love_session=; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=0` }
      );
    }

    const role = getAuthRole(req);
    if (!role) {
      return sendJson(res, 401, { error: 'Please enter the secret word first.' });
    }

    if (req.method === 'GET' && pathname === '/api/me') {
      return sendJson(res, 200, { authenticated: true, role });
    }

    // Letters
    if (req.method === 'GET' && pathname === '/api/letters') {
      const { rows } = await pool.query('SELECT * FROM letters ORDER BY created_at DESC');
      return sendJson(res, 200, { letters: rows.map((r) => mapLetterRow(r, role)) });
    }

    if (req.method === 'POST' && pathname === '/api/letters') {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can write letters here.' });
      const body = await readBody(req);
      const title = String(body.title || '').trim();
      const text = String(body.body || '').trim();
      const rawTheme = String(body.theme || 'couples').trim();
      const theme = VALID_THEMES.has(rawTheme) ? rawTheme : 'couples';
      const dateLabel = String(body.dateLabel || '').trim();
      if (!title || !text) {
        return sendJson(res, 400, { error: 'Please add both a title and a letter.' });
      }
      const id = 'letter-' + crypto.randomUUID().slice(0, 8);
      const { rows } = await pool.query(
        'INSERT INTO letters (id, title, body, theme, date_label) VALUES ($1, $2, $3, $4, $5) RETURNING *',
        [id, title, text, theme, dateLabel]
      );
      return sendJson(res, 201, { letter: mapLetterRow(rows[0], role) });
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/letters/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can edit letters here.' });
      const id = pathname.slice('/api/letters/'.length);
      const body = await readBody(req);
      const { rows: existing } = await pool.query('SELECT * FROM letters WHERE id = $1', [id]);
      if (existing.length === 0) return sendJson(res, 404, { error: 'Letter not found.' });
      const cur = existing[0];
      const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : cur.title;
      const text = typeof body.body === 'string' && body.body.trim() ? body.body.trim() : cur.body;
      const theme =
        typeof body.theme === 'string' && VALID_THEMES.has(body.theme.trim())
          ? body.theme.trim()
          : cur.theme;
      const dateLabel =
        typeof body.dateLabel === 'string' ? body.dateLabel.trim() : cur.date_label;

      const { rows } = await pool.query(
        'UPDATE letters SET title=$1, body=$2, theme=$3, date_label=$4, updated_at=NOW() WHERE id=$5 RETURNING *',
        [title, text, theme, dateLabel, id]
      );
      return sendJson(res, 200, { letter: mapLetterRow(rows[0], role) });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/letters/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can delete letters here.' });
      const id = pathname.slice('/api/letters/'.length);
      await pool.query('DELETE FROM letters WHERE id = $1', [id]);
      return sendJson(res, 200, { ok: true });
    }

    // 1000 Reasons
    if (req.method === 'GET' && pathname === '/api/reasons') {
      const { rows } = await pool.query(
        'SELECT id, text, rank, liked_by_writer, liked_by_reader, created_at FROM reasons ORDER BY rank ASC, created_at ASC'
      );
      return sendJson(res, 200, { reasons: rows });
    }

    if (req.method === 'POST' && pathname.startsWith('/api/reasons/') && pathname.endsWith('/like')) {
      const id = pathname.slice('/api/reasons/'.length, -'/like'.length);
      const col = role === 'writer' ? 'liked_by_writer' : 'liked_by_reader';
      const { rows } = await pool.query(
        `UPDATE reasons SET ${col} = NOT ${col} WHERE id = $1 RETURNING id, text, rank, liked_by_writer, liked_by_reader, created_at`,
        [id]
      );
      if (rows.length === 0) return sendJson(res, 404, { error: 'Reason not found.' });
      return sendJson(res, 200, { reason: rows[0] });
    }

    if (req.method === 'POST' && pathname === '/api/reasons') {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can add reasons here.' });
      const body = await readBody(req);
      const text = String(body.text || '').trim();
      if (!text) return sendJson(res, 400, { error: 'Please write a reason.' });

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM reasons');
        const total = countRows[0].cnt;
        const parsedRank = Number.parseInt(body.rank, 10);
        const targetRank = Number.isFinite(parsedRank)
          ? Math.max(1, Math.min(total + 1, parsedRank))
          : total + 1;

        await client.query('UPDATE reasons SET rank = rank + 1 WHERE rank >= $1', [targetRank]);
        const id = 'r-' + crypto.randomUUID().slice(0, 8);
        const { rows } = await client.query(
          'INSERT INTO reasons (id, text, rank) VALUES ($1, $2, $3) RETURNING id, text, rank, liked_by_writer, liked_by_reader, created_at',
          [id, text, targetRank]
        );
        await client.query('COMMIT');
        return sendJson(res, 201, { reason: rows[0] });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/reasons/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can edit reasons here.' });
      const id = pathname.slice('/api/reasons/'.length);
      const body = await readBody(req);
      const text = String(body.text || '').trim();
      if (!text) return sendJson(res, 400, { error: 'Please write a reason.' });

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows: existing } = await client.query('SELECT id, rank FROM reasons WHERE id = $1', [id]);
        if (existing.length === 0) {
          await client.query('ROLLBACK');
          return sendJson(res, 404, { error: 'Reason not found.' });
        }
        const oldRank = existing[0].rank;
        const { rows: countRows } = await client.query('SELECT COUNT(*)::int AS cnt FROM reasons');
        const total = countRows[0].cnt;
        const parsedRank = Number.parseInt(body.rank, 10);
        const newRank = Number.isFinite(parsedRank)
          ? Math.max(1, Math.min(total, parsedRank))
          : oldRank;

        if (newRank < oldRank) {
          await client.query(
            'UPDATE reasons SET rank = rank + 1 WHERE rank >= $1 AND rank < $2 AND id <> $3',
            [newRank, oldRank, id]
          );
        } else if (newRank > oldRank) {
          await client.query(
            'UPDATE reasons SET rank = rank - 1 WHERE rank > $1 AND rank <= $2 AND id <> $3',
            [oldRank, newRank, id]
          );
        }

        const { rows } = await client.query(
          'UPDATE reasons SET text = $1, rank = $2 WHERE id = $3 RETURNING id, text, rank, liked_by_writer, liked_by_reader, created_at',
          [text, newRank, id]
        );
        await client.query('COMMIT');
        return sendJson(res, 200, { reason: rows[0] });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/reasons/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can remove reasons here.' });
      const id = pathname.slice('/api/reasons/'.length);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const { rows } = await client.query('DELETE FROM reasons WHERE id = $1 RETURNING rank', [id]);
        if (rows.length > 0 && rows[0].rank != null) {
          await client.query('UPDATE reasons SET rank = rank - 1 WHERE rank > $1', [rows[0].rank]);
        }
        await client.query('COMMIT');
        return sendJson(res, 200, { ok: true });
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    // Pinned little note in Favourite Things
    if (req.method === 'GET' && pathname === '/api/reasons-note') {
      const { rows } = await pool.query('SELECT content FROM app_notes WHERE key = $1', ['reasons_pin']);
      return sendJson(res, 200, { content: rows[0]?.content || '' });
    }

    if (req.method === 'PUT' && pathname === '/api/reasons-note') {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can edit this note.' });
      const body = await readBody(req);
      const content = String(body.content || '').trim();
      if (!content) return sendJson(res, 400, { error: 'Note cannot be empty.' });
      const { rows } = await pool.query(
        'INSERT INTO app_notes (key, content, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW() RETURNING content',
        ['reasons_pin', content]
      );
      return sendJson(res, 200, { content: rows[0].content });
    }

    // If you ever wonder
    if (req.method === 'GET' && pathname === '/api/wonders') {
      const { rows } = await pool.query('SELECT id, question, answer, created_at FROM wonders ORDER BY created_at DESC');
      return sendJson(res, 200, { wonders: rows });
    }

    if (req.method === 'POST' && pathname === '/api/wonders') {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can add notes here.' });
      const body = await readBody(req);
      const question = String(body.question || '').trim();
      const answer = String(body.answer || '').trim();
      if (!question || !answer) return sendJson(res, 400, { error: 'Please fill in both parts.' });
      const id = 'w-' + crypto.randomUUID().slice(0, 8);
      const { rows } = await pool.query(
        'INSERT INTO wonders (id, question, answer) VALUES ($1, $2, $3) RETURNING id, question, answer, created_at',
        [id, question, answer]
      );
      return sendJson(res, 201, { wonder: rows[0] });
    }

    if (req.method === 'PUT' && pathname.startsWith('/api/wonders/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can edit notes here.' });
      const id = pathname.slice('/api/wonders/'.length);
      const body = await readBody(req);
      const question = String(body.question || '').trim();
      const answer = String(body.answer || '').trim();
      if (!question || !answer) return sendJson(res, 400, { error: 'Please fill in both parts.' });
      const { rows } = await pool.query(
        'UPDATE wonders SET question = $1, answer = $2 WHERE id = $3 RETURNING id, question, answer, created_at',
        [question, answer, id]
      );
      if (rows.length === 0) return sendJson(res, 404, { error: 'Note not found.' });
      return sendJson(res, 200, { wonder: rows[0] });
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/wonders/')) {
      if (role !== 'writer') return sendJson(res, 403, { error: 'Only he can remove notes here.' });
      const id = pathname.slice('/api/wonders/'.length);
      await pool.query('DELETE FROM wonders WHERE id = $1', [id]);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJson(res, 400, { error: err.message || 'Bad request' });
  }
}

if (require.main === module) {
  const server = http.createServer(handleRequest);
  initDb()
    .then(() => {
      server.listen(PORT, () => {
        console.log(`Our Little Letters running at http://localhost:${PORT} (PostgreSQL connected)`);
      });
    })
    .catch((err) => {
      console.error('Failed to initialize PostgreSQL:', err);
      process.exit(1);
    });
}

module.exports = { handleRequest };
