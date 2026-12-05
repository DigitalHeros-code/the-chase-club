'use client';

// The live selfie: the camera feed runs through a face tracker on the phone
// itself (MediaPipe, served from this site; no picture leaves the phone
// until the check is done). The person does the moves the server picked,
// and a still is taken at each one for Club Admin.
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, Smile, Mic, ScanFace } from 'lucide-react';
import { createLivenessRun, faceMetrics } from '../../lib/liveness';
import styles from '../../app/connect/connect.module.css';

const TIME_LIMIT_MS = 75 * 1000;
const STILL_MAX_EDGE = 560;

const LABEL = {
  front: 'Look straight at the camera',
  left: 'Turn your head to your left',
  right: 'Turn your head to your right',
  blink: 'Blink both eyes',
  smile: 'Give a big smile',
  mouth: 'Open your mouth wide'
};
const ICON = { front: ScanFace, left: ArrowLeft, right: ArrowRight, blink: Eye, smile: Smile, mouth: Mic };
const HINT = {
  noface: 'We can’t see your face. Good light helps.',
  many: 'Only you in the picture, please.',
  closer: 'Come a little closer.',
  restart: 'We lost you for a moment, starting again.'
};

function still(video) {
  const scale = Math.min(1, STILL_MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(video.videoWidth * scale);
  c.height = Math.round(video.videoHeight * scale);
  c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.78);
}

/** steps: ['left','blink','smile']; onDone(frames); onFail(message) */
export default function LiveCheck({ steps, onDone, onFail }) {
  const videoRef = useRef(null);
  const [phase, setPhase] = useState('loading');
  const [step, setStep] = useState('front');
  const [index, setIndex] = useState(0);
  const [hint, setHint] = useState('');

  useEffect(() => {
    let stopped = false;
    let stream = null;
    let landmarker = null;
    let raf = 0;
    const frames = [];
    const run = createLivenessRun(steps);
    const fail = (msg) => { if (!stopped) { stopped = true; cleanup(); onFail(msg); } };
    const cleanup = () => {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      try { landmarker?.close(); } catch {}
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      } catch {
        return fail('We could not open your camera. Allow camera access for this site, or use the photo option below.');
      }
      if (stopped) return cleanup();
      const video = videoRef.current;
      video.srcObject = stream;
      await video.play().catch(() => {});

      try {
        const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
        const files = await FilesetResolver.forVisionTasks('/mediapipe');
        const opts = (delegate) => ({
          baseOptions: { modelAssetPath: '/mediapipe/face_landmarker.task', delegate },
          runningMode: 'VIDEO',
          numFaces: 2,
          outputFaceBlendshapes: true
        });
        try { landmarker = await FaceLandmarker.createFromOptions(files, opts('GPU')); }
        catch { landmarker = await FaceLandmarker.createFromOptions(files, opts('CPU')); }
      } catch (err) {
        console.warn('[connect] face tracker failed to load', err);
        return fail('The live check does not work on this phone or browser. Use the photo option below.');
      }
      if (stopped) return cleanup();
      setPhase('running');

      const started = performance.now();
      let lastTime = -1;
      const tick = () => {
        if (stopped) return;
        if (performance.now() - started > TIME_LIMIT_MS) return fail('That took too long. Try again in good light, holding the phone at eye level.');
        if (video.readyState >= 2 && video.currentTime !== lastTime) {
          lastTime = video.currentTime;
          const res = landmarker.detectForVideo(video, performance.now());
          const faces = res.faceLandmarks?.length || 0;
          const metrics = faces === 1 ? faceMetrics(res.faceLandmarks[0], res.faceBlendshapes?.[0]?.categories) : null;
          const out = run.feed({ faces, metrics });
          if (out.status === 'restart') frames.length = 0;
          if (out.capture) frames.push({ step: out.capture, image: still(video) });
          setHint(HINT[out.status] || '');
          setStep(run.step);
          setIndex(run.index);
          if (out.status === 'done') {
            stopped = true;
            setPhase('done');
            cleanup();
            onDone(frames);
            return;
          }
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();

    return () => { stopped = true; cleanup(); };
    // The steps are fixed for one run; the parent remounts for a new run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const Icon = ICON[step] || ScanFace;
  const total = steps.length + 1;
  return (
    <div className={styles.live}>
      <div className={styles.liveCam}>
        <video ref={videoRef} playsInline muted aria-label="Your camera" />
        <div className={styles.liveOval} aria-hidden="true" />
      </div>
      <div className={styles.liveSay} aria-live="polite">
        {phase === 'loading' ? (
          <b>Starting the camera…</b>
        ) : phase === 'done' ? (
          <b>Done. Sending…</b>
        ) : (
          <>
            <Icon size={22} />
            <b>{LABEL[step]}</b>
            <span className={styles.liveCount}>{Math.min(index + 1, total)} / {total}</span>
          </>
        )}
      </div>
      <p className={styles.liveHint}>{hint || ' '}</p>
      <ol className={styles.liveDots} aria-hidden="true">
        {Array.from({ length: total }, (_, i) => <li key={i} className={i < index ? styles.dotOn : ''} />)}
      </ol>
    </div>
  );
}
