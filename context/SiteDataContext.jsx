'use client';

import React, { createContext, useContext } from 'react';
import { siteView } from '../lib/siteFacts';

// Club numbers (lib/proof.js) and facts typed in Control → Site facts
// (lib/siteFacts.js), rendered on the server by app/layout.jsx so they are
// in the page HTML. Refreshed on the server every minute and right after
// Club Admin saves.
const SiteDataContext = createContext({ proof: null, site: siteView(null) });

export function SiteDataProvider({ proof, site, children }) {
  return (
    <SiteDataContext.Provider value={{ proof: proof || null, site: site || siteView(null) }}>
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData() {
  return useContext(SiteDataContext);
}
