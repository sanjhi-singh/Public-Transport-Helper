/**
 * Sample frontend connector for Public Transport Helper (PRD v1.1)
 * Keeps the JWT access token in JS memory (avoiding localStorage token leakage)
 * and sends `Authorization: Bearer <token>` on authenticated requests.
 */

const API_BASE_URL = 'http://127.0.0.1:8000';

let inMemoryAccessToken = null;

export function setAuthToken(token) {
  inMemoryAccessToken = token || null;
}

export function clearAuthToken() {
  inMemoryAccessToken = null;
}

async function apiRequest(path, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (inMemoryAccessToken) {
    headers.Authorization = `Bearer ${inMemoryAccessToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Request failed (${response.status})`);
  }
  return data;
}

// 1. Hydrate stops, routes, route_stops, departures, lost_and_found, feedback, emergency_contacts
export async function loadBootstrapData() {
  return apiRequest('/api/bootstrap');
}

// 2. User Sign-Up (returns { access_token, token_type, user })
export async function signupUser({ name, email, password }) {
  const result = await apiRequest('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  setAuthToken(result.access_token);
  return result;
}

// 3. User Login (returns { access_token, token_type, user })
export async function loginUser({ email, password }) {
  const result = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setAuthToken(result.access_token);
  return result;
}

// 4. Fetch logged-in user profile
export async function fetchCurrentUser() {
  return apiRequest('/api/auth/me');
}

// 5. Persist language / high-contrast preferences
export async function saveUserPreferences({ preferred_language, high_contrast_mode }) {
  return apiRequest('/api/auth/preferences', {
    method: 'PATCH',
    body: JSON.stringify({ preferred_language, high_contrast_mode }),
  });
}

// 6. Manage saved routes (favourites) with Bearer token
export async function fetchFavourites() {
  return apiRequest('/api/favourites');
}

export async function addFavouriteRoute(routeId) {
  return apiRequest(`/api/favourites/${routeId}`, { method: 'POST' });
}

export async function removeFavouriteRoute(routeId) {
  return apiRequest(`/api/favourites/${routeId}`, { method: 'DELETE' });
}
