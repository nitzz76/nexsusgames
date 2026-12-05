(() => {
  try {
    const savedTheme = JSON.parse(localStorage.getItem('pocket-arcade-v1:theme'));
    if (savedTheme === 'light' || savedTheme === 'dark') {
      document.documentElement.dataset.theme = savedTheme;
    }
  } catch {}
  // Apply a guaranteed unique accent color per puzzle.
  const slugs=["blackbox","bridges","cube","dominosa","fifteen","filling","flip","flood","galaxies","guess","inertia","keen","lightup","loopy","magnets","map","mines","mosaic","net","netslide","palisade","pattern","pearl","pegs","range","rect","samegame","signpost","singles","sixteen","slant","solo","tents","towers","tracks","twiddle","undead","unequal","unruly","untangle"];
  const slug = location.pathname.split('/').pop().replace(/\.html$/i, '');
  const idx = 20 + Math.max(0, slugs.indexOf(slug));
  const h = Math.round((idx * 137.508) % 360);
  document.documentElement.style.setProperty('--orange', `hsl(${h} 82% 60%)`);

  // When opened directly outside the Pocket Arcade iframe, add a back link.
  if (window.self === window.top) {
    const bar = document.createElement('div');
    bar.className = 'standalone-bar';
    const link = document.createElement('a');
    link.href = '../#arcade';
    link.textContent = '← Back to Pocket Arcade';
    const tag = document.createElement('span');
    tag.textContent = 'HTML5 · Open-Source Puzzle';
    tag.style.color = 'var(--muted)';
    bar.append(link, tag);
    document.body.prepend(bar);
  }

  // Keep canvas focused when clicked and play subtle Web Audio click feedback across all 40 puzzles.
  let ctx;
  function playClick(hz = 380) {
    try {
      const savedSound = JSON.parse(localStorage.getItem('pocket-arcade-v1:sound'));
      if (savedSound === false) return;
      ctx ??= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, ctx.currentTime);
      o.frequency.exponentialRampToValueAtTime(hz * 0.75, ctx.currentTime + 0.045);
      g.gain.setValueAtTime(0.025, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.05);
    } catch {}
  }

  window.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('puzzlecanvas');
    if (canvas) {
      canvas.addEventListener('pointerdown', () => { canvas.focus({ preventScroll: true }); playClick(420); });
      canvas.addEventListener('keydown', () => playClick(340));
    }
  });
})();
