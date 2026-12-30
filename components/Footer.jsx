'use client';

import React from 'react';
import Link from 'next/link';
import { INSTAGRAM_URL, WHATSAPP_URL } from './Navbar';
import { useSiteData } from '../context/SiteDataContext';

// Footer: the same quiet line that closes the homepage. The founder line,
// contact number, email and area come from Control → Site facts; anything not
// filled in is simply left out.
export default function Footer() {
  const { site } = useSiteData();
  return (
    <footer className="tc-footer">
      <p>Sunday runs {site.area ? `in ${site.area}` : 'across Delhi'}. Started by {site.founderName}.</p>
      <nav aria-label="Footer">
        {site.whatsappLink && <a href={site.whatsappLink} target="_blank" rel="noopener noreferrer">WhatsApp +91 {site.whatsappNumber.replace(/(\d{5})(\d{5})/, '$1 $2')}</a>}
        {site.email && <a href={`mailto:${site.email}`}>{site.email}</a>}
        <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">Instagram @thechaseeclub</a>
        <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">WhatsApp group</a>
        <Link href="/events?view=past">Past runs</Link>
        <Link href="/partner">Partner with us</Link>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </nav>
    </footer>
  );
}
