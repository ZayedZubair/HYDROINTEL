import crypto from 'crypto';
import type {
  PersonalEmergencyContact,
  PredictionResult,
  SavedLocationItem,
  SavedReport,
  UserProfile,
} from '../src/types.ts';
import { getSupabaseAdmin } from './supabase.ts';
import {
  createResetCode,
  deleteUserContact,
  deleteUserLocation,
  deleteUserPrediction,
  deleteUserReport,
  getUserBySessionToken,
  getUserContacts,
  getUserPredictions,
  getUserReports,
  getUserSavedLocations,
  hashPassword,
  loginUser,
  registerUser,
  resetPasswordWithCode,
  revokeSessionToken,
  saveUserContact,
  saveUserLocation,
  saveUserPrediction,
  saveUserReport,
  updateUserProfile,
  verifyPassword,
} from './store.ts';

export type PersistenceMode = 'supabase' | 'demo_local';

export function getPersistenceStatus(): {
  mode: PersistenceMode;
  label: string;
  isPersistent: boolean;
} {
  const sb = getSupabaseAdmin();
  if (sb) {
    return {
      mode: 'supabase',
      label: 'Supabase PostgreSQL',
      isPersistent: true,
    };
  }
  return {
    mode: 'demo_local',
    label: 'Demo Mode (temporary local server storage — configure Supabase for permanent cloud persistence)',
    isPersistent: false,
  };
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

interface SupabaseUserRow {
  id: string;
  full_name: string;
  email: string;
  password_salt: string;
  password_hash: string;
  city: string;
  organization: string;
  preferences: UserProfile['preferences'];
  created_at: string;
}

function mapSupabaseUser(row: SupabaseUserRow): UserProfile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    city: row.city || 'Peshawar',
    organization: row.organization || '',
    role: 'registered',
    preferences: {
      theme: row.preferences?.theme === 'light' ? 'light' : 'dark',
      alertTips: typeof row.preferences?.alertTips === 'boolean' ? row.preferences.alertTips : true,
      defaultLocation: row.preferences?.defaultLocation || row.city || 'Peshawar',
      defaultModel:
        row.preferences?.defaultModel === 'logistic_regression'
          ? 'logistic_regression'
          : 'random_forest',
    },
    createdAt: row.created_at,
  };
}

// --- Authentication & Sessions ---

export async function registerUserAsync(params: {
  fullName: string;
  email: string;
  password: string;
  city?: string;
  organization?: string;
}): Promise<{ user: UserProfile; token: string } | { error: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return registerUser(params);

  const email = params.email.trim().toLowerCase();
  const { data: existing, error: existErr } = await sb
    .from('hydrointel_users')
    .select('id')
    .eq('email', email)
    .maybeSingle();

  if (existErr) throw new Error('Database error while checking account availability.');
  if (existing) return { error: 'An account with this email already exists.' };

  const { salt, hash } = hashPassword(params.password);
  const city = params.city?.trim() || 'Peshawar';
  const { data: inserted, error: insertErr } = await sb
    .from('hydrointel_users')
    .insert({
      full_name: params.fullName.trim(),
      email,
      password_salt: salt,
      password_hash: hash,
      city,
      organization: params.organization?.trim() || '',
      preferences: {
        theme: 'dark',
        alertTips: true,
        defaultLocation: city,
        defaultModel: 'random_forest',
      },
    })
    .select('*')
    .single();

  if (insertErr || !inserted) {
    if (insertErr?.code === '23505') {
      return { error: 'An account with this email already exists.' };
    }
    throw new Error('Unable to create account in database.');
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  const { error: sessErr } = await sb.from('hydrointel_sessions').insert({
    token_hash: hashToken(token),
    user_id: inserted.id,
    expires_at: expiresAt,
  });
  if (sessErr) throw new Error('Unable to create session.');

  return { user: mapSupabaseUser(inserted as SupabaseUserRow), token };
}

export async function loginUserAsync(
  emailRaw: string,
  password: string
): Promise<{ user: UserProfile; token: string } | { error: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return loginUser(emailRaw, password);

  const email = emailRaw.trim().toLowerCase();
  const { data: row, error } = await sb
    .from('hydrointel_users')
    .select('*')
    .eq('email', email)
    .maybeSingle();

  if (error) throw new Error('Database error during sign in.');
  if (!row || !verifyPassword(password, row.password_salt, row.password_hash)) {
    return { error: 'Invalid email or password.' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
  await sb.from('hydrointel_sessions').delete().lt('expires_at', new Date().toISOString());
  const { error: sessErr } = await sb.from('hydrointel_sessions').insert({
    token_hash: hashToken(token),
    user_id: row.id,
    expires_at: expiresAt,
  });
  if (sessErr) throw new Error('Unable to create session.');

  return { user: mapSupabaseUser(row as SupabaseUserRow), token };
}

export async function getUserBySessionTokenAsync(
  token: string | null | undefined
): Promise<UserProfile | null> {
  if (!token) return null;
  const sb = getSupabaseAdmin();
  if (!sb) return getUserBySessionToken(token);

  const tHash = hashToken(token);
  const { data: sess, error: sessErr } = await sb
    .from('hydrointel_sessions')
    .select('user_id, expires_at')
    .eq('token_hash', tHash)
    .maybeSingle();

  if (sessErr || !sess) return null;
  if (new Date(sess.expires_at).getTime() <= Date.now()) {
    await sb.from('hydrointel_sessions').delete().eq('token_hash', tHash);
    return null;
  }

  const { data: user, error: userErr } = await sb
    .from('hydrointel_users')
    .select('*')
    .eq('id', sess.user_id)
    .maybeSingle();

  if (userErr || !user) return null;
  return mapSupabaseUser(user as SupabaseUserRow);
}

export async function revokeSessionTokenAsync(
  token: string | null | undefined
): Promise<void> {
  if (!token) return;
  const sb = getSupabaseAdmin();
  if (!sb) {
    revokeSessionToken(token);
    return;
  }
  await sb.from('hydrointel_sessions').delete().eq('token_hash', hashToken(token));
}

export async function updateUserProfileAsync(
  userId: string,
  updates: {
    fullName?: string;
    city?: string;
    organization?: string;
    preferences?: Partial<UserProfile['preferences']>;
  }
): Promise<UserProfile | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return updateUserProfile(userId, updates);

  const { data: current, error: curErr } = await sb
    .from('hydrointel_users')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (curErr || !current) return null;

  const nextPrefs = updates.preferences
    ? { ...(current.preferences ?? {}), ...updates.preferences }
    : current.preferences;

  const { data: updated, error: updErr } = await sb
    .from('hydrointel_users')
    .update({
      full_name: updates.fullName ? updates.fullName.trim() : current.full_name,
      city: updates.city ? updates.city.trim() : current.city,
      organization:
        typeof updates.organization === 'string'
          ? updates.organization.trim()
          : current.organization,
      preferences: nextPrefs,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
    .select('*')
    .single();

  if (updErr || !updated) return null;
  return mapSupabaseUser(updated as SupabaseUserRow);
}

export async function createResetCodeAsync(emailRaw: string): Promise<{ code: string } | null> {
  const sb = getSupabaseAdmin();
  if (!sb) return createResetCode(emailRaw);

  const email = emailRaw.trim().toLowerCase();
  const { data: user } = await sb
    .from('hydrointel_users')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (!user) return null;

  const code = String(crypto.randomInt(100000, 999999));
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  await sb.from('hydrointel_password_reset_codes').upsert({
    email,
    code_hash: hashToken(code),
    expires_at: expiresAt,
  });
  return { code };
}

export async function resetPasswordWithCodeAsync(
  emailRaw: string,
  code: string,
  newPassword: string
): Promise<{ ok: true } | { error: string }> {
  const sb = getSupabaseAdmin();
  if (!sb) return resetPasswordWithCode(emailRaw, code, newPassword);

  const email = emailRaw.trim().toLowerCase();
  const { data: entry } = await sb
    .from('hydrointel_password_reset_codes')
    .select('code_hash, expires_at')
    .eq('email', email)
    .maybeSingle();

  if (!entry || new Date(entry.expires_at).getTime() < Date.now()) {
    return { error: 'Invalid or expired reset verification code.' };
  }
  const submitted = Buffer.from(hashToken(code.trim()), 'hex');
  const expected = Buffer.from(entry.code_hash, 'hex');
  if (submitted.length !== expected.length || !crypto.timingSafeEqual(submitted, expected)) {
    return { error: 'Invalid or expired reset verification code.' };
  }

  const { data: user } = await sb
    .from('hydrointel_users')
    .select('id')
    .eq('email', email)
    .maybeSingle();
  if (!user) return { error: 'Account not found.' };

  const { salt, hash } = hashPassword(newPassword);
  await sb
    .from('hydrointel_users')
    .update({ password_salt: salt, password_hash: hash, updated_at: new Date().toISOString() })
    .eq('id', user.id);

  await sb.from('hydrointel_password_reset_codes').delete().eq('email', email);
  await sb.from('hydrointel_sessions').delete().eq('user_id', user.id);
  return { ok: true };
}

// --- Saved Predictions ---

export async function saveUserPredictionAsync(
  userId: string,
  prediction: PredictionResult
): Promise<PredictionResult> {
  const sb = getSupabaseAdmin();
  if (!sb) return saveUserPrediction(userId, prediction);

  const saved: PredictionResult = { ...prediction, savedToAccount: true };
  const { error } = await sb.from('hydrointel_predictions').upsert({
    id: saved.id,
    user_id: userId,
    location: saved.input.location,
    risk_category: saved.riskCategory,
    risk_score: saved.riskScore,
    model_used: saved.modelUsed,
    payload: saved,
    created_at: saved.createdAt,
  });
  if (error) throw new Error('Unable to save prediction to database.');
  return saved;
}

export async function getUserPredictionsAsync(userId: string): Promise<PredictionResult[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return getUserPredictions(userId);

  const { data, error } = await sb
    .from('hydrointel_predictions')
    .select('payload')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);

  if (error || !data) return [];
  return data.map((row) => row.payload as PredictionResult);
}

export async function deleteUserPredictionAsync(
  userId: string,
  predictionId: string
): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return deleteUserPrediction(userId, predictionId);

  const { data, error } = await sb
    .from('hydrointel_predictions')
    .delete()
    .eq('user_id', userId)
    .eq('id', predictionId)
    .select('id');

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

// --- Saved Reports ---

export async function saveUserReportAsync(
  userId: string,
  report: SavedReport
): Promise<SavedReport> {
  const sb = getSupabaseAdmin();
  if (!sb) return saveUserReport(userId, report);

  const { error } = await sb.from('hydrointel_reports').upsert({
    id: report.id,
    user_id: userId,
    prediction_id: report.predictionId,
    title: report.title,
    payload: report,
    created_at: report.createdAt,
  });
  if (error) throw new Error('Unable to save report to database.');
  return report;
}

export async function getUserReportsAsync(userId: string): Promise<SavedReport[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return getUserReports(userId);

  const { data, error } = await sb
    .from('hydrointel_reports')
    .select('payload')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !data) return [];
  return data.map((row) => row.payload as SavedReport);
}

export async function deleteUserReportAsync(userId: string, reportId: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return deleteUserReport(userId, reportId);

  const { data, error } = await sb
    .from('hydrointel_reports')
    .delete()
    .eq('user_id', userId)
    .eq('id', reportId)
    .select('id');

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

// --- Saved Locations ---

export async function getUserSavedLocationsAsync(userId: string): Promise<SavedLocationItem[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return getUserSavedLocations(userId);

  const { data, error } = await sb
    .from('hydrointel_saved_locations')
    .select('id, name, region, lat, lng, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    region: row.region,
    lat: row.lat,
    lng: row.lng,
    createdAt: row.created_at,
  }));
}

export async function saveUserLocationAsync(
  userId: string,
  loc: Omit<SavedLocationItem, 'id' | 'createdAt'>
): Promise<SavedLocationItem> {
  const sb = getSupabaseAdmin();
  if (!sb) return saveUserLocation(userId, loc);

  const cleanName = loc.name.trim();
  const { data: existing } = await sb
    .from('hydrointel_saved_locations')
    .select('id, name, region, lat, lng, created_at')
    .eq('user_id', userId)
    .ilike('name', cleanName)
    .maybeSingle();

  if (existing) {
    return {
      id: existing.id,
      name: existing.name,
      region: existing.region,
      lat: existing.lat,
      lng: existing.lng,
      createdAt: existing.created_at,
    };
  }

  const { data: inserted, error } = await sb
    .from('hydrointel_saved_locations')
    .insert({
      user_id: userId,
      name: cleanName,
      region: loc.region.trim() || 'Pakistan',
      lat: loc.lat,
      lng: loc.lng,
    })
    .select('id, name, region, lat, lng, created_at')
    .single();

  if (error || !inserted) throw new Error('Unable to save location to database.');
  return {
    id: inserted.id,
    name: inserted.name,
    region: inserted.region,
    lat: inserted.lat,
    lng: inserted.lng,
    createdAt: inserted.created_at,
  };
}

export async function deleteUserLocationAsync(userId: string, id: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return deleteUserLocation(userId, id);

  const { data, error } = await sb
    .from('hydrointel_saved_locations')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id');

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

// --- Personal Emergency Contacts ---

export async function getUserContactsAsync(userId: string): Promise<PersonalEmergencyContact[]> {
  const sb = getSupabaseAdmin();
  if (!sb) return getUserContacts(userId);

  const { data, error } = await sb
    .from('hydrointel_emergency_contacts')
    .select('id, name, relation, phone, notes')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(25);

  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    relation: row.relation,
    phone: row.phone,
    notes: row.notes ?? undefined,
  }));
}

export async function saveUserContactAsync(
  userId: string,
  contact: Omit<PersonalEmergencyContact, 'id'>
): Promise<PersonalEmergencyContact> {
  const sb = getSupabaseAdmin();
  if (!sb) return saveUserContact(userId, contact);

  const { data: inserted, error } = await sb
    .from('hydrointel_emergency_contacts')
    .insert({
      user_id: userId,
      name: contact.name.trim(),
      relation: contact.relation.trim(),
      phone: contact.phone.trim(),
      notes: contact.notes?.trim() || null,
    })
    .select('id, name, relation, phone, notes')
    .single();

  if (error || !inserted) throw new Error('Unable to save emergency contact.');
  return {
    id: inserted.id,
    name: inserted.name,
    relation: inserted.relation,
    phone: inserted.phone,
    notes: inserted.notes ?? undefined,
  };
}

export async function deleteUserContactAsync(userId: string, id: string): Promise<boolean> {
  const sb = getSupabaseAdmin();
  if (!sb) return deleteUserContact(userId, id);

  const { data, error } = await sb
    .from('hydrointel_emergency_contacts')
    .delete()
    .eq('user_id', userId)
    .eq('id', id)
    .select('id');

  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}
