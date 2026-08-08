// ============================================================
// App configuration.
//
// This is the single source of truth for the backend URL that
// every component uses. To point the app at a different backend,
// edit the .env file at the project root (recommended) — or, for
// a hardcoded default, change the fallback values below.
// ============================================================

const PROTOCOL = process.env.REACT_APP_API_PROTOCOL || 'http';
const HOST = process.env.REACT_APP_API_HOST || 'localhost';
const PORT = process.env.REACT_APP_API_PORT || '8081';

// If REACT_APP_API_URL is set in .env, it takes priority over the
// protocol/host/port pieces above.
export const API_BASE_URL =
  process.env.REACT_APP_API_URL || `${PROTOCOL}://${HOST}:${PORT}`;
