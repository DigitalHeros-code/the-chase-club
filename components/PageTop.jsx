import React from 'react';

// The top of an inside page, in the homepage's style: a wide photo, a big
// title, one line of text and the red handwriting. Styles: app/home-look.css.
export default function PageTop({ title, sub, note, photo, srcSet, focus, children }) {
  return (
    <header className="page-top">
      <img src={photo} srcSet={srcSet} sizes="100vw" alt="" fetchPriority="high" style={focus ? { objectPosition: focus } : undefined} />
      <div className="page-top-in">
        <h1 className="page-title">{title}</h1>
        <div className="page-top-row">
          <p className="page-sub">{sub}</p>
          {children}
          {note && <p className="page-note">{note}</p>}
        </div>
      </div>
    </header>
  );
}
