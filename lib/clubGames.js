// The club games shown on the home page and on /games. Client-safe: the
// game app's URLs stay server-side (lib/games.js, /api/games).
import { MapPin, Radar, Timer, Users, Biohazard, House, Package, Compass, KeyRound, Trophy } from 'lucide-react';

export const GAMES = [
  {
    id: 'thechase',
    art: 'radar',
    logo: ['The', 'Chase'],
    tag: 'GPS Game',
    title: 'TheChase',
    tagline: 'Real-world tag inside a shrinking zone.',
    description:
      'Catchers hunt, runners hide. Everyone plays on their phone with live GPS, the zone closes in every few minutes and the radar pings the runners’ locations to the catchers.',
    facts: [
      { icon: Users, text: '4+ players, 1 catcher per 4' },
      { icon: Timer, text: '20–60 min rounds' },
      { icon: MapPin, text: 'Any park or campus' },
      { icon: Radar, text: 'Live map & radar pings' }
    ]
  },
  {
    id: 'infection',
    art: 'infection',
    logo: ['Infec', 'tion'],
    tag: 'New · GPS Game',
    title: 'Infection',
    tagline: 'One zombie. Everyone else runs.',
    description:
      'Patient zero starts the outbreak, and every human they tag turns into a zombie and joins the hunt. Hide in safe houses, grab supply drops for shields and decoys, and survive until the timer runs out.',
    facts: [
      { icon: Users, text: '4+ players, 1 zombie per 8' },
      { icon: Biohazard, text: 'Tagged players turn' },
      { icon: House, text: 'Safe houses to hide in' },
      { icon: Package, text: 'Supply drops & a zombie scan' }
    ]
  },
  {
    id: 'hunt',
    art: 'hunt',
    logo: ['Treasure', 'Hunt'],
    tag: 'New · GPS Game',
    title: 'Treasure Hunt',
    tagline: 'Race to hidden checkpoints. Most points wins.',
    description:
      'The host hides checkpoints around the park. Follow the clues, press Hint to see the nearest checkpoint for 3 seconds (press again for the next nearest), and feel your phone buzz when you step inside one. Claim it, crack its question or code, and race the other hunters and teams for points.',
    facts: [
      { icon: Users, text: 'Solo or up to 8 teams' },
      { icon: Compass, text: 'Clues & limited hints' },
      { icon: KeyRound, text: 'Questions, codes & photos' },
      { icon: Trophy, text: 'Speed bonus & power-ups' }
    ]
  }
];
