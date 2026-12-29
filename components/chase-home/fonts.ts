import { DM_Mono, Square_Peg } from 'next/font/google';

// Figtree is already loaded by the site as --f-figtree. Only these two are new.
export const script = Square_Peg({ weight: '400', subsets: ['latin'], variable: '--f-script' });
export const mono = DM_Mono({ weight: '400', subsets: ['latin'], variable: '--f-mono' });
