// Tiny JSON-file persistence so events/users/settings survive a dev server
// restart instead of silently resetting to hardcoded defaults. Not a real
// database — fine for this single-process demo app.
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function readJSON(filename, fallback) {
  try {
    ensureDir();
    const filePath = path.join(DATA_DIR, filename);
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.warn(`[fileStore] Failed to read ${filename}, using fallback:`, err.message);
    return fallback;
  }
}

export function writeJSON(filename, data) {
  try {
    ensureDir();
    const filePath = path.join(DATA_DIR, filename);
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn(`[fileStore] Failed to write ${filename}:`, err.message);
  }
}

export function removeJSON(filename) {
  try {
    const filePath = path.join(DATA_DIR, filename);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.warn(`[fileStore] Failed to remove ${filename}:`, err.message);
  }
}
