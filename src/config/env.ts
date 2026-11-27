/**
 * DevCollab Frontend Environment Configuration
 * Reads from Vite environment variables (VITE_*) with clean fallbacks.
 */

// Base API endpoint for DevCollab REST services (e.g. '/api' or 'http://localhost:5000/api')
export const API_BASE: string = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_BASE_API ||
  '/api'
).replace(/\/+$/, '');

// Backend server root URL (e.g. 'http://localhost:5000')
export const BACKEND_URL: string = (
  import.meta.env.VITE_BACKEND_URL ||
  (API_BASE.startsWith('http') ? API_BASE.replace(/\/api$/, '') : 'http://localhost:5000')
).replace(/\/+$/, '');

// Smart Git HTTP clone URL prefix
export const GIT_SERVER_URL: string = `${BACKEND_URL}/git`;

// Optional Supabase credentials (if querying Supabase directly from frontend)
export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY || '';
