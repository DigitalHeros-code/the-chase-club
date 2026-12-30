import React from 'react';

// The club's numbers (lib/proof.js), each counted from the run log or from
// approved registrations. A number we do not have yet is left out rather
// than guessed, so the strip only ever shows real figures.
export function proofItems(proof) {
  if (!proof) return [];
  const items = [];
  if (proof.runsHeld) items.push({ n: proof.runsHeld, label: proof.runsHeld === 1 ? 'run held' : 'runs held' });
  if (proof.runnersTotal) items.push({ n: proof.runnersTotal, label: 'runners at our runs' });
  if (proof.repeatRunners) items.push({ n: proof.repeatRunners, label: 'came back for more' });
  if (proof.womenShare) items.push({ n: `${proof.womenShare}%`, label: 'of runners are women' });
  if (proof.places?.length) items.push({ n: proof.places.length, label: proof.places.length === 1 ? 'place so far' : 'places so far' });
  return items.slice(0, 4);
}

export default function ProofStrip({ proof, compact = false }) {
  const items = proofItems(proof);
  if (items.length === 0) return null;
  const note = proof.runnersTotal
    ? `Runners counted from Club Admin's headcount where we have one, otherwise from approved registrations on this site (${proof.countedRuns} of ${proof.runsHeld} runs).`
    : '';
  return (
    <div className={`tc-proof${compact ? ' compact' : ''}`}>
      <dl className="tc-proof-list">
        {items.map(({ n, label }) => (
          <div key={label}>
            <dt data-count>{String(n)}</dt>
            <dd>{label}</dd>
          </div>
        ))}
      </dl>
      {note && !compact && <p className="tc-proof-note">{note}</p>}
    </div>
  );
}
