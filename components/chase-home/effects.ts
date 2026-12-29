// Motion for the homepage. Returns a clean-up function for useEffect.
// Everything here is skipped when the visitor asks for reduced motion.
export function startEffects(root: HTMLElement, s: Record<string, string>) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stop = new AbortController();
  const { signal } = stop;
  const all = <T extends Element>(q: string) => [...root.querySelectorAll<T>(q)];
  const play = (v: HTMLVideoElement) => v.play().catch(() => {});

  // Opening words: once per visit, also when someone comes back from another page.
  try {
    if (sessionStorage.chaseSeen) document.documentElement.dataset.chaseSeen = '1';
    sessionStorage.chaseSeen = '1';
  } catch {}

  // Headings rise in, and the red map lines draw, as they are scrolled to.
  const seen = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add(s.on);
        seen.unobserve(e.target);
      }),
    { threshold: 0.12 },
  );
  if (!still)
    all<HTMLElement>(`.${s.rise}`).forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight) return;
      el.classList.add(s.wait);
      seen.observe(el);
    });

  // Banner video: an upright cut for phones, a wide cut for everything else.
  const hero = root.querySelector<HTMLVideoElement>('[data-hero]')!;
  const pause = root.querySelector<HTMLButtonElement>('[data-pause]')!;
  const cut = innerWidth < innerHeight ? 'p' : 'w';
  const label = () => (pause.textContent = hero.paused ? 'Play video' : 'Pause video');
  hero.muted = true;
  hero.src = `/assets/home/hero-${cut}.mp4`;
  hero.addEventListener('play', label, { signal });
  hero.addEventListener('pause', label, { signal });
  pause.addEventListener('click', () => (hero.paused ? play(hero) : hero.pause()), { signal });
  if (still) label();
  else play(hero).then(label);

  // Gallery clips play only while they are on screen.
  const clips = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting && !still) play(v);
        else v.pause();
      }),
    { threshold: 0.4 },
  );
  all<HTMLVideoElement>('[data-clip]').forEach((v) => {
    v.muted = true;
    clips.observe(v);
  });

  // Past-run cards: arrow buttons and arrow keys.
  const cards = root.querySelector<HTMLElement>('[data-cards]')!;
  const step = (by: number) =>
    cards.scrollBy({ left: by * ((cards.firstElementChild as HTMLElement).offsetWidth + 10), behavior: still ? 'auto' : 'smooth' });
  all<HTMLElement>('[data-step]').forEach((b) => b.addEventListener('click', () => step(Number(b.dataset.step)), { signal }));
  cards.addEventListener(
    'keydown',
    (e) => {
      const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
      if (!by) return;
      e.preventDefault();
      step(by);
    },
    { signal },
  );

  // Words light up, photos drift, and the header hides on the way down.
  const words = all<HTMLElement>('[data-fill] span');
  const fill = root.querySelector('[data-fill]')!;
  const drift = all<HTMLElement>('[data-drift]');
  const html = document.documentElement;
  let last = scrollY;
  let queued = 0;
  const update = () => {
    queued = 0;
    const h = innerHeight;
    const progress = still ? 1 : (h * 0.85 - fill.getBoundingClientRect().top) / (h * 0.5);
    words.forEach((w, i) => w.classList.toggle(s.lit, i / words.length < progress));
    if (!still)
      drift.forEach((img) => {
        const box = img.parentElement!.getBoundingClientRect();
        const k = Math.min(1, Math.max(0, box.bottom / (h + box.height)));
        img.style.translate = `0 ${-(1 - k) * 10}%`;
      });
    html.toggleAttribute('data-chase-header-up', scrollY > last && scrollY > h * 0.6);
    last = scrollY;
  };
  addEventListener('scroll', () => (queued ||= requestAnimationFrame(update)), { passive: true, signal });
  update();

  return () => {
    stop.abort();
    seen.disconnect();
    clips.disconnect();
    cancelAnimationFrame(queued);
    html.removeAttribute('data-chase-header-up');
  };
}
