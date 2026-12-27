import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  PersonalEmergencyContact,
  PredictionResult,
  SavedLocationItem,
  SavedReport,
  UserProfile,
} from '../src/types.ts';

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  city: string;
  organization: string;
  preferences: UserProfile['preferences'];
  createdAt: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: number;
}

interface StoreData {
  users: StoredUser[];
  sessions: StoredSession[];
  predictionsByUser: Record<string, PredictionResult[]>;
  reportsByUser: Record<string, SavedReport[]>;
  savedLocationsByUser: Record<string, SavedLocationItem[]>;
  contactsByUser: Record<string, PersonalEmergencyContact[]>;
  resetCodes: Record<string, { code: string; expiresAt: number }>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'floodwatch-demo-store.json');

// Ensure resolved file stays strictly inside DATA_DIR
function assertConfinedPath(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe storage path');
  }
}

const EMPTY_STORE: StoreData = {
  users: [],
  sessions: [],
  predictionsByUser: {},
  reportsByUser: {},
  savedLocationsByUser: {},
  contactsByUser: {},
  resetCodes: {},
};

let cache: StoreData | null = null;

function loadStore(): StoreData {
  if (cache) return cache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    assertConfinedPath(STORE_FILE);
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      cache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        predictionsByUser: parsed.predictionsByUser ?? {},
        reportsByUser: parsed.reportsByUser ?? {},
        savedLocationsByUser: parsed.savedLocationsByUser ?? {},
        contactsByUser: parsed.contactsByUser ?? {},
        resetCodes: parsed.resetCodes ?? {},
      };
      return cache;
    }
  } catch {
    // Fallback to clean empty store if unreadable
  }
  cache = structuredClone(EMPTY_STORE);
  return cache;
}

function saveStore(data: StoreData): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = path.resolve(DATA_DIR, `floodwatch-demo-store.${process.pid}.tmp`);
    assertConfinedPath(tmpFile);
    assertConfinedPath(STORE_FILE);
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { mode: 0o600 });
    fs.renameSync(tmpFile, STORE_FILE);
  } catch {
    // Keep operating in-memory if filesystem is read-only
  }
}

export function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toPublicUser(u: StoredUser): UserProfile {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    city: u.city,
    organization: u.organization,
    role: 'registered',
    preferences: u.preferences,
    createdAt: u.createdAt,
  };
}

export function registerUser(params: {
  fullName: string;
  email: string;
  password: string;
  city?: string;
  organization?: string;
}): { user: UserProfile; token: string } | { error: string } {
  const store = loadStore();
  const email = params.email.trim().toLowerCase();
  if (store.users.some((u) => u.email === email)) {
    return { error: 'An account with this email already exists.' };
  }
  const { salt, hash } = hashPassword(params.password);
  const user: StoredUser = {
    id: crypto.randomUUID(),
    fullName: params.fullName.trim(),
    email,
    passwordSalt: salt,
    passwordHash: hash,
    city: params.city?.trim() || 'Peshawar',
    organization: params.organization?.trim() || '',
    preferences: {
      theme: 'dark',
      alertTips: true,
      defaultLocation: params.city?.trim() || 'Peshawar',
      defaultModel: 'random_forest',
    },
    createdAt: new Date().toISOString(),
  };
  store.users.push(user);
  store.predictionsByUser[user.id] = [];
  store.reportsByUser[user.id] = [];

  const token = crypto.randomBytes(32).toString('hex');
  store.sessions.push({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  saveStore(store);
  return { user: toPublicUser(user), token };
}

export function loginUser(
  emailRaw: string,
  password: string
): { user: UserProfile; token: string } | { error: string } {
  const store = loadStore();
  const email = emailRaw.trim().toLowerCase();
  const user = store.users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return { error: 'Invalid email or password.' };
  }
  const now = Date.now();
  store.sessions = store.sessions.filter((s) => s.expiresAt > now);
  const token = crypto.randomBytes(32).toString('hex');
  store.sessions.push({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: now + 7 * 24 * 60 * 60 * 1000,
  });
  saveStore(store);
  return { user: toPublicUser(user), token };
}

export function getUserBySessionToken(token: string | null | undefined): UserProfile | null {
  if (!token) return null;
  const store = loadStore();
  const tHash = hashToken(token);
  const now = Date.now();
  const session = store.sessions.find((s) => s.tokenHash === tHash && s.expiresAt > now);
  if (!session) return null;
  const user = store.users.find((u) => u.id === session.userId);
  return user ? toPublicUser(user) : null;
}

export function revokeSessionToken(token: string | null | undefined): void {
  if (!token) return;
  const store = loadStore();
  const tHash = hashToken(token);
  store.sessions = store.sessions.filter((s) => s.tokenHash !== tHash);
  saveStore(store);
}

export function updateUserProfile(
  userId: string,
  updates: {
    fullName?: string;
    city?: string;
    organization?: string;
    preferences?: Partial<UserProfile['preferences']>;
  }
): UserProfile | null {
  const store = loadStore();
  const user = store.users.find((u) => u.id === userId);
  if (!user) return null;
  if (updates.fullName) user.fullName = updates.fullName.trim();
  if (updates.city) user.city = updates.city.trim();
  if (typeof updates.organization === 'string') user.organization = updates.organization.trim();
  if (updates.preferences) {
    user.preferences = { ...user.preferences, ...updates.preferences };
  }
  saveStore(store);
  return toPublicUser(user);
}

export function createResetCode(emailRaw: string): { code: string } | null {
  const store = loadStore();
  const email = emailRaw.trim().toLowerCase();
  const user = store.users.find((u) => u.email === email);
  if (!user) return null;
  const code = String(crypto.randomInt(100000, 999999));
<<<<<<< HEAD
  store.resetCodes[email] = { code, expiresAt: Date.now() + 15 * 60 * 1000 };
=======
  store.resetCodes[email] = {
    code: hashToken(code),
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
  saveStore(store);
  return { code };
}

export function resetPasswordWithCode(
  emailRaw: string,
  code: string,
  newPassword: string
): { ok: true } | { error: string } {
  const store = loadStore();
  const email = emailRaw.trim().toLowerCase();
  const entry = store.resetCodes[email];
<<<<<<< HEAD
  if (!entry || entry.expiresAt < Date.now() || entry.code !== code.trim()) {
=======
  if (!entry || entry.expiresAt < Date.now()) {
    return { error: 'Invalid or expired reset verification code.' };
  }
  const submittedHash = Buffer.from(hashToken(code.trim()), 'hex');
  const storedHash = Buffer.from(entry.code, 'hex');
  if (
    submittedHash.length !== storedHash.length ||
    !crypto.timingSafeEqual(submittedHash, storedHash)
  ) {
>>>>>>> 2502210 (Initial HYDROINTEL Vercel deployment)
    return { error: 'Invalid or expired reset verification code.' };
  }
  const user = store.users.find((u) => u.email === email);
  if (!user) return { error: 'Account not found.' };
  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  delete store.resetCodes[email];
  // Invalidate existing sessions after password change
  store.sessions = store.sessions.filter((s) => s.userId !== user.id);
  saveStore(store);
  return { ok: true };
}

export function saveUserPrediction(userId: string, prediction: PredictionResult): PredictionResult {
  const store = loadStore();
  const list = store.predictionsByUser[userId] ?? [];
  const saved = { ...prediction, savedToAccount: true };
  store.predictionsByUser[userId] = [saved, ...list].slice(0, 100);
  saveStore(store);
  return saved;
}

export function getUserPredictions(userId: string): PredictionResult[] {
  const store = loadStore();
  return store.predictionsByUser[userId] ?? [];
}

export function deleteUserPrediction(userId: string, predictionId: string): boolean {
  const store = loadStore();
  const list = store.predictionsByUser[userId] ?? [];
  const filtered = list.filter((p) => p.id !== predictionId);
  if (filtered.length === list.length) return false;
  store.predictionsByUser[userId] = filtered;
  saveStore(store);
  return true;
}

export function saveUserReport(userId: string, report: SavedReport): SavedReport {
  const store = loadStore();
  const list = store.reportsByUser[userId] ?? [];
  store.reportsByUser[userId] = [report, ...list].slice(0, 50);
  saveStore(store);
  return report;
}

export function getUserReports(userId: string): SavedReport[] {
  const store = loadStore();
  return store.reportsByUser[userId] ?? [];
}

export function deleteUserReport(userId: string, reportId: string): boolean {
  const store = loadStore();
  const list = store.reportsByUser[userId] ?? [];
  const filtered = list.filter((r) => r.id !== reportId);
  if (filtered.length === list.length) return false;
  store.reportsByUser[userId] = filtered;
  saveStore(store);
  return true;
}

export function getUserSavedLocations(userId: string): SavedLocationItem[] {
  const store = loadStore();
  return store.savedLocationsByUser[userId] ?? [];
}

export function saveUserLocation(
  userId: string,
  loc: Omit<SavedLocationItem, 'id' | 'createdAt'>
): SavedLocationItem {
  const store = loadStore();
  const list = store.savedLocationsByUser[userId] ?? [];
  const existing = list.find(
    (item) =>
      item.name.toLowerCase() === loc.name.trim().toLowerCase() ||
      (Math.abs(item.lat - loc.lat) < 0.01 && Math.abs(item.lng - loc.lng) < 0.01)
  );
  if (existing) return existing;
  const saved: SavedLocationItem = {
    id: crypto.randomUUID(),
    name: loc.name.trim(),
    region: loc.region.trim(),
    lat: loc.lat,
    lng: loc.lng,
    createdAt: new Date().toISOString(),
  };
  store.savedLocationsByUser[userId] = [saved, ...list].slice(0, 20);
  saveStore(store);
  return saved;
}

export function deleteUserLocation(userId: string, id: string): boolean {
  const store = loadStore();
  const list = store.savedLocationsByUser[userId] ?? [];
  const filtered = list.filter((item) => item.id !== id);
  if (filtered.length === list.length) return false;
  store.savedLocationsByUser[userId] = filtered;
  saveStore(store);
  return true;
}

export function getUserContacts(userId: string): PersonalEmergencyContact[] {
  const store = loadStore();
  return store.contactsByUser[userId] ?? [];
}

export function saveUserContact(
  userId: string,
  contact: Omit<PersonalEmergencyContact, 'id'>
): PersonalEmergencyContact {
  const store = loadStore();
  const list = store.contactsByUser[userId] ?? [];
  const saved: PersonalEmergencyContact = {
    id: crypto.randomUUID(),
    name: contact.name.trim(),
    relation: contact.relation.trim(),
    phone: contact.phone.trim(),
    notes: contact.notes?.trim() || undefined,
  };
  store.contactsByUser[userId] = [saved, ...list].slice(0, 25);
  saveStore(store);
  return saved;
}

export function deleteUserContact(userId: string, id: string): boolean {
  const store = loadStore();
  const list = store.contactsByUser[userId] ?? [];
  const filtered = list.filter((item) => item.id !== id);
  if (filtered.length === list.length) return false;
  store.contactsByUser[userId] = filtered;
  saveStore(store);
  return true;
}

