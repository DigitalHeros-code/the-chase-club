// Shared by the layout's inline script (server) and ThemeContext (browser).
export const THEME_KEY = 'tcc_theme';
export const THEME_COLORS = { light: '#ffffff', dark: '#0b0c0f' };

// Runs in <head> before the first paint, so a saved dark choice never
// flashes white while the page loads.
export const THEME_SCRIPT = `try{if(localStorage.getItem('${THEME_KEY}')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;
