/**
 * Session store — the logged-in Numen user (persisted across launches).
 * Mirrors the web app's auth: an access token used as `Authorization: Bearer`
 * plus the email used as the `username` query param the legacy endpoints expect.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export type NumenUser = {
  name: string;
  email: string;
  token: string;
  role: string;
  userId: string;
};

const KEY = 'numen_user';

let cached: NumenUser | null = null;

export async function loadSession(): Promise<NumenUser | null> {
  if (cached) return cached;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cached = raw ? (JSON.parse(raw) as NumenUser) : null;
  } catch {
    cached = null;
  }
  return cached;
}

export async function saveSession(user: NumenUser): Promise<void> {
  cached = user;
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(user));
  } catch {
    /* storage unavailable */
  }
}

export async function clearSession(): Promise<void> {
  cached = null;
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function getCachedUser(): NumenUser | null {
  return cached;
}
