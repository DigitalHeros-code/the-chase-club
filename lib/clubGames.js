// The club games shown on the home page and on /games. `tagline`
// leads each card; `how` is the steps, folded until asked for. Client-safe: the
// game app's URLs stay server-side (lib/games.js, /api/games).
import { MapPin, Radar, Timer, Users, Biohazard, House, Package, Compass, KeyRound, Trophy, Flag, Shield, Swords } from 'lucide-react';

export const GAMES = [
  {
    id: 'thechase',
    art: 'radar',
    logo: ['The', 'Chase'],
    tag: 'GPS tag',
    title: 'The Chase',
    tagline: 'Real-world tag inside a shrinking zone.',
    how: [
      'Catchers hunt. Runners hide.',
      'The safe zone shrinks every few minutes.',
      'The radar shows runners to the catchers.',
      'Last runner standing wins.'
    ],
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
    tag: 'New',
    title: 'Infection',
    tagline: 'One zombie. Everyone else runs.',
    how: [
      'One player starts as the zombie.',
      'Anyone tagged becomes a zombie too.',
      'Hide in safe houses and grab supply drops for shields and decoys.',
      'Stay human until the timer ends to win.'
    ],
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
    tag: 'New',
    title: 'Treasure Hunt',
    tagline: 'Race to hidden checkpoints. Most points wins.',
    how: [
      'Follow the clues to hidden checkpoints.',
      'Stuck? Press Hint to see the nearest one for 3 seconds.',
      'Your phone buzzes when you are there. Answer its question or code.',
      'Most points wins.'
    ],
    facts: [
      { icon: Users, text: 'Solo or up to 8 teams' },
      { icon: Compass, text: 'Clues & limited hints' },
      { icon: KeyRound, text: 'Questions, codes & photos' },
      { icon: Trophy, text: 'Speed bonus & power-ups' }
    ]
  },
  {
    id: 'flag',
    art: 'flag',
    logo: ['Capture', 'Flag'],
    tag: 'New · Teams',
    title: 'Capture the Flag',
    tagline: 'Two teams. Two flags. Bring theirs home.',
    how: [
      'Red and Blue each hide a flag in their half.',
      'You are safe in your own half. Across the line you can be tagged.',
      'Grab their flag and run it home.',
      'First team to 3 captures wins.'
    ],
    facts: [
      { icon: Users, text: 'Red v Blue, 4–30 players' },
      { icon: Shield, text: 'Safe in your own half' },
      { icon: Flag, text: 'Hidden flags, live carriers' },
      { icon: Swords, text: 'Tag, grab, capture' }
    ]
  }
];
