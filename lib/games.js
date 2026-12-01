// Server-only: where the club games live. These URLs are never shipped in
// the page bundle — /api/games only hands them to people Club Admin has
// approved, each with a short-lived signed pass.
//
// Switch GAME_APP_URL to https://play.thechaseclub.in once that DNS record
// is live (set it as an env var; no code change needed).
export const GAME_APP_URL = (process.env.GAME_APP_URL || 'https://thechase-game.vercel.app').replace(/\/+$/, '');

// Page id -> path inside the game app. Players open /<path>, hosts /<path>/admin.
export const GAME_PATHS = { thechase: 'chase', infection: 'infection', hunt: 'hunt', flag: 'flag' };
export const GAME_PASS_TTL_SECONDS = 60 * 60 * 6;
