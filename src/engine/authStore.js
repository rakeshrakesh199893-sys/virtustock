// Local multi-user authentication and investor profile store

const USERS_KEY = 'virtustock_users_v1';
const SESSION_KEY = 'virtustock_session_v1';

// Deterministic lightweight hash for local demo auth (supports offline/HTTP contexts)
export function hashPassword(password) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < password.length; i += 1) {
    const ch = password.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16)}-${(h1 >>> 0).toString(16)}`;
}

const DEFAULT_DEMO_USER = {
  id: 'usr-demo-trader',
  name: 'Demo Trader',
  email: 'demo@virtustock.edu',
  regId: '25MID0110',
  experienceLevel: 'Beginner',
  riskTolerance: 'Moderate',
  defaultOrderQty: 5,
  passwordHash: hashPassword('Virtu@2026'),
  createdAt: Date.now(),
};

export function loadUsers() {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) {
      localStorage.setItem(USERS_KEY, JSON.stringify([DEFAULT_DEMO_USER]));
      return [DEFAULT_DEMO_USER];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem(USERS_KEY, JSON.stringify([DEFAULT_DEMO_USER]));
      return [DEFAULT_DEMO_USER];
    }
    return parsed;
  } catch {
    return [DEFAULT_DEMO_USER];
  }
}

function saveUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

export function getActiveSessionUser() {
  try {
    const sessionId = localStorage.getItem(SESSION_KEY);
    if (!sessionId) return null;
    const users = loadUsers();
    return users.find((u) => u.id === sessionId) || null;
  } catch {
    return null;
  }
}

export function setActiveSessionUser(userId) {
  if (!userId) {
    localStorage.removeItem(SESSION_KEY);
  } else {
    localStorage.setItem(SESSION_KEY, userId);
  }
}

export function signInWithEmail({ email, password }) {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !password) {
    return { ok: false, error: 'Enter both your email and password.' };
  }
  const users = loadUsers();
  const match = users.find((u) => u.email.toLowerCase() === cleanEmail);
  if (!match) {
    return { ok: false, error: 'No account found with that email address.' };
  }
  if (match.passwordHash !== hashPassword(password)) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }
  setActiveSessionUser(match.id);
  return { ok: true, user: match };
}

export function signInAsDemoUser() {
  const users = loadUsers();
  let demo = users.find((u) => u.id === DEFAULT_DEMO_USER.id);
  if (!demo) {
    demo = DEFAULT_DEMO_USER;
    saveUsers([demo, ...users]);
  }
  setActiveSessionUser(demo.id);
  return { ok: true, user: demo };
}

export function registerAccount({
  name,
  email,
  password,
  regId = '',
  experienceLevel = 'Beginner',
  riskTolerance = 'Moderate',
}) {
  const cleanName = (name || '').trim();
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanName) return { ok: false, error: 'Enter your full name.' };
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  if (!password || password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }

  const users = loadUsers();
  if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return { ok: false, error: 'An account with this email already exists.' };
  }

  const newUser = {
    id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    email: cleanEmail,
    regId: (regId || '').trim(),
    experienceLevel,
    riskTolerance,
    defaultOrderQty: 5,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
  };

  saveUsers([...users, newUser]);
  setActiveSessionUser(newUser.id);
  return { ok: true, user: newUser };
}

export function updateUserProfile(userId, updates) {
  const users = loadUsers();
  let updatedUser = null;
  const nextUsers = users.map((u) => {
    if (u.id !== userId) return u;
    updatedUser = {
      ...u,
      name: (updates.name ?? u.name).trim() || u.name,
      regId: updates.regId !== undefined ? updates.regId.trim() : u.regId,
      experienceLevel: updates.experienceLevel ?? u.experienceLevel,
      riskTolerance: updates.riskTolerance ?? u.riskTolerance,
      defaultOrderQty: Math.max(1, Math.floor(Number(updates.defaultOrderQty ?? u.defaultOrderQty) || 5)),
    };
    if (updates.newPassword && updates.newPassword.length >= 6) {
      updatedUser.passwordHash = hashPassword(updates.newPassword);
    }
    return updatedUser;
  });
  saveUsers(nextUsers);
  return updatedUser;
}

export function getPortfolioStorageKey(userId) {
  return `virtustock_portfolio_${userId || 'default'}_v2`;
}
