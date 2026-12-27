// Vite exposes these settings to every browser. Never use credentials here.
export const serverURL = import.meta.env?.VITE_ACTUAL_SERVER_URL || 'http://127.0.0.1:5006';
export const actualUrl = import.meta.env?.VITE_ACTUAL_WEB_URL || serverURL;
export const budgetNotice = JSON.parse(import.meta.env?.VITE_BUDGET_NOTICE || 'null');
