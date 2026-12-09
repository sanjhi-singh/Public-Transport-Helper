import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = path.resolve(__dirname, 'transit_helper.db');
const UPLOADS_ROOT = path.resolve(__dirname, 'uploads');
const AVATARS_DIR = path.resolve(UPLOADS_ROOT, 'avatars');
fs.mkdirSync(AVATARS_DIR, { recursive: true });

// Server-only JWT signing secret with cryptographic in-memory fallback
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(32).toString('hex');
const JWT_SECRET = process.env.JWT_SECRET_KEY || EPHEMERAL_JWT_SECRET;
const TOKEN_TTL_SECONDS = 60 * 60 * 24;

// -------------------- SQLite Initialization --------------------

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone_number TEXT DEFAULT '',
    country TEXT DEFAULT 'India',
    state TEXT DEFAULT '',
    city TEXT DEFAULT '',
    address TEXT DEFAULT '',
    postal_code TEXT DEFAULT '',
    date_of_birth TEXT DEFAULT '',
    profile_photo_url TEXT DEFAULT '',
    preferred_language TEXT NOT NULL DEFAULT 'en',
    high_contrast_mode INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bookings (
    booking_id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    destination TEXT NOT NULL,
    starting_location TEXT NOT NULL,
    travel_date TEXT NOT NULL,
    return_date TEXT DEFAULT '',
    number_of_travellers INTEGER NOT NULL DEFAULT 1,
    travel_category TEXT NOT NULL DEFAULT 'City Bus',
    fare_amount REAL NOT NULL DEFAULT 0,
    payment_status TEXT NOT NULL DEFAULT 'Paid',
    booking_status TEXT NOT NULL DEFAULT 'Confirmed',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS travel_history (
    trip_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    destination TEXT NOT NULL,
    starting_location TEXT NOT NULL,
    departure_date TEXT NOT NULL,
    return_date TEXT DEFAULT '',
    number_of_travellers INTEGER NOT NULL DEFAULT 1,
    travel_category TEXT NOT NULL DEFAULT 'Campus Commute',
    booking_id TEXT UNIQUE,
    booking_status TEXT NOT NULL DEFAULT 'Upcoming',
    trip_description TEXT DEFAULT '',
    images TEXT NOT NULL DEFAULT '[]',
    trip_source TEXT NOT NULL DEFAULT 'Manual',
    day_of_week TEXT NOT NULL DEFAULT '',
    is_weekend INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS user_saved_routes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    route_id TEXT NOT NULL,
    saved_at TEXT NOT NULL,
    UNIQUE(user_id, route_id)
  );
`);

// -------------------- Security & Validation Helpers --------------------

interface JwtPayload {
  sub: string;
  email: string;
  iat: number;
  exp: number;
}

interface UserRow {
  user_id: number;
  full_name: string;
  email: string;
  password_hash: string;
  phone_number: string;
  country: string;
  state: string;
  city: string;
  address: string;
  postal_code: string;
  date_of_birth: string;
  profile_photo_url: string;
  preferred_language: string;
  high_contrast_mode: number;
  created_at: string;
  updated_at: string;
}

interface AuthenticatedRequest extends Request {
  authUser?: UserRow;
}

function nowIso(): string {
  return new Date().toISOString();
}

function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(plain: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const candidate = crypto.scryptSync(plain, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function signJwt(userId: number, email: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const iat = Math.floor(Date.now() / 1000);
  const exp = iat + TOKEN_TTL_SECONDS;
  const payload = base64UrlEncode(
    JSON.stringify({ sub: String(userId), email, iat, exp })
  );
  const data = `${header}.${payload}`;
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(data).digest()
  );
  return `${data}.${sig}`;
}

function verifyJwt(token: string): JwtPayload | null {
  const segments = token.split('.');
  if (segments.length !== 3) return null;
  const [header, payload, signature] = segments;
  if (!header || !payload || !signature) return null;
  const data = `${header}.${payload}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(data).digest()
  );
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(base64UrlDecode(payload).toString('utf8')) as JwtPayload;
    if (!parsed.sub || !parsed.exp) return null;
    if (Math.floor(Date.now() / 1000) > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(row: UserRow) {
  const totalTripsRow = db
    .prepare('SELECT COUNT(*) as cnt FROM travel_history WHERE user_id = ?')
    .get(row.user_id) as { cnt: number };
  const upcomingRow = db
    .prepare(
      "SELECT COUNT(*) as cnt FROM bookings WHERE user_id = ? AND booking_status = 'Confirmed'"
    )
    .get(row.user_id) as { cnt: number };
  const savedRow = db
    .prepare('SELECT COUNT(*) as cnt FROM user_saved_routes WHERE user_id = ?')
    .get(row.user_id) as { cnt: number };

  return {
    user_id: row.user_id,
    id: row.user_id,
    full_name: row.full_name,
    name: row.full_name,
    email: row.email,
    phone_number: row.phone_number || '',
    country: row.country || '',
    state: row.state || '',
    city: row.city || '',
    address: row.address || '',
    postal_code: row.postal_code || '',
    date_of_birth: row.date_of_birth || '',
    profile_photo_url: row.profile_photo_url || '',
    preferred_language: row.preferred_language || 'en',
    high_contrast_mode: Boolean(row.high_contrast_mode),
    created_at: row.created_at,
    updated_at: row.updated_at,
    stats: {
      total_trips: Number(totalTripsRow?.cnt || 0),
      upcoming_bookings: Number(upcomingRow?.cnt || 0),
      saved_routes: Number(savedRow?.cnt || 0),
    },
  };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const decoded = verifyJwt(token);
  if (!decoded) {
    res.status(401).json({ detail: 'Invalid or expired authentication token.' });
    return;
  }
  const userId = Number(decoded.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    res.status(401).json({ detail: 'Invalid token subject.' });
    return;
  }
  const user = db
    .prepare('SELECT * FROM users WHERE user_id = ?')
    .get(userId) as UserRow | undefined;
  if (!user) {
    res.status(401).json({ detail: 'User account not found.' });
    return;
  }
  req.authUser = user;
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const dt = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(dt.getTime());
}

function resolveDayMetadata(dateStr: string): { dayOfWeek: string; isWeekend: number } {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayIdx = dt.getUTCDay();
  return {
    dayOfWeek: days[dayIdx] || 'Monday',
    isWeekend: dayIdx === 0 || dayIdx === 6 ? 1 : 0,
  };
}

function sanitizeImageUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/uploads/avatars/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function parseTripRow(row: Record<string, unknown>) {
  let images: string[] = [];
  if (typeof row.images === 'string') {
    try {
      const parsed = JSON.parse(row.images);
      if (Array.isArray(parsed)) {
        images = parsed.filter((u): u is string => typeof u === 'string');
      }
    } catch {
      images = [];
    }
  }
  return {
    trip_id: Number(row.trip_id),
    user_id: Number(row.user_id),
    destination: String(row.destination),
    starting_location: String(row.starting_location),
    departure_date: String(row.departure_date),
    return_date: String(row.return_date || ''),
    number_of_travellers: Number(row.number_of_travellers || 1),
    travel_category: String(row.travel_category || 'Campus Commute'),
    booking_id: row.booking_id ? String(row.booking_id) : null,
    booking_status: String(row.booking_status || 'Upcoming'),
    trip_description: String(row.trip_description || ''),
    images,
    trip_source: String(row.trip_source || 'Manual'),
    day_of_week: String(row.day_of_week || ''),
    is_weekend: Boolean(row.is_weekend),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function detectImageType(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: '.png', mime: 'image/png' };
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: '.jpg', mime: 'image/jpeg' };
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: '.webp', mime: 'image/webp' };
  }
  return null;
}

function extractMultipartFile(
  body: Buffer,
  contentType: string
): { filename: string; data: Buffer } | null {
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!match) return null;
  const boundaryStr = `--${match[1] || match[2]}`;
  const boundaryBuf = Buffer.from(boundaryStr, 'latin1');

  let pos = body.indexOf(boundaryBuf);
  while (pos !== -1) {
    const partStart = pos + boundaryBuf.length;
    if (body.subarray(partStart, partStart + 2).toString('latin1') === '--') {
      break;
    }
    const headerStart =
      body[partStart] === 0x0d && body[partStart + 1] === 0x0a
        ? partStart + 2
        : partStart;
    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), headerStart);
    if (headerEnd === -1) break;

    const headersText = body.subarray(headerStart, headerEnd).toString('utf8');
    const dataStart = headerEnd + 4;
    const nextBoundary = body.indexOf(boundaryBuf, dataStart);
    if (nextBoundary === -1) break;

    let dataEnd = nextBoundary;
    if (body[dataEnd - 2] === 0x0d && body[dataEnd - 1] === 0x0a) {
      dataEnd -= 2;
    }

    const fnMatch = headersText.match(/filename="([^"]+)"/i);
    if (fnMatch) {
      return {
        filename: fnMatch[1],
        data: body.subarray(dataStart, dataEnd),
      };
    }
    pos = nextBoundary;
  }
  return null;
}

// -------------------- Express Application --------------------

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Strict JSON body parser (multipart route uses express.raw directly)
  app.use('/api/user/profile/photo', express.raw({ type: 'multipart/form-data', limit: '2500kb' }));
  app.use(express.json({ limit: '1mb' }));

  // Serve uploaded avatar images safely
  app.get('/uploads/avatars/:filename', (req: Request, res: Response) => {
    const safeName = path.basename(req.params.filename || '');
    if (!/^[a-zA-Z0-9._-]+$/.test(safeName)) {
      res.status(400).json({ detail: 'Invalid filename.' });
      return;
    }
    const resolved = path.resolve(AVATARS_DIR, safeName);
    if (!resolved.startsWith(AVATARS_DIR + path.sep)) {
      res.status(403).json({ detail: 'Forbidden.' });
      return;
    }
    if (!fs.existsSync(resolved)) {
      res.status(404).json({ detail: 'Avatar not found.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(resolved);
  });

  // Health Check
  app.get('/api/health', (_req: Request, res: Response) => {
    const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
    const tripsCount = (db.prepare('SELECT COUNT(*) as c FROM travel_history').get() as { c: number }).c;
    const bookingsCount = (db.prepare('SELECT COUNT(*) as c FROM bookings').get() as { c: number }).c;
    res.json({
      status: 'ok',
      database: 'sqlite',
      counts: { users: usersCount, travel_history: tripsCount, bookings: bookingsCount },
      timestamp: nowIso(),
    });
  });

  // -------------------- Auth Routes --------------------

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const fullName = String(body.full_name || body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ detail: 'Full name must be between 2 and 120 characters.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ detail: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ detail: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = db.prepare('SELECT user_id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ detail: 'An account with this email already exists.' });
      return;
    }

    const ts = nowIso();
    const phone = typeof body.phone_number === 'string' ? body.phone_number.trim() : '';
    const country = typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'India';
    const city = typeof body.city === 'string' ? body.city.trim() : '';
    const lang = body.preferred_language === 'hi' ? 'hi' : 'en';
    const bw = body.high_contrast_mode ? 1 : 0;

    const info = db
      .prepare(
        `INSERT INTO users (
          full_name, email, password_hash, phone_number, country, city,
          preferred_language, high_contrast_mode, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(fullName, email, hashPassword(password), phone, country, city, lang, bw, ts, ts);

    const userId = Number(info.lastInsertRowid);
    const created = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as unknown as UserRow;
    const token = signJwt(userId, email);

    res.status(201).json({
      access_token: token,
      token_type: 'bearer',
      user: sanitizeUser(created),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ detail: 'Invalid email or password.' });
      return;
    }

    const token = signJwt(user.user_id, user.email);
    res.json({
      access_token: token,
      token_type: 'bearer',
      user: sanitizeUser(user),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json(sanitizeUser(req.authUser!));
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const email = String(body.email || '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ detail: 'Please enter a valid email address.' });
      return;
    }

    const user = db.prepare('SELECT user_id FROM users WHERE email = ?').get(email) as
      | { user_id: number }
      | undefined;

    if (user) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      db.prepare(
        'INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, 0, ?)'
      ).run(user.user_id, tokenHash, expiresAt, nowIso());
    }

    res.json({
      reset_requested: true,
      message:
        'If an account exists for that email, a password reset request has been registered.',
    });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const currentPassword = String(body.current_password || '');
    const newPassword = String(body.new_password || '');
    if (!verifyPassword(currentPassword, req.authUser!.password_hash)) {
      res.status(400).json({ detail: 'Current password is incorrect.' });
      return;
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ detail: 'New password must be at least 6 characters.' });
      return;
    }
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE user_id = ?').run(
      hashPassword(newPassword),
      nowIso(),
      req.authUser!.user_id
    );
    res.json({ updated: true, message: 'Password updated successfully.' });
  });

  // -------------------- User Profile & Contact Details --------------------

  app.get('/api/user/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json(sanitizeUser(req.authUser!));
  });

  app.put('/api/user/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const cur = req.authUser!;

    const fullName =
      body.full_name !== undefined ? String(body.full_name).trim() : cur.full_name;
    if (fullName.length < 2 || fullName.length > 120) {
      res.status(400).json({ detail: 'Full name must be between 2 and 120 characters.' });
      return;
    }

    const phone =
      body.phone_number !== undefined ? String(body.phone_number).trim() : cur.phone_number;
    if (phone && !/^[0-9+\-\s()]{7,30}$/.test(phone)) {
      res.status(400).json({ detail: 'Please provide a valid mobile number (7-30 digits).' });
      return;
    }

    const country =
      body.country !== undefined ? String(body.country).trim().slice(0, 80) : cur.country;
    const state =
      body.state !== undefined ? String(body.state).trim().slice(0, 80) : cur.state;
    const city =
      body.city !== undefined ? String(body.city).trim().slice(0, 80) : cur.city;
    const address =
      body.address !== undefined ? String(body.address).trim().slice(0, 300) : cur.address;
    const postalCode =
      body.postal_code !== undefined
        ? String(body.postal_code).trim().slice(0, 20)
        : cur.postal_code;
    if (postalCode && !/^[a-zA-Z0-9\-\s]{3,20}$/.test(postalCode)) {
      res.status(400).json({ detail: 'Invalid postal code format.' });
      return;
    }

    const dob =
      body.date_of_birth !== undefined
        ? String(body.date_of_birth).trim()
        : cur.date_of_birth;
    if (dob && !isValidDateStr(dob)) {
      res.status(400).json({ detail: 'Date of birth must use YYYY-MM-DD format.' });
      return;
    }

    let photoUrl = cur.profile_photo_url;
    if (body.profile_photo_url !== undefined) {
      const checked = sanitizeImageUrl(String(body.profile_photo_url));
      if (checked === null) {
        res.status(400).json({ detail: 'Profile photo URL must use http://, https://, or /uploads/avatars/.' });
        return;
      }
      photoUrl = checked;
    }

    const lang =
      body.preferred_language === 'hi' || body.preferred_language === 'en'
        ? body.preferred_language
        : cur.preferred_language;
    const bw =
      typeof body.high_contrast_mode === 'boolean'
        ? body.high_contrast_mode
          ? 1
          : 0
        : cur.high_contrast_mode;

    db.prepare(
      `UPDATE users SET
        full_name = ?, phone_number = ?, country = ?, state = ?, city = ?,
        address = ?, postal_code = ?, date_of_birth = ?, profile_photo_url = ?,
        preferred_language = ?, high_contrast_mode = ?, updated_at = ?
      WHERE user_id = ?`
    ).run(
      fullName,
      phone,
      country,
      state,
      city,
      address,
      postalCode,
      dob,
      photoUrl,
      lang,
      bw,
      nowIso(),
      cur.user_id
    );

    const updated = db
      .prepare('SELECT * FROM users WHERE user_id = ?')
      .get(cur.user_id) as unknown as UserRow;
    res.json(sanitizeUser(updated));
  });

  app.post('/api/user/profile/photo', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const contentType = String(req.headers['content-type'] || '');
    if (!Buffer.isBuffer(req.body)) {
      res.status(400).json({ detail: 'Expected multipart/form-data image upload.' });
      return;
    }

    const extracted = extractMultipartFile(req.body, contentType);
    if (!extracted || extracted.data.length === 0) {
      res.status(400).json({ detail: 'No image file found in multipart upload.' });
      return;
    }
    if (extracted.data.length > 2 * 1024 * 1024) {
      res.status(400).json({ detail: 'Avatar image must be 2 MB or smaller.' });
      return;
    }

    const imgType = detectImageType(extracted.data);
    if (!imgType) {
      res.status(400).json({ detail: 'Only valid PNG, JPEG, or WEBP image files are allowed.' });
      return;
    }

    const fileName = `avatar_${req.authUser!.user_id}_${crypto.randomUUID()}${imgType.ext}`;
    const targetPath = path.resolve(AVATARS_DIR, fileName);
    if (!targetPath.startsWith(AVATARS_DIR + path.sep)) {
      res.status(400).json({ detail: 'Invalid upload target path.' });
      return;
    }

    fs.writeFileSync(targetPath, extracted.data);
    const photoUrl = `/uploads/avatars/${fileName}`;

    db.prepare('UPDATE users SET profile_photo_url = ?, updated_at = ? WHERE user_id = ?').run(
      photoUrl,
      nowIso(),
      req.authUser!.user_id
    );

    const updated = db
      .prepare('SELECT * FROM users WHERE user_id = ?')
      .get(req.authUser!.user_id) as unknown as UserRow;

    res.json({
      profile_photo_url: photoUrl,
      user: sanitizeUser(updated),
    });
  });

  // -------------------- Saved Routes Sync --------------------

  app.get('/api/user/saved-routes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT route_id FROM user_saved_routes WHERE user_id = ? ORDER BY saved_at DESC')
      .all(req.authUser!.user_id) as Array<{ route_id: string }>;
    res.json({ route_ids: rows.map((r) => r.route_id) });
  });

  app.put('/api/user/saved-routes', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const ids = Array.isArray(body.route_ids)
      ? body.route_ids.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
      : [];
    const uid = req.authUser!.user_id;
    const ts = nowIso();
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare('DELETE FROM user_saved_routes WHERE user_id = ?').run(uid);
      const insert = db.prepare(
        'INSERT OR IGNORE INTO user_saved_routes (user_id, route_id, saved_at) VALUES (?, ?, ?)'
      );
      for (const rid of ids.slice(0, 50)) {
        insert.run(uid, rid.trim(), ts);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    res.json({ route_ids: ids });
  });

  // -------------------- Travel History Endpoints --------------------

  app.get('/api/travel-history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const uid = req.authUser!.user_id;
    const search = String(req.query.search || '').trim().toLowerCase();
    const destination = String(req.query.destination || '').trim().toLowerCase();
    const dateFilter = String(req.query.date || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const sourceFilter = String(req.query.source || '').trim();

    const clauses: string[] = ['user_id = ?'];
    const params: Array<string | number> = [uid];

    if (destination) {
      clauses.push('LOWER(destination) LIKE ?');
      params.push(`%${destination}%`);
    }
    if (dateFilter) {
      clauses.push('departure_date = ?');
      params.push(dateFilter);
    }
    if (statusFilter && ['Upcoming', 'Completed', 'Cancelled'].includes(statusFilter)) {
      clauses.push('booking_status = ?');
      params.push(statusFilter);
    }
    if (sourceFilter && ['Manual', 'Booking'].includes(sourceFilter)) {
      clauses.push('trip_source = ?');
      params.push(sourceFilter);
    }
    if (search) {
      clauses.push(
        '(LOWER(destination) LIKE ? OR LOWER(starting_location) LIKE ? OR LOWER(trip_description) LIKE ? OR LOWER(travel_category) LIKE ?)'
      );
      const kw = `%${search}%`;
      params.push(kw, kw, kw, kw);
    }

    const sql = `SELECT * FROM travel_history WHERE ${clauses.join(' AND ')} ORDER BY departure_date DESC, trip_id DESC`;
    const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
    res.json(rows.map(parseTripRow));
  });

  app.post('/api/travel-history', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const destination = String(body.destination || '').trim();
    const startingLocation = String(body.starting_location || '').trim();
    const departureDate = String(body.departure_date || '').trim();
    const returnDate = String(body.return_date || '').trim();
    const travellers = Number(body.number_of_travellers ?? 1);
    const category = String(body.travel_category || 'Campus Commute').trim();
    const bookingStatus = ['Upcoming', 'Completed', 'Cancelled'].includes(
      String(body.booking_status || '')
    )
      ? String(body.booking_status)
      : 'Upcoming';
    const description = String(body.trip_description || '').trim();

    if (destination.length < 2 || startingLocation.length < 2) {
      res.status(400).json({ detail: 'Destination and starting location are required.' });
      return;
    }
    if (!isValidDateStr(departureDate)) {
      res.status(400).json({ detail: 'Departure date must use YYYY-MM-DD format.' });
      return;
    }
    if (returnDate && !isValidDateStr(returnDate)) {
      res.status(400).json({ detail: 'Return date must use YYYY-MM-DD format.' });
      return;
    }
    if (!Number.isInteger(travellers) || travellers < 1 || travellers > 50) {
      res.status(400).json({ detail: 'Number of travellers must be between 1 and 50.' });
      return;
    }

    const rawImages = Array.isArray(body.images) ? body.images : [];
    const safeImages: string[] = [];
    for (const img of rawImages.slice(0, 4)) {
      if (typeof img === 'string' && img.trim()) {
        const cleaned = sanitizeImageUrl(img);
        if (cleaned) safeImages.push(cleaned);
      }
    }

    const { dayOfWeek, isWeekend } = resolveDayMetadata(departureDate);
    const ts = nowIso();

    // Enforce trip_source = 'Manual' and booking_id = null
    const info = db
      .prepare(
        `INSERT INTO travel_history (
          user_id, destination, starting_location, departure_date, return_date,
          number_of_travellers, travel_category, booking_id, booking_status,
          trip_description, images, trip_source, day_of_week, is_weekend,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 'Manual', ?, ?, ?, ?)`
      )
      .run(
        req.authUser!.user_id,
        destination,
        startingLocation,
        departureDate,
        returnDate,
        travellers,
        category,
        bookingStatus,
        description,
        JSON.stringify(safeImages),
        dayOfWeek,
        isWeekend,
        ts,
        ts
      );

    const created = db
      .prepare('SELECT * FROM travel_history WHERE trip_id = ?')
      .get(Number(info.lastInsertRowid)) as Record<string, unknown>;
    res.status(201).json(parseTripRow(created));
  });

  app.put('/api/travel-history/:trip_id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const tripId = Number(req.params.trip_id);
    if (!Number.isInteger(tripId) || tripId <= 0) {
      res.status(400).json({ detail: 'Invalid trip_id.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM travel_history WHERE trip_id = ?')
      .get(tripId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Travel history record not found.' });
      return;
    }
    if (Number(existing.user_id) !== req.authUser!.user_id) {
      res.status(403).json({ detail: 'You do not have permission to edit this trip.' });
      return;
    }
    if (String(existing.trip_source) !== 'Manual') {
      res.status(403).json({
        detail: 'Booking-linked travel history cannot be edited directly. Cancel the booking instead.',
      });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const destination =
      body.destination !== undefined
        ? String(body.destination).trim()
        : String(existing.destination);
    const startingLocation =
      body.starting_location !== undefined
        ? String(body.starting_location).trim()
        : String(existing.starting_location);
    const departureDate =
      body.departure_date !== undefined
        ? String(body.departure_date).trim()
        : String(existing.departure_date);
    const returnDate =
      body.return_date !== undefined
        ? String(body.return_date).trim()
        : String(existing.return_date || '');
    const travellers =
      body.number_of_travellers !== undefined
        ? Number(body.number_of_travellers)
        : Number(existing.number_of_travellers);
    const category =
      body.travel_category !== undefined
        ? String(body.travel_category).trim()
        : String(existing.travel_category);
    const bookingStatus =
      body.booking_status !== undefined &&
      ['Upcoming', 'Completed', 'Cancelled'].includes(String(body.booking_status))
        ? String(body.booking_status)
        : String(existing.booking_status);
    const description =
      body.trip_description !== undefined
        ? String(body.trip_description).trim()
        : String(existing.trip_description || '');

    if (destination.length < 2 || startingLocation.length < 2) {
      res.status(400).json({ detail: 'Destination and starting location are required.' });
      return;
    }
    if (!isValidDateStr(departureDate)) {
      res.status(400).json({ detail: 'Departure date must use YYYY-MM-DD format.' });
      return;
    }
    if (returnDate && !isValidDateStr(returnDate)) {
      res.status(400).json({ detail: 'Return date must use YYYY-MM-DD format.' });
      return;
    }
    if (!Number.isInteger(travellers) || travellers < 1 || travellers > 50) {
      res.status(400).json({ detail: 'Number of travellers must be between 1 and 50.' });
      return;
    }

    let imagesJson = String(existing.images || '[]');
    if (Array.isArray(body.images)) {
      const safeImages: string[] = [];
      for (const img of body.images.slice(0, 4)) {
        if (typeof img === 'string' && img.trim()) {
          const cleaned = sanitizeImageUrl(img);
          if (cleaned) safeImages.push(cleaned);
        }
      }
      imagesJson = JSON.stringify(safeImages);
    }

    const { dayOfWeek, isWeekend } = resolveDayMetadata(departureDate);

    db.prepare(
      `UPDATE travel_history SET
        destination = ?, starting_location = ?, departure_date = ?, return_date = ?,
        number_of_travellers = ?, travel_category = ?, booking_status = ?,
        trip_description = ?, images = ?, day_of_week = ?, is_weekend = ?, updated_at = ?
      WHERE trip_id = ? AND user_id = ?`
    ).run(
      destination,
      startingLocation,
      departureDate,
      returnDate,
      travellers,
      category,
      bookingStatus,
      description,
      imagesJson,
      dayOfWeek,
      isWeekend,
      nowIso(),
      tripId,
      req.authUser!.user_id
    );

    const updated = db
      .prepare('SELECT * FROM travel_history WHERE trip_id = ?')
      .get(tripId) as Record<string, unknown>;
    res.json(parseTripRow(updated));
  });

  app.delete('/api/travel-history/:trip_id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const tripId = Number(req.params.trip_id);
    if (!Number.isInteger(tripId) || tripId <= 0) {
      res.status(400).json({ detail: 'Invalid trip_id.' });
      return;
    }

    const existing = db
      .prepare('SELECT * FROM travel_history WHERE trip_id = ?')
      .get(tripId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ detail: 'Travel history record not found.' });
      return;
    }
    if (Number(existing.user_id) !== req.authUser!.user_id) {
      res.status(403).json({ detail: 'You do not have permission to delete this trip.' });
      return;
    }
    if (String(existing.trip_source) !== 'Manual') {
      res.status(403).json({
        detail: 'Booking-linked travel history cannot be deleted. Cancel the booking instead.',
      });
      return;
    }

    db.prepare('DELETE FROM travel_history WHERE trip_id = ? AND user_id = ?').run(
      tripId,
      req.authUser!.user_id
    );
    res.json({ deleted: true, trip_id: tripId });
  });

  // -------------------- Bookings & Automatic Travel History Sync --------------------

  app.get('/api/bookings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const rows = db
      .prepare('SELECT * FROM bookings WHERE user_id = ? ORDER BY created_at DESC')
      .all(req.authUser!.user_id) as Array<Record<string, unknown>>;
    res.json(rows);
  });

  app.post('/api/bookings', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const destination = String(body.destination || '').trim();
    const startingLocation = String(body.starting_location || '').trim();
    const travelDate = String(body.travel_date || '').trim();
    const returnDate = String(body.return_date || '').trim();
    const travellers = Number(body.number_of_travellers ?? 1);
    const category = String(body.travel_category || 'City Bus').trim();
    const fareAmount = Number(body.fare_amount ?? 0);
    const paymentStatus = ['Paid', 'Pending', 'Refunded'].includes(
      String(body.payment_status || '')
    )
      ? String(body.payment_status)
      : 'Paid';
    const description = String(
      body.trip_description || `Confirmed ${category} booking from ${startingLocation} to ${destination}.`
    ).trim();

    if (destination.length < 2 || startingLocation.length < 2) {
      res.status(400).json({ detail: 'Starting location and destination are required.' });
      return;
    }
    if (!isValidDateStr(travelDate)) {
      res.status(400).json({ detail: 'Travel date must use YYYY-MM-DD format.' });
      return;
    }
    if (returnDate && !isValidDateStr(returnDate)) {
      res.status(400).json({ detail: 'Return date must use YYYY-MM-DD format.' });
      return;
    }
    if (!Number.isInteger(travellers) || travellers < 1 || travellers > 50) {
      res.status(400).json({ detail: 'Number of travellers must be between 1 and 50.' });
      return;
    }

    const ts = nowIso();
    const bookingId = `PTH-BK-2026${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const { dayOfWeek, isWeekend } = resolveDayMetadata(travelDate);
    const uid = req.authUser!.user_id;

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        `INSERT INTO bookings (
          booking_id, user_id, destination, starting_location, travel_date,
          return_date, number_of_travellers, travel_category, fare_amount,
          payment_status, booking_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Confirmed', ?, ?)`
      ).run(
        bookingId,
        uid,
        destination,
        startingLocation,
        travelDate,
        returnDate,
        travellers,
        category,
        Number.isFinite(fareAmount) ? fareAmount : 0,
        paymentStatus,
        ts,
        ts
      );

      // Idempotent creation of linked Travel_History entry
      const existingHist = db
        .prepare('SELECT trip_id FROM travel_history WHERE booking_id = ?')
        .get(bookingId);

      if (!existingHist) {
        db.prepare(
          `INSERT INTO travel_history (
            user_id, destination, starting_location, departure_date, return_date,
            number_of_travellers, travel_category, booking_id, booking_status,
            trip_description, images, trip_source, day_of_week, is_weekend,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Upcoming', ?, '[]', 'Booking', ?, ?, ?, ?)`
        ).run(
          uid,
          destination,
          startingLocation,
          travelDate,
          returnDate,
          travellers,
          category,
          bookingId,
          description,
          dayOfWeek,
          isWeekend,
          ts,
          ts
        );
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const booking = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as Record<string, unknown>;
    const historyEntry = db
      .prepare('SELECT * FROM travel_history WHERE booking_id = ?')
      .get(bookingId) as Record<string, unknown>;

    res.status(201).json({
      booking,
      travel_history_entry: parseTripRow(historyEntry),
    });
  });

  app.patch('/api/bookings/:booking_id/cancel', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const bookingId = String(req.params.booking_id || '').trim();
    const existing = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as Record<string, unknown> | undefined;

    if (!existing) {
      res.status(404).json({ detail: 'Booking not found.' });
      return;
    }
    if (Number(existing.user_id) !== req.authUser!.user_id) {
      res.status(403).json({ detail: 'You do not have permission to cancel this booking.' });
      return;
    }

    const nextPaymentStatus =
      String(existing.payment_status) === 'Paid' ? 'Refunded' : String(existing.payment_status);
    const ts = nowIso();

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(
        "UPDATE bookings SET booking_status = 'Cancelled', payment_status = ?, updated_at = ? WHERE booking_id = ? AND user_id = ?"
      ).run(nextPaymentStatus, ts, bookingId, req.authUser!.user_id);

      db.prepare(
        "UPDATE travel_history SET booking_status = 'Cancelled', updated_at = ? WHERE booking_id = ? AND user_id = ?"
      ).run(ts, bookingId, req.authUser!.user_id);

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const booking = db
      .prepare('SELECT * FROM bookings WHERE booking_id = ?')
      .get(bookingId) as Record<string, unknown>;
    const historyEntry = db
      .prepare('SELECT * FROM travel_history WHERE booking_id = ?')
      .get(bookingId) as Record<string, unknown> | undefined;

    res.json({
      booking,
      travel_history_entry: historyEntry ? parseTripRow(historyEntry) : null,
    });
  });

  // Return JSON 404 for unknown /api/* paths
  app.all('/api/*', (_req: Request, res: Response) => {
    res.status(404).json({ detail: 'API endpoint not found.' });
  });

  // Mount Vite middleware in development, static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Public Transport Helper server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
