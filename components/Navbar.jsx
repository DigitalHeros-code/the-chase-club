'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import AdminLoginForm from './AdminLoginForm';
import { Sun, Moon, Shield, User, LogOut, Menu, X, Calendar } from 'lucide-react';

export default function Navbar({ onOpenRegister, onOpenLogin }) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout, isAdmin, isApproved, isPending } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const openLogin = () => {
    setMobileMenuOpen(false);
    if (onOpenLogin) onOpenLogin();
  };

  const handleAdminLoginSuccess = () => {
    setShowAdminLogin(false);
    router.push('/admin');
  };

  return (
    <>
      {showAdminLogin && (
        <AdminLoginForm onClose={() => setShowAdminLogin(false)} onSuccess={handleAdminLoginSuccess} />
      )}
      <header className="site-navbar">
      <div className="container nav-flex">
        <Link href="/" className="nav-brand">
          <div className="brand-logo-large">
            <img src="/assets/chase-club-logo.jpg" alt="The Chase Club Logo" />
          </div>
          <div className="brand-text-block">
            <span className="brand-title">The Chase Club</span>
            <span className="brand-city">DELHI &bull; DAWN CREW</span>
          </div>
        </Link>

        <nav className="nav-menu-desktop">
          <Link href="/" className={`nav-link ${pathname === '/' ? 'active' : ''}`}>Home</Link>
          <Link href="/events" className={`nav-link ${pathname === '/events' ? 'active' : ''}`}>
            <Calendar size={14} style={{ marginRight: 4, verticalAlign: 'text-bottom' }} />
            Events
          </Link>
          <Link href="/#purpose" className="nav-link">About</Link>
          <Link href="/#community" className="nav-link">Community</Link>
          {isAdmin && (
            <Link href="/admin" className={`nav-link admin-pill ${pathname === '/admin' ? 'active' : ''}`}>
              <Shield size={14} /> Admin
            </Link>
          )}
        </nav>

        <div className="nav-tools-desktop">
          <button
            onClick={toggleTheme}
            className="theme-toggle-btn"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>

          {user ? (
            <div className="user-dropdown">
              <div className="user-badge">
                <User size={13} />
                <span>{user.name?.split(' ')[0]}</span>
                {user.role === 'admin' && <span className="admin-tag">ADMIN</span>}
                {isPending && <span className="status-chip">PENDING</span>}
              </div>
              <button onClick={logout} className="logout-btn" title="Sign Out">
                <LogOut size={15} />
              </button>
            </div>
          ) : onOpenLogin ? (
            <button onClick={onOpenLogin} className="btn btn-secondary btn-sm">
              Sign In
            </button>
          ) : (
            <Link href="/login" className="btn btn-secondary btn-sm">
              Sign In
            </Link>
          )}

          {isApproved && onOpenRegister && (
            <button onClick={onOpenRegister} className="btn btn-primary btn-sm">
              <span>Join Next Run</span>
            </button>
          )}

          {!isAdmin && pathname !== '/admin' && (
            <button
              onClick={() => setShowAdminLogin(true)}
              className="theme-toggle-btn"
              title="Admin Login"
            >
              <Shield size={16} />
            </button>
          )}
        </div>

        <button className="mobile-hamburger" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
          {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="mobile-drawer">
          <Link href="/" onClick={() => setMobileMenuOpen(false)} className="mobile-nav-link">Home</Link>
          <Link href="/events" onClick={() => setMobileMenuOpen(false)} className="mobile-nav-link">Events</Link>
          <Link href="/#purpose" onClick={() => setMobileMenuOpen(false)} className="mobile-nav-link">About</Link>
          <Link href="/#community" onClick={() => setMobileMenuOpen(false)} className="mobile-nav-link">Community</Link>
          {isAdmin && (
            <Link href="/admin" onClick={() => setMobileMenuOpen(false)} className="mobile-nav-link">Admin Portal</Link>
          )}

          <div className="mobile-drawer-bottom">
            <button onClick={toggleTheme} className="theme-toggle-btn" style={{ width: '100%', justifyContent: 'center' }}>
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              <span style={{ display: 'inline', marginLeft: 8 }}>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </button>

            {user ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Hi, {user.name}</span>
                <button onClick={logout} className="btn btn-secondary btn-sm">Sign Out</button>
              </div>
            ) : onOpenLogin ? (
              <button onClick={openLogin} className="btn btn-secondary btn-block">Sign In</button>
            ) : (
              <Link href="/login" onClick={() => setMobileMenuOpen(false)} className="btn btn-secondary btn-block">Sign In</Link>
            )}

            {isApproved && onOpenRegister && (
              <button onClick={() => { setMobileMenuOpen(false); onOpenRegister(); }} className="btn btn-primary btn-block">
                Join The Next Run
              </button>
            )}

            {!isAdmin && pathname !== '/admin' && (
              <button
                onClick={() => { setMobileMenuOpen(false); setShowAdminLogin(true); }}
                className="btn btn-secondary btn-block"
              >
                <Shield size={14} />
                <span>Admin Login</span>
              </button>
            )}
          </div>
        </div>
      )}
      </header>
    </>
  );
}
