'use client';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { CONNECT_ENABLED } from '../lib/connect';
import AdminLoginForm from './AdminLoginForm';
import SearchSheet from './SearchSheet';
import { ChristmasLights } from './ChristmasTheme';
import {
  Shield, LogOut, ChevronRight, X, LogIn, Home, CalendarDays, Gamepad2,
  User, History, AtSign, MessageCircle, LayoutDashboard, SlidersHorizontal, Heart, Moon, Sun, Dumbbell, IdCard, Search
} from 'lucide-react';

export const INSTAGRAM_URL = 'https://www.instagram.com/thechaseeclub/';
export const WHATSAPP_URL = 'https://chat.whatsapp.com/FragqSRzuKQIxEHsNAs9EQ';

// Runs before paint in the browser, so the tab marker can start at the tab
// you came from without a visible jump; plain useEffect on the server.
const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
const TAB_KEY = 'chase_tab_idx';

function firstNameOf(name = '') {
  return name.trim().split(/\s+/)[0] || 'Account';
}

function initialsOf(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'R';
}

// Site header (Design Brief): the wordmark on the left; one gold text link and
// the light/dark button on the right. On phones a bottom tab bar holds Home, Runs (Control for
// the Club Admin), Games, Hybrid and Profile; Profile opens the account sheet.
export default function Navbar({ onOpenLogin, nameNote }) {
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [finding, setFinding] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const pages = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/events', label: 'Runs', icon: CalendarDays },
    { href: '/events?view=past', label: 'Past runs', icon: History },
    { href: '/games', label: 'Games', icon: Gamepad2 },
    { href: '/hybrid', label: 'Hybrid', icon: Dumbbell },
    ...(CONNECT_ENABLED ? [{ href: '/connect', label: 'Connect', icon: Heart }] : [])
  ];
  // The three worlds lead the header; everything else is quieter, beside them.
  const worlds = pages.filter((p) => ['/events', '/hybrid', '/connect'].includes(p.href));
  const isActive = (href) => (href === '/' ? pathname === '/' : href === '/events' ? pathname === '/events' : href === '/games' ? pathname === '/games' : href === '/connect' || href === '/hybrid' ? pathname?.startsWith(href) : false);

  // Bottom tabs. The Club Admin gets the admin portal (every run, every
  // request) in the place of Runs, labelled Control.
  const tabs = [
    { href: '/', label: 'Home', icon: Home },
    isAdmin
      ? { href: '/admin', label: 'Control', icon: SlidersHorizontal }
      : { href: '/events', label: 'Runs', icon: CalendarDays },
    { href: '/games', label: 'Games', icon: Gamepad2 },
    { href: '/hybrid', label: 'Hybrid', icon: Dumbbell },
    ...(isAdmin || !CONNECT_ENABLED ? [] : [{ href: '/connect', label: 'Connect', icon: Heart }])
  ];
  const tabActive = (href) => (href === '/' ? pathname === '/' : pathname?.startsWith(href));
  const pageIndex = tabs.findIndex((t) => tabActive(t.href));
  const profileIndex = tabs.length;
  // While the profile sheet is open the marker sits on Profile.
  const markerIndex = accountOpen ? profileIndex : pageIndex;
  const markerRef = useRef(null);

  // Every page renders its own Navbar, so remember which tab was active and
  // slide the marker from there to the new tab after navigation.
  useIsoLayoutEffect(() => {
    const el = markerRef.current;
    let prev = null;
    try {
      prev = sessionStorage.getItem(TAB_KEY);
      sessionStorage.setItem(TAB_KEY, String(pageIndex));
    } catch {
      // storage blocked: the marker just appears in place
    }
    const from = prev === null ? NaN : Number(prev);
    if (!el || pageIndex < 0 || !(from >= 0) || from === pageIndex) return undefined;
    el.style.transition = 'none';
    el.style.setProperty('--tab-index', String(from));
    el.getBoundingClientRect();
    const raf = requestAnimationFrame(() => {
      el.style.transition = '';
      el.style.setProperty('--tab-index', String(pageIndex));
    });
    return () => cancelAnimationFrame(raf);
  }, [pageIndex]);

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

  const initials = user ? initialsOf(user.name) : '';

  return (
    <>
      {showAdminLogin && (
        <AdminLoginForm onClose={() => setShowAdminLogin(false)} onSuccess={handleAdminLoginSuccess} />
      )}

      {finding && <SearchSheet onClose={() => setFinding(false)} />}

      {accountOpen && (
        <div className="sheet-overlay" onClick={closeAccount}>
          <div className="sheet menu-sheet" role="dialog" aria-modal="true" aria-label="Profile" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-grabber" />
            <button type="button" className="icon-btn sheet-close" onClick={closeAccount} aria-label="Close">
              <X size={18} />
            </button>

            <div className="menu-head">
              <span className="menu-avatar" aria-hidden="true">
                {user ? initials : <User size={22} strokeWidth={1.6} />}
              </span>
              <div className="menu-who">
                <span className="tc-label">{user ? (isAdmin ? 'Club Admin' : 'Member') : 'Welcome, runner'}</span>
                <div className="menu-name">{user ? user.name : 'The Chase Club'}</div>
                {user && <div className="menu-meta">{user.email || (user.phone ? `+91 ${user.phone}` : '')}</div>}
              </div>
            </div>

            {!user && (
              <button type="button" onClick={openLogin} className="btn btn-accent btn-block menu-cta">
                <LogIn size={16} /><span>Join free / Sign in</span>
              </button>
            )}

            {isAdmin && (
              <Link href="/admin" className="btn btn-accent btn-block menu-cta" onClick={closeAccount}>
                <LayoutDashboard size={16} /><span>Open admin portal</span>
              </Link>
            )}

            <nav className="menu-list" aria-label="Pages">
              {pages.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="menu-row" onClick={closeAccount}>
                  <span className="menu-row-main"><Icon size={17} strokeWidth={1.7} />{label}</span>
                  <ChevronRight size={16} />
                </Link>
              ))}
              {user && !isAdmin && (
                <Link href="/hybrid/me" className="menu-row" onClick={closeAccount}>
                  <span className="menu-row-main"><IdCard size={17} strokeWidth={1.7} />My Chase ID</span>
                  <ChevronRight size={16} />
                </Link>
              )}
              {!isAdmin && pathname !== '/admin' && (
                <button type="button" className="menu-row" onClick={() => { closeAccount(); setShowAdminLogin(true); }}>
                  <span className="menu-row-main"><Shield size={17} strokeWidth={1.7} />Admin login</span>
                  <ChevronRight size={16} />
                </button>
              )}
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="menu-row">
                <span className="menu-row-main"><AtSign size={17} strokeWidth={1.7} />Instagram</span>
                <ChevronRight size={16} />
              </a>
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className="menu-row">
                <span className="menu-row-main"><MessageCircle size={17} strokeWidth={1.7} />WhatsApp community</span>
                <ChevronRight size={16} />
              </a>
            </nav>

            {user && (
              <button type="button" onClick={() => { closeAccount(); logout(); }} className="tc-link menu-signout">
                <LogOut size={14} /> Sign out
              </button>
            )}
          </div>
        </div>
      )}

      <header className="tc-header">
        <div className="container tc-header-inner">
          <Link href="/" className="tc-wordmark" aria-label="The Chase Club home"><span className="tc-mark" aria-hidden="true" />The Chase Club</Link>

          <nav className="tc-worlds" aria-label="Primary">
            {worlds.map(({ href, label }) => (
              <Link key={href} href={href} className={isActive(href) ? 'active' : ''} aria-current={isActive(href) ? 'page' : undefined}>{label}</Link>
            ))}
          </nav>

          <nav className="tc-header-nav" aria-label="More">
            <Link href="/games" className={isActive('/games') ? 'active' : ''}>Games</Link>
            {isAdmin && <Link href="/admin" className={pathname?.startsWith('/admin') ? 'active' : ''}>Admin</Link>}
          </nav>

          <div className="tc-header-right">
            <button type="button" className="tc-icon-btn" onClick={() => setFinding(true)} aria-label="Search" aria-haspopup="dialog"><Search size={20} strokeWidth={1.8} /></button>
            {user ? (
              <button type="button" className="tc-icon-btn" onClick={() => setAccountOpen(true)} aria-label={`${firstNameOf(user.name)}${nameNote ? `, ${nameNote}` : ''}: open profile`} title={nameNote || firstNameOf(user.name)} aria-haspopup="dialog">
                <span className="tc-avatar">{initials}</span>
              </button>
            ) : (
              <button type="button" className="tc-link tc-header-cta" onClick={openLogin}>Join free</button>
            )}
            {/* Both icons are in the HTML; CSS shows the one for the current theme. */}
            <button
              type="button"
              className="tc-theme-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
            >
              <Moon size={19} strokeWidth={1.7} className="theme-moon" aria-hidden="true" />
              <Sun size={19} strokeWidth={1.7} className="theme-sun" aria-hidden="true" />
            </button>
          </div>
        </div>
        <ChristmasLights />
      </header>

      {/* Bottom tab bar (phones and tablets) */}
      <nav className="tc-tabbar" aria-label="Main">
        <div className={`tc-tabbar-inner ${tabs.length > 4 ? 'six' : ''}`} style={{ '--tab-count': tabs.length + 1 }}>
          <span
            ref={markerRef}
            className={`tc-tab-marker ${markerIndex < 0 ? 'hidden' : ''}`}
            style={{ '--tab-index': Math.max(markerIndex, 0) }}
            aria-hidden="true"
          />
          {tabs.map(({ href, label, icon: Icon }, i) => {
            const on = !accountOpen && i === pageIndex;
            return (
              <Link
                key={href}
                href={href}
                className={`tc-tab ${href === '/hybrid' ? 'hybrid' : ''} ${on ? 'on' : ''}`}
                aria-current={i === pageIndex ? 'page' : undefined}
              >
                <span className="tc-tab-icon"><Icon size={21} strokeWidth={on ? 2 : 1.6} /></span>
                <span className="tc-tab-label">{label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            className={`tc-tab ${accountOpen ? 'on' : ''}`}
            onClick={() => setAccountOpen(true)}
            aria-haspopup="dialog"
          >
            <span className="tc-tab-icon">
              {user ? <span className="tc-tab-avatar">{initials}</span> : <User size={21} strokeWidth={accountOpen ? 2 : 1.6} />}
            </span>
            <span className="tc-tab-label">Profile</span>
          </button>
        </div>
      </nav>
    </>
  );
}
