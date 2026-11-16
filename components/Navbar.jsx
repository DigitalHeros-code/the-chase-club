'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AdminLoginForm from './AdminLoginForm';
import {
  Sun, Moon, Shield, User, LogOut, Home, CalendarDays, Gamepad2,
  ChevronRight, X, LogIn, AtSign, MessageCircle
} from 'lucide-react';

const INSTAGRAM_URL = 'https://www.instagram.com/thechaseeclub/';
const WHATSAPP_URL = 'https://chat.whatsapp.com/FragqSRzuKQIxEHsNAs9EQ';

// Runs before paint in the browser, so the tab pill can start at the tab
// you came from without a visible jump; plain useEffect on the server.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const TAB_KEY = 'chase_tab_idx';

function initialsOf(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'R';
}

// App chrome for every page: a glass app bar on top and, on phones, a
// floating glass tab bar at the bottom. The account sheet replaces the old
// hamburger drawer and holds sign-in, theme, admin access and sign-out.
export default function Navbar({ onOpenRegister, onOpenLogin }) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, isAdmin } = useAuth();
  const [accountOpen, setAccountOpen] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const tabs = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/events', label: 'Runs', icon: CalendarDays },
    { href: '/games', label: 'Games', icon: Gamepad2 },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: Shield }] : [])
  ];
  const isActive = (href) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));
  const activeIndex = tabs.findIndex((t) => isActive(t.href));
  const tabCount = tabs.length + 1; // + the Me / Sign In button
  const indicatorRef = useRef(null);

  // Every page renders its own Navbar, so remember which tab was active and
  // slide the pill from there to the new tab after navigation.
  useIsoLayoutEffect(() => {
    const el = indicatorRef.current;
    let prev = null;
    try {
      prev = sessionStorage.getItem(TAB_KEY);
      sessionStorage.setItem(TAB_KEY, String(activeIndex));
    } catch {
      // storage blocked: the pill just appears in place
    }
    const from = prev === null ? NaN : Number(prev);
    if (!el || activeIndex < 0 || !(from >= 0) || from === activeIndex) return undefined;
    el.style.transition = 'none';
    el.style.setProperty('--tab-index', String(from));
    el.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      el.style.transition = '';
      el.style.setProperty('--tab-index', String(activeIndex));
    });
    return () => cancelAnimationFrame(raf);
  }, [activeIndex]);

  const closeAccount = () => setAccountOpen(false);

  const openLogin = () => {
    closeAccount();
    if (onOpenLogin) onOpenLogin();
    else router.push('/login');
  };

  const handleAdminLoginSuccess = () => {
    setShowAdminLogin(false);
    router.push('/admin');
  };

  const statusPill = user
    ? user.role === 'admin'
      ? { cls: 'admin', label: 'Admin' }
      : { cls: 'approved', label: 'Member' }
    : null;

  const initials = user ? initialsOf(user.name) : '';

  return (
    <>
      {showAdminLogin && (
        <AdminLoginForm onClose={() => setShowAdminLogin(false)} onSuccess={handleAdminLoginSuccess} />
      )}

      {accountOpen && (
        <div className="sheet-overlay" onClick={closeAccount}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Account" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grabber" />
            <button type="button" className="icon-btn sheet-close" onClick={closeAccount} aria-label="Close">
              <X size={18} />
            </button>

            {user ? (
              <div className="profile-head">
                <div className="avatar-lg">{initials}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="profile-name">{user.name}</div>
                  <div className="profile-meta">{user.email || (user.phone ? `+91 ${user.phone}` : '')}</div>
                  {statusPill && <span className={`status-pill ${statusPill.cls}`}>{statusPill.label}</span>}
                </div>
              </div>
            ) : (
              <div className="profile-head">
                <div className="avatar-lg ghost"><User size={24} /></div>
                <div>
                  <div className="profile-name">Welcome, runner</div>
                  <div className="profile-meta" style={{ wordBreak: 'normal' }}>Sign up free, then request to join a run.</div>
                </div>
              </div>
            )}

            {!user && (
              <button type="button" onClick={openLogin} className="btn btn-accent btn-block">
                <LogIn size={17} /><span>Sign In / Register</span>
              </button>
            )}

            <div className="list-group">
              <button type="button" className="list-row" onClick={toggleTheme} role="switch" aria-checked={theme === 'dark'}>
                <span className="list-icon">{theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />}</span>
                <span className="list-label">Dark Mode</span>
                <span className={`switch ${theme === 'dark' ? 'on' : ''}`} aria-hidden="true"><span className="switch-knob" /></span>
              </button>

              {isAdmin ? (
                <Link href="/admin" className="list-row" onClick={closeAccount}>
                  <span className="list-icon"><Shield size={16} /></span>
                  <span className="list-label">Admin Control Centre</span>
                  <ChevronRight size={18} className="list-chevron" />
                </Link>
              ) : pathname !== '/admin' && (
                <button type="button" className="list-row" onClick={() => { closeAccount(); setShowAdminLogin(true); }}>
                  <span className="list-icon"><Shield size={16} /></span>
                  <span className="list-label">Admin Login</span>
                  <ChevronRight size={18} className="list-chevron" />
                </button>
              )}

              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="list-row">
                <span className="list-icon"><AtSign size={16} /></span>
                <span className="list-label">Follow @thechaseeclub</span>
                <ChevronRight size={18} className="list-chevron" />
              </a>

              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="list-row">
                <span className="list-icon"><MessageCircle size={16} /></span>
                <span className="list-label">Join the WhatsApp Community</span>
                <ChevronRight size={18} className="list-chevron" />
              </a>
            </div>

            {user && (
              <button type="button" onClick={() => { closeAccount(); logout(); }} className="btn btn-secondary btn-block btn-danger-soft">
                <LogOut size={16} /><span>Sign Out</span>
              </button>
            )}
          </div>
        </div>
      )}

      <header className="app-bar">
        <div className="container app-bar-inner">
          <Link href="/" className="brand" aria-label="The Chase Club home">
            <div className="brand-logo">
              <img src="/assets/chase-club-logo.jpg" alt="" />
            </div>
            <div className="brand-text">
              <span className="brand-title">The Chase Club</span>
              <span className="brand-sub">DELHI · DAWN CREW</span>
            </div>
          </Link>

          <nav className="app-bar-links" aria-label="Primary">
            {tabs.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className={isActive(href) ? 'active' : ''}>
                <Icon size={15} />{label}
              </Link>
            ))}
          </nav>

          <div className="app-bar-tools">
            <button
              type="button"
              onClick={toggleTheme}
              className="icon-btn"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className={`avatar-btn ${user ? 'signed-in' : ''}`}
              aria-label="Account"
            >
              {user ? initials : <User size={18} />}
            </button>
          </div>
        </div>
      </header>

      <nav className="tab-bar" aria-label="Primary">
        <span
          ref={indicatorRef}
          className={`tab-indicator ${activeIndex < 0 ? 'hidden' : ''}`}
          style={{ '--tab-count': tabCount, '--tab-index': Math.max(activeIndex, 0) }}
          aria-hidden="true"
        />
        {tabs.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`tab-item ${isActive(href) ? 'current' : ''}`} aria-current={isActive(href) ? 'page' : undefined}>
            <span className="tab-icon"><Icon size={21} strokeWidth={isActive(href) ? 2.4 : 2} /></span>
            <span>{label}</span>
          </Link>
        ))}
        <button type="button" className={`tab-item ${accountOpen ? 'active' : ''}`} onClick={() => setAccountOpen(true)}>
          <span className="tab-icon">
            {user ? <span className="tab-avatar">{initials}</span> : <User size={21} />}
          </span>
          <span>{user ? 'Me' : 'Sign In'}</span>
        </button>
      </nav>
    </>
  );
}
