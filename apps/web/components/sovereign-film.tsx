'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './sovereign-backdrop.module.css';

export function SovereignFilm() {
  const ref = useRef<HTMLVideoElement>(null);
  const [eligible, setEligible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => { setEligible(!preference.matches); if (preference.matches) ref.current?.pause(); };
    sync();
    preference.addEventListener('change', sync);
    return () => preference.removeEventListener('change', sync);
  }, []);
  useEffect(() => {
    if (eligible && !failed) void ref.current?.play().catch(() => setPlaying(false));
  }, [eligible, failed]);
  if (!eligible || failed) return null;
  return <>
    <video ref={ref} className={styles.film} data-sovereign-film data-playing={playing} data-has-frame={hasFrame} aria-hidden="true" muted loop playsInline preload="metadata" src="/marketing/sovereign/sovereign-film.mp4" onPlaying={() => { setHasFrame(true); setPlaying(true); }} onPause={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false); }} />
    <button type="button" className={styles.filmControl} onClick={() => { const video=ref.current; if (!video) return; if (video.paused) void video.play().catch(() => setPlaying(false)); else video.pause(); }}>{playing ? 'Pause background motion' : 'Play background motion'}</button>
  </>;
}
