// The questions people ask before their first run (from the club's ICP),
// answered with facts the site already holds: the run log, prices and the
// counted numbers in lib/proof.js. An answer that needs a number we do not
// have yet leaves that number out instead of guessing.

import { CONNECT_ENABLED } from './connect';
const rupees = (n) => `₹${n}`;

export function buildFaq(proof, site) {
  const p = proof || {};
  const placeList = (p.places || []).slice(0, 4).join(', ');
  const priceRange = p.priceMin && p.priceMax
    ? (p.priceMin === p.priceMax ? rupees(p.priceMin) : `${rupees(p.priceMin)} to ${rupees(p.priceMax)}`)
    : '';

  const faq = [
    {
      q: 'Is it safe? Will you post my face?',
      a: `Every runner is approved by Club Admin before the meet point is shared, and every runner accepts a safety waiver and gives an emergency contact when they register. ${site?.photoRule || ''} The full ground rules are on this page.`.replace(/\s+/g, ' ').trim()
    },
    {
      q: 'Will there be other women there?',
      a: p.womenShare
        ? `Yes. ${p.womenShare}% of the runners approved for our recent runs are women. Watch the gallery and the Instagram posts on this page to see who turns up.`
        : 'See for yourself: the gallery and the Instagram posts on this page are from real runs. The ground rules below are there so everyone, including women coming solo, feels comfortable.'
    },
    {
      q: 'Isn’t it a singles thing?',
      a: CONNECT_ENABLED
        ? 'No. Most people come to run, play and make friends, and friends and couples come together. Dating is a separate, opt-in track in Connect: if you don’t pick it, nobody is matched with you.'
        : 'No. People come to run, play and make friends, and friends and couples come together. Nobody is matched with anyone.'
    },
    {
      q: 'I can’t run 5 km. Can I still come?',
      a: 'Yes. Routes are about 3 to 4 km, with a 6 km option on some Sundays. Walk, jog or run: everyone goes at their own pace.'
    },
    {
      q: '3 km is my warm-up. Is there anything for real runners?',
      a: 'Some runs add a 6 km route, and some end with sprint, squat, push-up and circuit challenges with cash prizes for men and women. Each run lists its distance before you register.'
    },
    {
      q: 'I don’t know anyone going.',
      a: 'Come solo. At the start we match solo runners into teams for the games and the hunt, so you meet people in the first half hour.'
    },
    {
      q: 'How much does it cost?',
      a: `Joining the club is free. Each run shows its price before you register${priceRange ? `; runs so far have cost ${priceRange}` : ''}, and some have had a bring-a-friend price.`
    },
    {
      q: 'What time does it start and finish?',
      a: 'Sunday runs meet between 6:30 and 7:30 AM and wrap up around 10 AM with coffee together. Each run shows its own start time and plan.'
    }
  ];

  if (placeList) {
    faq.push({ q: 'Where do you run?', a: `In Delhi parks and venues: so far ${placeList}. The exact meet point is shared once you are approved for a run.` });
  }
  faq.push({ q: 'Why is approval needed?', a: 'Safety. Club Admin checks every registration, and the meet point only unlocks for people who are approved.' });
  return faq;
}
