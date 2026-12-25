// The example board: shown while nobody has an open call, so a first visitor
// sees how Hybrid works. Nothing here is stored, and every card says Example.
import { daysUntil, todayIST } from '../../lib/hybrid';

const plus = (n) => new Date(Date.parse(todayIST()) + n * 864e5).toISOString().slice(0, 10);
/** The next given weekday (0 = Sunday), `skip` weeks further on. */
const nextDay = (weekday, skip = 0) => {
  const today = new Date(Date.parse(todayIST())).getUTCDay();
  return plus((((weekday - today + 7) % 7) || 7) + skip * 7);
};

export const exampleCalls = () => [
  { id: 'ex0', official: true, type: 'Training', fmt: 'Station practice', title: 'Chase Club hybrid session', date: nextDay(6), time: '07:00', area: 'South Delhi', spots: 20, filled: 0, level: 'Any level', note: 'Run, sled, lunge, repeat. Coaches on the floor. New to hybrid is fine.' },
  { id: 'ex2', by: 'Isha', type: 'Training', fmt: 'Partner workout', title: 'Doubles practice, women only', date: nextDay(3), time: '06:30', area: 'Noida', spots: 1, filled: 0, level: 'Any level', women: true, note: 'Half simulation. We split every station.' },
  { id: 'ex3', by: 'Dev', type: 'Yoddha', fmt: 'Team', title: 'Building a Yoddha training group', date: nextDay(0, 1), time: '06:00', area: 'Rohini', spots: 4, filled: 0, level: 'Racing', note: 'Weekly block, one hard session a week until race day.' },
  { id: 'ex1', by: 'Meera', type: 'HYROX', fmt: 'Relay team', title: 'HYROX Noida relay, need the last three', date: '2027-01-17', time: '', area: 'Noida', spots: 3, filled: 1, level: 'Regular', note: 'One strong runner and someone who likes the sled. Two practice sessions before race day.' },
  { id: 'ex4', by: 'Kabir', type: 'HYROX', fmt: 'Doubles', title: 'Doubles partner for HYROX Bengaluru', date: '2027-05-14', time: '', area: 'Bengaluru', spots: 1, filled: 0, level: 'Regular', note: 'Training in Dwarka from January. Looking for someone steady on the runs.' }
].filter((c) => daysUntil(c.date) >= 0).map((c) => ({ ...c, example: true }));
