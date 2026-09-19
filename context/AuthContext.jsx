'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useLiveSync } from './LiveSyncContext';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const liveEvent = useLiveSync();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('chase_auth_token');
    const savedUser = localStorage.getItem('chase_user_profile');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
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

  // Re-checks the signed-in runner's approval status against the server
  // (used so a pending runner sees their approval the moment it happens).
  const refreshStatus = useCallback(async () => {
    if (!user?.email || user.role === 'admin') return;
    try {
      const res = await fetch('/api/users');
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

  // Instant unlock: the moment admin approves/denies anyone, every signed-in
  // runner's own tab re-checks its status and updates without a refresh.
  useEffect(() => {
    if (liveEvent?.type === 'users') refreshStatus();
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
      refreshStatus,
      logout,
      isAdmin: user?.role === 'admin',
      isApproved: user?.status === 'approved',
      isPending: user?.status === 'pending',
      isDenied: user?.status === 'denied'
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
