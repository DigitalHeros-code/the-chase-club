// Who runs the site and who answers complaints. Shown on /privacy and
// /terms. The IT Rules, 2021 and the DPDP Act, 2023 need a named Grievance
// Officer with real contact details; fill these in before going live.
export const LEGAL = {
  operator: 'The Chase Club',
  city: 'New Delhi',
  updated: '17 December 2026',
  grievance: {
    name: process.env.NEXT_PUBLIC_GRIEVANCE_NAME || '',
    email: process.env.NEXT_PUBLIC_GRIEVANCE_EMAIL || '',
    address: process.env.NEXT_PUBLIC_GRIEVANCE_ADDRESS || ''
  }
};

// Bump when the Connect terms or privacy notice change in a way people must
// agree to again; profiles on an older version are asked to tick once more.
export const CONSENT_VERSION = '2026-12-02';
