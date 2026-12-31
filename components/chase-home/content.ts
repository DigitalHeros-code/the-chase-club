// All fixed wording for the homepage. Text matches thechaseclub.in on 28 Dec 2026.
export const INSTAGRAM = 'https://www.instagram.com/thechaseeclub/';
export const WHATSAPP = 'https://chat.whatsapp.com/FragqSRzuKQIxEHsNAs9EQ';
export const IMG = '/assets/home';

export type NextRun = { title: string; dateLabel: string; href: string; time?: string; distance?: string; price?: string; poster?: string };
export type PastRun = {
  id: string;
  number: number;
  title: string;
  /** ISO date, for example 2026-12-20 */
  date: string;
  place: string;
  distance?: string;
  runners?: number;
  /** The run's banner, uploaded in Control. */
  poster?: string;
};
export type Stats = { runners: string; cameBack: string; women: string; venues: string };

export const strip = ['Walk, jog or run', '3 to 6 km', 'Games after the run', 'Coffee after', 'Come alone, leave with friends'];

export const steps = [
  { title: 'Pick a run', text: 'Fill a short form.' },
  { title: 'Get approved', text: 'We check every sign-up.' },
  { title: 'Show up', text: 'We email you the meet point.' },
];

export type GameKey = 'chase' | 'infection' | 'hunt' | 'flag';
export const games: { key: GameKey; title: string; text: string; facts: [string, string][] }[] = [
  { key: 'chase', title: 'The Chase', text: 'Real-world tag inside a shrinking zone.', facts: [['Players', '4+, 1 catcher per 4'], ['Round', '20–60 min']] },
  { key: 'infection', title: 'Infection', text: 'One zombie. Everyone else runs.', facts: [['Players', '4+, 1 zombie per 8'], ['Extras', 'Safe houses, zombie scan']] },
  { key: 'hunt', title: 'Treasure Hunt', text: 'Race to hidden checkpoints. Most points wins.', facts: [['Players', 'Solo or up to 8 teams'], ['Find', 'Questions, codes, photos']] },
  { key: 'flag', title: 'Capture the Flag', text: 'Two teams. Two flags. Bring theirs home.', facts: [['Teams', '2'], ['Flags', '2']] },
];

export const races = [
  { date: '9 Jan', name: 'Yoddha Race', place: 'Ahmedabad' },
  { date: '10 Jan', name: 'Devils Circuit', place: 'Hyderabad' },
  { date: '16 to 17 Jan', name: 'HYROX', place: 'Noida' },
  { date: '17 Jan', name: 'Bharat Race', place: 'Ahmedabad' },
  { date: '14 Feb', name: 'HYFIT Games', place: 'Ahmedabad' },
  { date: 'Any day', name: 'Train Together', place: 'Gym and run partners' },
];

export type Shot = { file: string; alt: string; shape?: 'tall' | 'wide'; video?: boolean };
export const wall: Shot[] = [
  { file: 'misty-run', alt: 'A runner coming through morning mist', shape: 'tall' },
  { file: 'warmup', alt: 'The club warming up together under the trees', shape: 'wide', video: true },
  { file: 'archway-silhouette', alt: 'A member in a dark stone archway', shape: 'tall' },
  { file: 'helping-hand', alt: 'One member helping another up' },
  { file: 'yellow-shirt-smile', alt: 'A member smiling on the grass' },
  { file: 'two-runners', alt: 'Two members running side by side' },
  { file: 'runners', alt: 'Members running towards the camera on a red path', shape: 'tall', video: true },
  { file: 'monument-pair', alt: 'Two members sitting on an old monument', shape: 'tall' },
  { file: 'night', alt: 'Members on an evening run', video: true },
  { file: 'food-under-tree', alt: 'Members eating together under a big tree' },
  { file: 'laughing', alt: 'A member laughing in the park' },
];

export const posts = [
  { path: 'p/DgKgBXQE-yF', label: 'View post' },
  { path: 'reel/DgKLk9rTqLA', label: 'Watch reel' },
  { path: 'reel/DgFGHWOplhN', label: 'Watch reel' },
  { path: 'p/Dfy1aZEp7Ea', label: 'View post' },
  { path: 'reel/DfweKmWp24Q', label: 'Watch reel' },
  { path: 'p/DfuPKFKJVUb', label: 'View post' },
];

export const faqs = [
  { q: 'I can’t run 5 km. Can I come?', a: 'Yes. Most routes are 3 to 4 km. Walk, jog or run.' },
  { q: 'Can I come alone?', a: 'Yes. We put solo runners into teams at the start.' },
  { q: 'How much does it cost?', a: 'Joining is free. Each run shows its price. So far: ₹99 to ₹399.' },
  { q: 'What time is it?', a: 'We meet between 6:30 and 7:30 AM and finish around 10 AM.' },
  { q: 'Where do you run?', a: 'All over Delhi: parks, roads, malls and other places. So far that includes The Toss Club, Lodhi Garden and Nehru Park. You get the exact spot once you are approved.' },
  { q: 'Is it safe?', a: 'We approve every runner before sharing the meet point. Everyone accepts a safety waiver and gives an emergency contact.' },
  { q: 'Will there be other women?', a: 'Yes. 26% of the runners approved for recent runs are women.' },
  { q: 'Is it a singles event?', a: 'No. Friends, couples and solo runners all come. Nobody is matched with anyone.' },
  { q: 'I run a lot. Is it too easy?', a: 'Some runs have a 6 km route, and some end with fitness challenges for cash prizes.' },
  { q: 'Will you post my photo?', a: 'We film and photograph runs for Instagram. Tell a run lead “no photos” at the start and we keep your face out of what we post. Ask us to take a post down and we will.' },
];

export const rules = [
  'Every runner is approved by Club Admin before the meet point is shared.',
  'Respect people’s space. No unwanted touching, comments or follow-up messages. One “no” is final.',
  'Break a rule and you are removed from the club. Tell a run lead, or Club Admin on WhatsApp.',
];
