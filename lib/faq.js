// The questions people ask before their first run, answered in a line or
// two from facts the site already holds: the run log, prices and the counted
// numbers in lib/proof.js. An answer that needs a number we do not have yet
// leaves that number out instead of guessing.

import { DATING_ENABLED } from './connect';
const rupees = (n) => `₹${n}`;

export function buildFaq(proof, site) {
  const p = proof || {};
  const placeList = (p.places || []).slice(0, 4).join(', ');
  const priceRange = p.priceMin && p.priceMax
    ? (p.priceMin === p.priceMax ? rupees(p.priceMin) : `${rupees(p.priceMin)} to ${rupees(p.priceMax)}`)
    : '';

  return [
    { q: 'I can’t run 5 km. Can I come?', a: 'Yes. Most routes are 3 to 4 km. Walk, jog or run.' },
    { q: 'Can I come alone?', a: 'Yes. We put solo runners into teams at the start.' },
    { q: 'How much does it cost?', a: `Joining is free. Each run shows its price${priceRange ? `. So far: ${priceRange}` : ''}.` },
    { q: 'What time is it?', a: 'We meet between 6:30 and 7:30 AM and finish around 10 AM.' },
    { q: 'Where do you run?', a: `All over Delhi: parks, roads, malls and other places${placeList ? `. So far: ${placeList}` : ''}. You get the exact spot once you are approved.` },
    { q: 'Is it safe?', a: 'We approve every runner before sharing the meet point. Everyone accepts a safety waiver and gives an emergency contact.' },
    p.womenShare && { q: 'Will there be other women?', a: `Yes. ${p.womenShare}% of the runners approved for recent runs are women.` },
    {
      q: 'Is it a singles event?',
      a: DATING_ENABLED ? 'No. Dating is separate and only for people who pick it.' : 'No. Friends, couples and solo runners all come. Nobody is matched with anyone.'
    },
    { q: 'I run a lot. Is it too easy?', a: 'Some runs have a 6 km route, and some end with fitness challenges for cash prizes.' },
    site?.photoRule && { q: 'Will you post my photo?', a: site.photoRule }
  ].filter(Boolean);
}
