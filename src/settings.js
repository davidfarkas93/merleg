// Every value here is browser-visible. Never include tokens or passwords.
export function resolveSettings(runtime, env = {}) {
  const serverURL = runtime.serverURL || env.VITE_ACTUAL_SERVER_URL || 'http://127.0.0.1:5006';
  return {
    serverURL,
    actualUrl: runtime.actualUrl || (runtime.serverURL ? serverURL : env.VITE_ACTUAL_WEB_URL || serverURL),
    accountMap: runtime.accountMap ?? JSON.parse(env.VITE_ACCOUNT_MAP || '{}'),
    budgetNotice: Object.hasOwn(runtime, 'budgetNotice') ? runtime.budgetNotice : JSON.parse(env.VITE_BUDGET_NOTICE || 'null'),
  };
}

if (typeof window !== 'undefined' && !globalThis.MERLEG_CONFIG) {
  throw new Error('Missing /runtime.js configuration');
}

export const { serverURL, actualUrl, accountMap, budgetNotice } =
  resolveSettings(globalThis.MERLEG_CONFIG || {}, import.meta.env);
