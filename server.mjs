import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { readFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const root = fileURLToPath(new URL('.', import.meta.url));
const origin = new URL(process.env.BOX_ORIGIN || 'http://localhost:8787');
const local = ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname);
if (origin.protocol !== 'https:' && !(local && origin.protocol === 'http:')) {
  throw new Error('BOX_ORIGIN must use HTTPS outside localhost.');
}
const secret = process.env.BOX_SECRET || '';
if (!/^[a-f\d]{64}$/i.test(secret)) throw new Error('BOX_SECRET must contain 32 random bytes in hex.');
const master = Buffer.from(secret, 'hex');
const signingKey = createHmac('sha256', master).update('iroha-box links v1').digest();
const photoKey = createHmac('sha256', master).update('iroha-box photos v1').digest();
const dataDir = resolve(process.env.BOX_DATA_DIR || '.box-data');
process.umask(0o077);
mkdirSync(dataDir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(resolve(dataDir, 'box.sqlite'), { timeout: 5000 });
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA secure_delete = ON;
  CREATE TABLE IF NOT EXISTS owners (
    id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, password TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS invites (
    digest TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, expires INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS sessions (
    digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES owners(id), expires INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, owner TEXT NOT NULL REFERENCES owners(id),
    title TEXT NOT NULL, expires INTEGER NOT NULL, created INTEGER NOT NULL,
    iv BLOB NOT NULL, tag BLOB NOT NULL, photo BLOB NOT NULL
  ) STRICT;
  CREATE INDEX IF NOT EXISTS photo_owner ON photos(owner, created);
  CREATE INDEX IF NOT EXISTS photo_expiry ON photos(expires);
  CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires);
`);

const day = 24 * 60 * 60 * 1000;
const maxPhoto = 2 * 1024 * 1024;
const shareLimit = 30;
const derive = promisify(scrypt);
const dummySalt = randomBytes(16).toString('hex');
const dummyHash = randomBytes(32);
const hash = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(24).toString('base64url');
const validToken = value => typeof value === 'string' && /^[\w-]{32}$/.test(value);
const shareToken = id => createHmac('sha256', signingKey).update(id).digest('base64url').slice(0, 32);
const shareUrl = id => new URL('/s/' + shareToken(id), origin).href;
const sql = query => db.prepare(query);
const getOwner = sql('SELECT * FROM owners WHERE email = ?');
const getSession = sql('SELECT owners.id, owners.email FROM sessions JOIN owners ON owners.id = sessions.owner WHERE digest = ? AND expires > ?');
const readShare = sql('SELECT id, title, expires FROM photos WHERE digest = ? AND expires > ?');
const readPhoto = sql('SELECT id, iv, tag, photo FROM photos WHERE digest = ? AND expires > ?');

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function emailAddress(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email)) {
    throw new RequestError(400, 'メールアドレスを確認してください。');
  }
  return email;
}

function passwordInput(value) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) {
    throw new RequestError(400, 'パスワードは12〜128文字で入力してください。');
  }
  return value;
}

function passwordHash(password, salt) {
  return derive(password, salt, 32, { N: 65536, r: 8, p: 1, maxmem: 80 * 1024 * 1024 });
}

function invite(email) {
  if (getOwner.get(email)) throw new Error('This account is already active.');
  const code = token();
  sql('INSERT INTO invites VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET digest = excluded.digest, expires = excluded.expires')
    .run(hash(code), email, Date.now() + 3 * day);
  process.stdout.write(code + '\n');
}

function purgeExpired() {
  const now = Date.now();
  sql('DELETE FROM invites WHERE expires <= ?').run(now);
  sql('DELETE FROM sessions WHERE expires <= ?').run(now);
  sql('DELETE FROM photos WHERE expires <= ?').run(now);
}

if (process.argv[2] === 'invite') {
  invite(emailAddress(process.argv[3]));
  db.close();
} else {
  start();
}

function encryptPhoto(id, bytes) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', photoKey, iv);
  cipher.setAAD(Buffer.from(id));
  const photo = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return { iv, photo, tag: cipher.getAuthTag() };
}

function decryptPhoto(row) {
  const cipher = createDecipheriv('aes-256-gcm', photoKey, row.iv);
  cipher.setAAD(Buffer.from(row.id));
  cipher.setAuthTag(row.tag);
  return Buffer.concat([cipher.update(row.photo), cipher.final()]);
}

const cookieName = origin.protocol === 'https:' ? '__Host-iroha_session' : 'iroha_dev_session';
function sessionCookie(req) {
  const value = (req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  return validToken(value) ? value : null;
}

function setCookie(res, value, duration) {
  const secure = origin.protocol === 'https:' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${duration}${secure}`);
}

function createSession(req, res, owner) {
  const previous = sessionCookie(req);
  if (previous) sql('DELETE FROM sessions WHERE digest = ?').run(hash(previous));
  const secret = token();
  sql('INSERT INTO sessions VALUES (?, ?, ?)').run(hash(secret), owner.id, Date.now() + day);
  setCookie(res, secret, day / 1000);
  return json(res, 200, { id: owner.id, email: owner.email });
}

function signedIn(req) {
  const session = sessionCookie(req);
  return session ? getSession.get(hash(session), Date.now()) : undefined;
}

function requireAccount(req) {
  const owner = signedIn(req);
  if (!owner || req.headers['x-iroha-account'] !== owner.id) {
    throw new RequestError(401, 'アカウントが切り替わりました。ページを再読み込みしてください。');
  }
  return owner;
}

const authAttempts = new Map();
let activeAuthentications = 0;
async function authenticate(req, res, action) {
  if (activeAuthentications >= 2) throw new RequestError(429, '少し待ってからお試しください。');
  const data = await readJson(req, 4096);
  const email = emailAddress(data.email);
  const password = passwordInput(data.password);
  const now = Date.now();
  for (const [key, count] of authAttempts) if (count.until < now) authAttempts.delete(key);
  if (authAttempts.size >= 2000 && !authAttempts.has(email)) throw new RequestError(429, '少し待ってからお試しください。');
  const attempts = authAttempts.get(email) || { count: 0, until: now + 5 * 60_000 };
  if (attempts.count >= 8 || activeAuthentications >= 2) throw new RequestError(429, '少し待ってからお試しください。');
  attempts.count++;
  authAttempts.set(email, attempts);
  activeAuthentications++;
  try {
    const owner = await action(data, email, password);
    authAttempts.delete(email);
    return createSession(req, res, owner);
  } finally {
    activeAuthentications--;
  }
}

async function login(_data, email, password) {
  const owner = getOwner.get(email);
  const candidate = await passwordHash(password, owner?.salt || dummySalt);
  if (!timingSafeEqual(candidate, owner ? Buffer.from(owner.password, 'hex') : dummyHash) || !owner) {
    throw new RequestError(401, 'メールアドレスまたはパスワードを確認してください。');
  }
  return owner;
}

async function activate(data, email, password) {
  const invalid = () => new RequestError(400, '招待コードとメールアドレスを確認してください。');
  if (!validToken(data.code)) throw invalid();
  const digest = hash(data.code);
  if (!sql('SELECT 1 FROM invites WHERE digest = ? AND email = ? AND expires > ?').get(digest, email, Date.now())) throw invalid();
  const salt = randomBytes(16).toString('hex');
  const digestPassword = (await passwordHash(password, salt)).toString('hex');
  const owner = { id: randomUUID(), email };
  db.exec('BEGIN IMMEDIATE');
  try {
    const deleted = sql('DELETE FROM invites WHERE digest = ? AND email = ? AND expires > ?').run(digest, email, Date.now());
    if (!deleted.changes || getOwner.get(email)) throw invalid();
    sql('INSERT INTO owners VALUES (?, ?, ?, ?)').run(owner.id, email, salt, digestPassword);
    db.exec('COMMIT');
    return owner;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

async function readBody(req, limit) {
  if (Number(req.headers['content-length']) > limit) throw new RequestError(413, 'データが大きすぎます。');
  const chunks = [];
  let length = 0;
  // Preserve the response socket when rejecting an oversized streamed request.
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    length += chunk.length;
    if (length > limit) {
      req.resume();
      throw new RequestError(413, 'データが大きすぎます。');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

async function readJson(req, limit) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new RequestError(415, 'リクエスト形式が正しくありません。');
  }
  const body = await readBody(req, limit);
  try {
    const value = JSON.parse(body);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new RequestError(400, 'リクエスト形式が正しくありません。');
  }
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function isShareJpeg(bytes) {
  if (bytes.length < 10 || bytes.readUInt16BE() !== 0xffd8 || bytes.readUInt16BE(bytes.length - 2) !== 0xffd9) return false;
  let offset = 2;
  while (offset + 4 < bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1];
    if (marker === 0xff) {
      offset++;
      continue;
    }
    const size = bytes.readUInt16BE(offset + 2);
    if (size < 2 || offset + 2 + size > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2].includes(marker) && size >= 8) {
      const height = bytes.readUInt16BE(offset + 5);
      const width = bytes.readUInt16BE(offset + 7);
      return width > 0 && width <= 1600 && height > 0 && height <= 1600;
    }
    if (marker === 0xda || marker === 0xd9) break;
    offset += 2 + size;
  }
  return false;
}

async function publish(req, res, owner) {
  if (req.headers['content-type'] !== 'image/jpeg') throw new RequestError(415, 'JPEG写真を選んでください。');
  const query = new URL(req.url, origin).searchParams;
  let title;
  try { title = decodeURIComponent(req.headers['x-iroha-title'] || '').trim(); }
  catch { throw new RequestError(400, '共有タイトルを確認してください。'); }
  const days = Number(query.get('days'));
  if (!title || title.length > 160 || ![1, 7, 30].includes(days)) {
    throw new RequestError(400, '共有タイトルと有効期限を確認してください。');
  }
  const bytes = await readBody(req, maxPhoto);
  if (!isShareJpeg(bytes)) {
    throw new RequestError(400, '写真を読み込めませんでした。');
  }
  const id = randomUUID();
  const now = Date.now();
  const expires = now + days * day;
  const data = encryptPhoto(id, bytes);
  const inserted = sql(`INSERT INTO photos SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?
    WHERE (SELECT count(*) FROM photos WHERE owner = ? AND expires > ?) < ?`)
    .run(id, hash(shareToken(id)), owner.id, title, expires, now, data.iv, data.tag, data.photo, owner.id, now, shareLimit);
  if (!inserted.changes) throw new RequestError(409, '共有中の写真は30件までです。不要な共有を停止してください。');
  return json(res, 201, { id, title, expires, url: shareUrl(id) });
}

function getSharedPhoto(req, res, pathname) {
  const media = pathname.match(/^\/media\/([\w-]{32})$/);
  const shared = pathname.match(/^\/api\/shared\/([\w-]{32})$/);
  if (media) {
    const row = readPhoto.get(hash(media[1]), Date.now());
    if (!row) return json(res, 404, { error: '共有リンクの期限が切れたか、共有が停止されています。' });
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Disposition': 'inline; filename="photo.jpg"' });
    return res.end(decryptPhoto(row));
  }
  if (shared) {
    const row = readShare.get(hash(shared[1]), Date.now());
    if (!row) return json(res, 404, { error: '共有リンクの期限が切れたか、共有が停止されています。' });
    return json(res, 200, { title: row.title, expires: row.expires, image: '/media/' + shared[1] });
  }
}

const staticFiles = new Map(Object.entries({
  '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'],
  '/share.html': ['share.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'],
  '/commercial.js': ['commercial.js', 'text/javascript'], '/recipient.js': ['recipient.js', 'text/javascript'],
  '/share.js': ['share.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'],
  '/view.js': ['view.js', 'text/javascript'], '/vault.js': ['vault.js', 'text/javascript'],
  '/mint.svg': ['mint.svg', 'image/svg+xml']
}));

function staticResponse(res, pathname) {
  const route = staticFiles.get(pathname) || (/^\/s\/[\w-]{32}$/.test(pathname) ? ['recipient.html', 'text/html'] : null);
  if (!route) return false;
  const [name, mime] = route;
  let content = readFileSync(resolve(root, name));
  if (name === 'index.html') {
    content = content.toString().replace("connect-src 'none'", "connect-src 'self'")
      .replace('</head>', '<meta name="iroha-commercial" content="enabled">\n</head>');
  }
  res.writeHead(200, { 'Content-Type': mime + '; charset=utf-8' });
  res.end(content);
  return true;
}

function start() {
  purgeExpired();
  setInterval(purgeExpired, 10 * 60_000).unref();
  const server = createServer({ requestTimeout: 20_000, headersTimeout: 12_000 }, async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    try {
      const pathname = new URL(req.url, origin).pathname;
      if (req.method !== 'GET' && req.headers.origin !== origin.origin) {
        throw new RequestError(403, 'アプリから操作してください。');
      }
      if (req.method === 'GET' && staticResponse(res, pathname)) return;
      if (req.method === 'GET' && /^\/(media\/|api\/shared\/)[\w-]{32}$/.test(pathname)) {
        return getSharedPhoto(req, res, pathname);
      }
      if (req.method === 'GET' && pathname === '/api/session') return json(res, 200, signedIn(req) || null);
      if (req.method === 'POST' && pathname === '/api/login') return await authenticate(req, res, login);
      if (req.method === 'POST' && pathname === '/api/activate') return await authenticate(req, res, activate);
      if (req.method === 'POST' && pathname === '/api/logout') {
        requireAccount(req);
        const current = sessionCookie(req);
        if (current) sql('DELETE FROM sessions WHERE digest = ?').run(hash(current));
        setCookie(res, '', 0);
        return json(res, 200, {});
      }
      if (pathname === '/api/photos') {
        const owner = requireAccount(req);
        if (req.method === 'GET') {
          const rows = sql('SELECT id, title, expires FROM photos WHERE owner = ? AND expires > ? ORDER BY created DESC')
            .all(owner.id, Date.now());
          return json(res, 200, rows.map(row => ({ ...row, url: shareUrl(row.id) })));
        }
        if (req.method === 'POST') return await publish(req, res, owner);
      }
      const revoke = pathname.match(/^\/api\/photos\/([a-f0-9-]{36})$/);
      if (req.method === 'DELETE' && revoke) {
        const owner = requireAccount(req);
        const removed = sql('DELETE FROM photos WHERE id = ? AND owner = ?').run(revoke[1], owner.id);
        if (removed.changes) return json(res, 200, {});
      }
      return json(res, 404, { error: '見つかりませんでした。' });
    } catch (error) {
      if (res.headersSent) return res.destroy();
      if (error instanceof RequestError) return json(res, error.status, { error: error.message });
      console.error('Request failed', error.name, error.code || 'internal');
      return json(res, 500, { error: 'サーバーで処理を完了できませんでした。' });
    }
  });
  const port = Number(process.env.PORT || origin.port || 8787);
  server.listen(port, process.env.BOX_HOST || '127.0.0.1', () => {
    console.log('Iroha Minto Box listening on port', port);
  });
}
