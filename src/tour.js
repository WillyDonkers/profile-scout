import { $, temporary } from './core.js';

// The tour points at live controls. It never calls the actions they demonstrate.
export function installTour({ first, put, icon }) {
  const record = (value) => {
    if (!temporary)
      try {
        put('tour', value);
      } catch {}
  };
  const phone = matchMedia('(max-width:800px)');
  const intro = document.createElement('section');
  const dismiss = (result) => {
    intro.remove();
    record(result);
  };
  if (first && !temporary) {
    intro.id = 'welcomeTour';
    intro.setAttribute('aria-label', 'Welcome to Profile Scout');
    intro.innerHTML =
      '<div class="welcomeArt" aria-hidden="true"><img src="/art/face30.webp" alt=""></div><div class="welcomeCopy"><strong>Make your first profile</strong><span>See how artwork, motion and sharing fit together.</span></div><div class="welcomeActions"><button id="skipIntro">Skip</button><button id="takeTour" class="primary">Take the tour ' +
      icon('ArrowRight') +
      '</button></div>';
    $('#scroll').prepend(intro);
    $('#skipIntro').onclick = () => {
      dismiss('skipped');
      $('#grid .shot')?.focus({ preventScroll: true });
    };
    $('#takeTour').onclick = () => start();
    record('offered');
    // Starting work counts as declining the invitation. Keep the gallery
    // still until the interaction has completed.
    document.addEventListener('click', (e) => {
      if (!intro.isConnected || intro.contains(e.target)) return;
      if (
        e.target.closest(
          '#grid .shot,#filters,#upload,#search button,[data-tab]:not([data-tab=art]),#examples,#defaults,#commit',
        )
      )
        intro.remove();
    });
    $('#search').addEventListener('submit', () => intro.remove(), { once: true });
  }
  function start() {
    if ($('#guideTour') || !$('#privacyPage').hidden) return;
    const wasPeek = document.body.classList.contains('peek'),
      fromIntro = intro.isConnected;
    const cameFromArt = !$('#discover').hidden;
    const originalScroll = $('#scrollSide').scrollTop;
    const active = document.activeElement;
    const restoreFocus = fromIntro
      ? $('#grid .shot')
      : active?.closest('#dialog')
        ? $('#help')
        : active;
    intro.remove();
    let index = 0;
    const guide = document.createElement('dialog');
    guide.id = 'guideTour';
    guide.setAttribute('aria-labelledby', 'guideTitle');
    guide.setAttribute('aria-describedby', 'guideText');
    guide.innerHTML =
      '<div class="guideLight" aria-hidden="true"></div><div class="guidePanel"><div class="guideHead"><span id="guideCount"></span><button id="skipTour" aria-label="Skip tour">Skip tour ' +
      icon('X') +
      '</button></div><div class="guideProgress" aria-hidden="true"></div><div aria-live="polite" aria-atomic="true"><h2 id="guideTitle"></h2><p id="guideText"></p></div><div class="guideFoot"><button id="tourBack">Back</button><button id="tourNext" class="primary" autofocus></button></div></div>';
    const steps = [
      {
        target: () => (cameFromArt ? '#filters .seg' : '[data-tab=art]'),
        title: 'Pair an avatar with a banner',
        text: 'In <b>Find artwork</b>, pick an avatar, then switch to <b>Banners</b>. Try the starters, search for artwork or use <b>Add image</b> to bring your own.',
      },
      {
        target: () => (phone.matches ? '#peek' : '#mock'),
        title: 'Check the small details',
        text: () =>
          (phone.matches ? 'The <b>Live preview</b> button opens' : 'The preview shows') +
          ' your profile card, a chat message and your avatar at different sizes. Try a <b>Decoration</b> to see how it frames the artwork.',
      },
      {
        target: () => (cameFromArt ? '#crops,#dock,#commit' : '#crops,#dock'),
        title: 'Try three looks side by side',
        text:
          '<b>Edit crop</b> lets you frame the image. Use <b>Pin look</b> to keep up to three versions, then open <b>Compare</b>.' +
          (cameFromArt
            ? ' Choose <b>Use in Studio</b> to put your favorite into the active draft.'
            : ''),
      },
      {
        target: () => '[data-tab=studio]',
        title: 'Make the profile yours',
        text: temporary
          ? 'Try colors, name styles and effects in <b>Studio</b>. <b>Motion studio</b> animates your artwork. <b>Save a copy</b> adds your version to your Library without changing either regular draft.'
          : 'In <b>Studio</b>, edit your name, colors and cosmetics. Try <b>Motion studio</b> to animate your artwork. Your drafts autosave here. <b>Save look</b> keeps a separate Library copy.',
      },
      {
        target: () => '#share,#export',
        title: 'Share a look or take it with you',
        text: '<b>Share</b> opens your look in a temporary Studio for others. Select <b>Full profile</b> to include your text. Revoke links in <b>Privacy</b>. <b>Export</b> downloads a ZIP for manual setup in Discord.',
      },
    ];
    document.body.append(guide);
    const panel = $('.guidePanel'),
      light = $('.guideLight'),
      next = $('#tourNext'),
      back = $('#tourBack');
    let frame = 0;
    function position() {
      if (!guide.open) return;
      const step = steps[index],
        mobile = phone.matches;
      // Only the mobile preview is hidden behind a separate screen. Opening
      // it visually keeps the user's tab, drafts, scroll position and pins intact.
      document.body.classList.toggle('peek', mobile && index === 2);
      $('#guideText').innerHTML = typeof step.text === 'function' ? step.text() : step.text;
      const w = guide.clientWidth,
        h = guide.clientHeight,
        gap = 16,
        edge = 12;
      const rects = [...document.querySelectorAll(step.target())]
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width && r.height);
      const x = Math.max(4, Math.min(...rects.map((r) => r.left)) - 5),
        y = Math.max(4, Math.min(...rects.map((r) => r.top)) - 5);
      const r = Math.min(w - 4, Math.max(...rects.map((r) => r.right)) + 5),
        b = Math.min(h - 4, Math.max(...rects.map((r) => r.bottom)) + 5);
      const pw = panel.offsetWidth,
        ph = panel.offsetHeight;
      const fit = (a, size, max) => Math.max(edge, Math.min(max - size - edge, a));
      let left = fit((x + r - pw) / 2, pw, w),
        top = fit((y + b - ph) / 2, ph, h);
      const canSide = !mobile && [1, 2].includes(index);
      let show = rects.length > 0 && x < r && y < b;
      if (canSide && x >= edge + pw + gap) left = x - pw - gap;
      else if (h - b >= edge + ph + gap) top = b + gap;
      else if (y >= edge + ph + gap) top = y - ph - gap;
      else if (x >= edge + pw + gap) left = x - pw - gap;
      else if (w - r >= edge + pw + gap) left = r + gap;
      else show = false;
      guide.classList.toggle('guideCenter', !show);
      if (!show) {
        left = (w - pw) / 2;
        top = (h - ph) / 2;
      }
      Object.assign(light.style, {
        left: x + 'px',
        top: y + 'px',
        width: r - x + 'px',
        height: b - y + 'px',
      });
      Object.assign(panel.style, { left: left + 'px', top: top + 'px' });
    }
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    };
    function draw() {
      const step = steps[index],
        last = index === steps.length - 1;
      $('#guideCount').textContent = 'Quick tour · ' + (index + 1) + ' of ' + steps.length;
      $('.guideProgress').innerHTML = steps
        .map((_, i) => (i <= index ? '<i class="filled"></i>' : '<i></i>'))
        .join('');
      $('#guideTitle').textContent = step.title;
      back.hidden = index === 0;
      next.innerHTML = last ? 'Finish ' + icon('Check') : 'Next ' + icon('ArrowRight');
      panel.scrollTop = 0;
      if (index === 1 && !phone.matches) $('#scrollSide').scrollTop = 0;
      position();
      next.focus({ preventScroll: true });
    }
    function close(result) {
      if (!guide.open) return;
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      window.removeEventListener('hashchange', abandon);
      document.body.classList.toggle('peek', wasPeek);
      $('#scrollSide').scrollTop = originalScroll;
      guide.close();
      guide.remove();
      record(result);
      if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
    }
    const abandon = () => close('skipped');
    back.onclick = () => {
      if (index) {
        index--;
        draw();
      }
    };
    next.onclick = () => {
      if (index === steps.length - 1) close('finished');
      else {
        index++;
        draw();
      }
    };
    $('#skipTour').onclick = abandon;
    guide.oncancel = (e) => {
      e.preventDefault();
      abandon();
    };
    guide.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        (e.key === 'ArrowRight' ? next : back).click();
      }
    };
    window.addEventListener('resize', resize);
    window.addEventListener('hashchange', abandon);
    guide.showModal();
    draw();
    document.fonts.ready.then(() => {
      if (guide.open) resize();
    });
  }
  return start;
}
