// The club games shown on the home page and on /games. `outcome` is what
// the player gets out of it and leads each card; the rules come after. Client-safe: the
// game app's URLs stay server-side (lib/games.js, /api/games).
import { MapPin, Radar, Timer, Users, Biohazard, House, Package, Compass, KeyRound, Trophy, Flag, Shield, Swords } from 'lucide-react';

export const GAMES = [
  {
    id: 'thechase',
    art: 'radar',
    logo: ['The', 'Chase'],
    tag: 'GPS Game',
    title: 'TheChase',
    tagline: 'Real-world tag inside a shrinking zone.',
    outcome: 'Be the last runner standing, or the catcher who caught them all.',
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
    outcome: 'Survive the outbreak, or turn the whole park.',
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
    outcome: 'Top the leaderboard, and at club hunts take the cash prize.',
    description:
      'The host hides checkpoints around the park. Follow the clues, press Hint to see the nearest checkpoint for 3 seconds (press again for the next nearest), and feel your phone buzz when you step inside one. Claim it, crack its question or code, and race the other hunters and teams for points.',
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
    tag: 'New · GPS Team Game',
    title: 'Capture the Flag',
    tagline: 'Two teams. Two flags. Bring theirs home.',
    outcome: 'Run the enemy flag home three times and your team wins.',
    description:
      'The park is split into a Red half and a Blue half, each with a hidden flag and a base. In your own half you’re safe; cross the line and you can be tagged and sent back to base. Find the enemy flag, grab it and run it home. First to three captures wins.',
    facts: [
      { icon: Users, text: 'Red v Blue, 4–30 players' },
      { icon: Shield, text: 'Safe in your own half' },
      { icon: Flag, text: 'Hidden flags, live carriers' },
      { icon: Swords, text: 'Tag, grab, capture' }
    ]
  }
];
