// Christmas season switch. The snow, lights, carols button and Santa hat
// show from 1 December until 25 December ends (India time) and switch
// themselves off at midnight, so nobody has to take the decorations down.
// Set FESTIVE_FORCE to true or false to override the dates.
export const FESTIVE_FORCE = null;

export function isChristmasSeason(now = new Date()) {
  if (FESTIVE_FORCE !== null) return FESTIVE_FORCE;
  const ist = new Date(now.getTime() + 5.5 * 3600 * 1000);
  const m = ist.getUTCMonth(); // 0 = Jan
  const d = ist.getUTCDate();
  return m === 11 && d <= 25;
}
