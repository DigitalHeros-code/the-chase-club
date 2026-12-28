import React from 'react';
import GameIcon from './GameIcon';
import { GAMES } from '../lib/clubGames';
import styles from '../app/games/games.module.css';

// The four games as app icons; pressing one opens it. `links` are the signed
// play links from /api/games; until they arrive a press asks for them again.
export default function GameTiles({ links, onRetry, huntLine = '' }) {
  return (
    <ul className={styles.icons}>
      {GAMES.map(({ id, title, tagline }) => {
        const link = links?.[id]?.playUrl;
        const inside = (
          <>
            <GameIcon id={id} className={styles.icon} />
            <b className={styles.name}>{title}</b>
            <span className={styles.line}>{tagline}</span>
            {id === 'hunt' && huntLine && <span className={styles.prize}>{huntLine}</span>}
          </>
        );
        return (
          <li key={id}>
            {link
              ? <a href={link} className={styles.game} target="_blank" rel="noopener noreferrer">{inside}</a>
              : <button type="button" className={styles.game} onClick={onRetry} aria-busy="true">{inside}</button>}
          </li>
        );
      })}
    </ul>
  );
}
