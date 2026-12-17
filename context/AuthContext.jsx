'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useLiveSync } from './LiveSyncContext';

const AuthContext = createContext();

// Session tokens are "<base64url JSON>.<signature>"; the payload carries
// `exp` (ms). Reading it client-side is only a convenience check, the
// server still verifies the signature on every request.
function tokenExpired(token) {
  try {
    const part = String(token).split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(part + '='.repeat((4 - (part.length % 4)) % 4)));
    return !payload.exp || Date.now() > payload.exp;
  } catch {
    return true;
  }
}

export function AuthProvider({ children }) {
  const liveEvent = useLiveSync();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('chase_auth_token');
    const savedUser = localStorage.getItem('chase_user_profile');
    if (savedToken && savedUser) {
      if (tokenExpired(savedToken)) {
        // The server would reject it anyway; showing the dashboard with a
        // dead token just makes every admin action silently fail.
        localStorage.removeItem('chase_auth_token');
        localStorage.removeItem('chase_user_profile');
      } else {
        try {
          setToken(savedToken);
          setUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem('chase_auth_token');
          localStorage.removeItem('chase_user_profile');
        }
      }
    }
    setLoading(false);
  }, []);

  const persist = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('chase_auth_token', newToken);
    localStorage.setItem('chase_user_profile', JSON.stringify(newUser));
  };

  const login = async (email, password) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, code: data.code, error: data.error || 'Sign in failed.' };
      }
      persist(data.token, data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: 'Network error while signing in.' };
    }
  };

  const register = async (profile) => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(profile)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Registration failed.' };
      }
      persist(data.token, data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: 'Network error while registering.' };
    }
  };

  // Forgot password. step 'send' emails a code; step 'reset' sets the new
  // password with that code and signs the member in.
  const forgotPassword = async (payload) => {
    try {
      const res = await fetch('/api/auth/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Something went wrong.' };
      }
      if (data.token) persist(data.token, data.user);
      return { success: true, user: data.user, sentTo: data.sentTo };
    } catch (err) {
      return { success: false, error: 'Network error. Check your connection and try again.' };
    }
  };

  const adminLogin = async (email, password) => {
    try {
      const res = await fetch('/api/auth/admin-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        return { success: false, error: data.error || 'Admin sign in failed.' };
      }
      persist(data.token, data.user);
      return { success: true, user: data.user };
    } catch (err) {
      return { success: false, error: 'Network error while signing in.' };
    }
  };

  // Keeps the signed-in runner's saved profile in step with the server.
  const refreshStatus = useCallback(async () => {
    if (!user?.email || user.role === 'admin' || !token) return;
    try {
      const res = await fetch('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        const latest = data.users.find((u) => u.email === user.email);
        if (latest && (latest.status !== user.status || latest.role !== user.role)) {
          persist(token, latest);
        }
      }
    } catch (err) {
      // silent — non-critical background refresh
    }
  }, [user, token]);

  useEffect(() => {
    if (liveEvent?.types?.includes('users')) refreshStatus();
  }, [liveEvent, refreshStatus]);

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('chase_auth_token');
    localStorage.removeItem('chase_user_profile');
  };

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      login,
      register,
      adminLogin,
      startSession: persist,
      forgotPassword,
      refreshStatus,
      logout,
      isAdmin: user?.role === 'admin'
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
