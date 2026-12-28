// Shared by the layout's inline script (server) and ThemeContext (browser).
export const THEME_KEY = 'tcc_theme';
export const THEME_COLORS = { light: '#ffffff', dark: '#0d0d0d' };

// Runs in <head> before the first paint, so a saved light choice never
// flashes black while the page loads.
export const THEME_SCRIPT = `try{if(localStorage.getItem('${THEME_KEY}')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;
