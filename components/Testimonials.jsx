import React from 'react';

// Member quotes typed in Control → Site facts, each saved only with that
// member's consent. Hidden until there is at least one.
export default function Testimonials({ items }) {
  if (!items?.length) return null;
  return (
    <ul className="tc-quotes">
      {items.map((t) => (
        <li key={`${t.name}-${t.quote.slice(0, 20)}`}>
          <blockquote>“{t.quote}”</blockquote>
          <p className="tc-quote-by">{t.name}{t.label ? <span> · {t.label}</span> : null}</p>
        </li>
      ))}
    </ul>
  );
}
