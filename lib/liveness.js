// The live selfie check, as plain functions so it can be tested without a
// camera. The page feeds in what the face tracker (MediaPipe Face
// Landmarker) sees each frame; these decide when a move is done.
//
// A printed photo or a photo on another screen cannot blink, smile, open its
// mouth or turn its head on request, so it gets stuck after the first step.

// Face mesh points: 1 = nose tip, 234 / 454 = the two sides of the face.
const NOSE = 1;
const SIDE_A = 234;
const SIDE_B = 454;

const blend = (shapes, name) => shapes?.find((c) => c.categoryName === name)?.score ?? 0;

/**
 * One face in one frame → simple numbers.
 * yaw: 0.5 is facing the camera. Camera frames are not mirrored, so when a
 * person turns to THEIR left the nose moves to the right of the frame and
 * yaw goes up.
 */
export function faceMetrics(landmarks, blendshapes) {
  const nose = landmarks[NOSE];
  const a = landmarks[SIDE_A];
  const b = landmarks[SIDE_B];
  const lo = Math.min(a.x, b.x);
  const hi = Math.max(a.x, b.x);
  const width = hi - lo;
  let minX = 1, maxX = 0, minY = 1, maxY = 0;
  for (const p of landmarks) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    yaw: width > 0 ? (nose.x - lo) / width : 0.5,
    blink: Math.min(blend(blendshapes, 'eyeBlinkLeft'), blend(blendshapes, 'eyeBlinkRight')),
    smile: (blend(blendshapes, 'mouthSmileLeft') + blend(blendshapes, 'mouthSmileRight')) / 2,
    jaw: blend(blendshapes, 'jawOpen'),
    size: Math.max(maxX - minX, maxY - minY),
    cx: (minX + maxX) / 2,
    cy: (minY + maxY) / 2
  };
}

export const MIN_FACE_SIZE = 0.28; // face fills at least ~28% of the frame
const HOLD_FRAMES = 5;

/** Is this frame showing the move? */
export function moveSeen(step, m) {
  switch (step) {
    case 'front': return Math.abs(m.yaw - 0.5) < 0.09 && m.blink < 0.35 && m.jaw < 0.3;
    case 'left': return m.yaw > 0.7;
    case 'right': return m.yaw < 0.3;
    case 'blink': return m.blink > 0.5;
    case 'smile': return m.smile > 0.55;
    case 'mouth': return m.jaw > 0.45;
    default: return false;
  }
}

/**
 * Runs the steps in order. Feed it one frame at a time with
 * { faces: number, metrics?: faceMetrics(...) }; it returns what to show and
 * whether to take a still now.
 */
export function createLivenessRun(steps, { maxLostFrames = 45 } = {}) {
  const order = ['front', ...steps];
  let index = 0;
  let held = 0;
  let lost = 0;
  let restarts = 0;
  return {
    get step() { return order[index] || null; },
    get index() { return index; },
    get total() { return order.length; },
    get restarts() { return restarts; },
    get done() { return index >= order.length; },
    feed({ faces, metrics }) {
      if (index >= order.length) return { status: 'done' };
      if (faces > 1) {
        held = 0;
        if (index > 0) { index = 0; restarts += 1; return { status: 'restart', reason: 'many' }; }
        return { status: 'many' };
      }
      if (faces === 0 || !metrics) {
        lost += 1;
        held = 0;
        // Face gone for too long mid-way: someone could swap in another face.
        if (lost > maxLostFrames && index > 0) { index = 0; restarts += 1; lost = 0; return { status: 'restart' }; }
        return { status: 'noface' };
      }
      lost = 0;
      if (metrics.size < MIN_FACE_SIZE) { held = 0; return { status: 'closer' }; }
      if (!moveSeen(order[index], metrics)) { held = 0; return { status: 'waiting' }; }
      held += 1;
      if (held < HOLD_FRAMES) return { status: 'holding' };
      const captured = order[index];
      index += 1;
      held = 0;
      return { status: index >= order.length ? 'done' : 'next', capture: captured };
    }
  };
}
