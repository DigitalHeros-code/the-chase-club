// Shared by the layout's inline script (server) and ThemeContext (browser).
export const THEME_KEY = 'tcc_theme';
export const HYBRID_COLOR = '#090a0a';
export const CONNECT_COLORS = { light: '#faf8fc', dark: '#17151d' };
export const THEME_COLORS = { light: '#f7f7f2', dark: '#111310' };

// Runs in <head> before the first paint, so a saved dark choice never
// flashes white while the page loads.
export const THEME_SCRIPT = `try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}document.documentElement.setAttribute('data-top','')`;
