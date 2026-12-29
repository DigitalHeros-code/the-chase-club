'use client';

import Link from 'next/link';

/** What the page's main button does: opens the sign-up form for a guest,
    or the next useful step for someone already signed in (app/page.jsx). */
export type Join = { label: string; onClick?: () => void; href?: string };

export function JoinButton({ className, join }: { className: string; join: Join }) {
  if (join.href?.startsWith('http')) return <a className={className} href={join.href} target="_blank" rel="noopener noreferrer">{join.label}</a>;
  if (join.href) return <Link className={className} href={join.href}>{join.label}</Link>;
  return <button type="button" className={className} onClick={join.onClick}>{join.label}</button>;
}
