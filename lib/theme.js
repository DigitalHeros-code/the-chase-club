// Shared by the layout's inline script (server) and ThemeContext (browser).
export const THEME_KEY = 'tcc_theme';
export const HOME_COLOR = '#0e0d0d'; // the homepage is always dark
export const HYBRID_COLOR = '#0b0b0c';
export const CONNECT_COLORS = { light: '#faf8fc', dark: '#17151d' };
export const THEME_COLORS = { light: '#f6f7fa', dark: '#0e1424' };

// Runs in <head> before the first paint, so a saved dark choice never
// flashes white while the page loads.
export const THEME_SCRIPT = `try{if(location.pathname==='/'||localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}document.documentElement.setAttribute('data-top','')`;
