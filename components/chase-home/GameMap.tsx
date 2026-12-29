import type { GameKey } from './content';
import s from './ChaseHome.module.css';

const dots = (points: [number, number][]) => points.map(([x, y]) => <circle key={`${x}-${y}`} className={s.dot} cx={x} cy={y} r={7} />);

const art: Record<GameKey, React.ReactNode> = {
  chase: (
    <>
      <circle cx={300} cy={230} r={190} />
      <circle cx={318} cy={238} r={128} />
      <circle cx={332} cy={246} r={68} />
      <circle className={s.solid} cx={338} cy={250} r={9} />
      {dots([[150, 120], [420, 180], [250, 330]])}
    </>
  ),
  infection: (
    <>
      <path d="M300 230 130 120M300 230l175-105M300 230l150 120M300 230 170 345M300 230 95 240M300 230l5-180" />
      <circle className={s.solid} cx={300} cy={230} r={16} />
      {dots([[130, 120], [475, 125], [450, 350], [170, 345], [95, 240], [305, 50]])}
    </>
  ),
  hunt: (
    <>
      <path d="M70 360 130 330 150 250 225 262 262 190 340 205 372 300 450 292 470 190 430 130 520 80" />
      {dots([[150, 250], [262, 190], [372, 300], [470, 190]])}
      <circle className={s.solid} cx={520} cy={80} r={10} />
    </>
  ),
  flag: (
    <>
      <path d="M300 40v380" />
      <path d="M110 330C190 260 210 140 300 150s120 150 200 110" />
      <path className={s.pole} d="M110 330V240M500 260v-90" />
      <path className={s.solid} d="M110 240h62l-16 20 16 20h-62z" />
      <path className={s.dot} d="M500 170h-62l16 20-16 20h62z" />
    </>
  ),
};

export function GameMap({ game }: { game: GameKey }) {
  return (
    <svg className={s.map} viewBox="0 0 600 460" aria-hidden="true">
      <path className={s.streets} d="M0 90 600 40M0 190l600-60M0 300l600-40M0 400l600-20M60 0l50 460M190 0l20 460M330 0l-20 460M440 0l40 460M560 0l-40 460M0 0l600 460M600 60 90 460" />
      <g className={s.route}>{art[game]}</g>
    </svg>
  );
}
