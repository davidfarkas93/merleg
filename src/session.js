export const SESSION_KEY = 'merleg.actual-session.v1';

export function readSession(storage, serverURL) {
  try {
    const value = JSON.parse(storage.getItem(SESSION_KEY));
    if (value?.serverURL === serverURL && typeof value.token === 'string' && value.token && typeof value.groupId === 'string' && value.groupId) return value;
  } catch { /* Missing, invalid, or unavailable browser storage. */ }
  return null;
}

export function saveSession(storage, session) {
  try { storage.setItem(SESSION_KEY, JSON.stringify(session)); return true; }
  catch { return false; }
}

export function clearSession(storage) {
  try { storage.removeItem(SESSION_KEY); } catch { /* Storage may be disabled. */ }
}

export async function requestSessionToken(serverURL, password, fetcher = fetch) {
  const response = await fetcher(`${serverURL.replace(/\/$/, '')}/account/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password, loginMethod: 'password' }),
  });
  let result;
  try { result = await response.json(); } catch { throw new Error('Az Actual szerver válasza nem értelmezhető.'); }
  if (!response.ok || result.status !== 'ok' || typeof result.data?.token !== 'string' || !result.data.token) {
    const error = new Error('Nem sikerült bejelentkezni az Actual szerverre.');
    error.code = result.reason || result.description || 'login-failed';
    throw error;
  }
  return result.data.token;
}
