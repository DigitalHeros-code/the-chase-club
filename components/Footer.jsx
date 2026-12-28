'use client';

import React from 'react';
import Link from 'next/link';
import { INSTAGRAM_URL, WHATSAPP_URL } from './Navbar';
import { useSiteData } from '../context/SiteDataContext';

// Footer: who runs the club, how to reach them, and a few quiet links.
// The founder line, contact number, email and area come from
// Control → Site facts; anything not filled in is simply left out.
export default function Footer() {
  const { site } = useSiteData();
  const contact = [
    site.whatsappLink && { href: site.whatsappLink, label: `WhatsApp +91 ${site.whatsappNumber.replace(/(\d{5})(\d{5})/, '$1 $2')}` },
    site.email && { href: `mailto:${site.email}`, label: site.email }
  ].filter(Boolean);
  return (
    <footer className="tc-footer">
      <div className="container tc-footer-inner">
        <div>
          <h2 className="tc-footer-title"><span className="tc-mark" aria-hidden="true" />The Chase Club</h2>
          <p className="tc-footer-sub">
            Sunday runs in {site.area || 'Delhi parks'}. Started by {site.founderName}.
          </p>
          {contact.length > 0 && (
            <p className="tc-footer-sub tc-footer-contact">
              {contact.map((c, i) => (
                <React.Fragment key={c.href}>
                  {i > 0 && ' · '}
                  <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer">{c.label}</a>
                </React.Fragment>
              ))}
            </p>
          )}
        </div>
        <nav className="tc-footer-links" aria-label="Footer">
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @thechaseeclub</a>
          <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp group</a>
          <Link href="/events?view=past">Past runs</Link>
          <Link href="/partner">Partner with us</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  );
}
