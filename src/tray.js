'use strict';
// One tray for both surfaces. Callers resolve ephemeral artwork to a durable
// media id before taking a snapshot. The editor's working copies stay separate.
window.createLookTray = ({
  compareMotion,
  root,
  items,
  save,
  apply,
  card,
  face,
  chat,
  describe,
  review,
  notify,
  esc,
}) => {
  const modal = document.createElement('dialog');
  modal.id = 'lookTray';
  modal.setAttribute('aria-labelledby', 'trayHeading');
  root.append(modal);
  const hosts = [],
    clone = structuredClone;
  function compare(reports) {
    const facts = [];
    function best(k, desc, sign, gap) {
      const a = reports
        .map((r, i) => [r?.[k], i])
        .filter(([v]) => Number.isFinite(v))
        .sort((a, b) => sign * (b[0] - a[0]));
      if (a.length !== reports.length || a.length < 2 || Math.abs(a[0][0] - a.at(-1)[0]) < gap)
        return;
      const winners = a.filter(([v]) => Math.abs(v - a[0][0]) < gap).map(([, i]) => i + 1);
      facts.push(
        '<div><strong>' +
          desc +
          '</strong><span>' +
          (winners.length === 1 ? 'Look ' : 'Looks ') +
          winners.join(' & ') +
          '</span></div>',
      );
    }
    best('contrast', 'Strongest contrast at 32 px', 1, 3);
    best('edge', 'Smoothest banner edge', -1, 4);
    best('name', 'Highest name contrast', 1, 0.25);
    best('coverage', 'Least center coverage', -1, 3);
    return (
      facts.join('') ||
      '<span>' +
        (reports.length === 1
          ? 'Pin a second look to compare.'
          : 'No clear difference in the available measurements. Compare expression and framing by eye.') +
        '</span>'
    );
  }
  let replacing = null,
    busy = false,
    mode = 'Profile',
    plain = false,
    square = false,
    epoch = 0;
  const q = (s) => modal.querySelector(s);
  const pinIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 3 6 6-3 1-4 4-1 5-8-8 5-1 4-4zM9 15l-6 6"/></svg>';
  const identity = (l) =>
    JSON.stringify(
      Object.keys(l)
        .sort()
        .filter((k) => k !== 'locks')
        .map((k) => [k, l[k]]),
    );
  const refresh = () => {
    for (const el of hosts) {
      const count = items.length;
      el.querySelector('.trayCount').innerHTML = items
        .map((l) => face({ ...l, deco: 'none' }, '23px').replace('alt="avatar"', 'alt=""'))
        .join('');
      el.querySelector('.traySize').textContent = count + '/3';
      el.querySelector('[data-tray-open]').setAttribute(
        'aria-label',
        'Compare pinned looks, ' + count + ' of 3',
      );
      el.querySelector('[data-tray-pin]').disabled = busy || el.dataset.disabled === 'true';
    }
  };
  const bind = (host, read) => {
    hosts.push(host);
    host.classList.add('trayDock');
    host.innerHTML =
      '<button data-tray-pin title="Keep a copy of this look">' +
      pinIcon +
      'Pin look</button><button data-tray-open aria-haspopup="dialog"><span class="trayCount"></span>Compare <span class="traySize"></span></button>';
    host.querySelector('[data-tray-open]').onclick = () => {
      if (!busy) {
        replacing = null;
        open();
      }
    };
    host.querySelector('[data-tray-pin]').onclick = () => pin(read);
    refresh();
    return (enabled) => {
      host.dataset.disabled = String(!enabled);
      host.querySelector('[data-tray-pin]').disabled = !enabled || busy;
    };
  };
  async function write(next) {
    const before = items.slice();
    items.splice(0, items.length, ...next);
    try {
      await save();
    } catch (err) {
      items.splice(0, items.length, ...before);
      throw err;
    }
  }
  async function pin(read) {
    if (busy) return;
    busy = true;
    refresh();
    try {
      const candidate = clone(await read());
      const found = items.findIndex((l) => identity(l) === identity(candidate));
      if (found !== -1) {
        notify('Already pinned as look ' + (found + 1) + '.');
        return;
      }
      if (items.length === 3) {
        replacing = candidate;
        open();
        return;
      }
      await write([...items, candidate]);
      notify('Pinned look ' + items.length + ' of 3. Your draft is unchanged.');
    } catch (e) {
      notify(e.message);
    } finally {
      busy = false;
      refresh();
    }
  }
  function open() {
    const id = ++epoch;
    const title = replacing ? 'Replace a pinned look' : 'Compare looks';
    const label = replacing
      ? 'All three spaces are filled. Choose which pin to replace, or cancel to keep them all.'
      : 'Pin up to three versions from Find artwork or Studio. Changes here leave the pins intact.';
    const focus = modal.contains(modal.getRootNode().activeElement)
      ? modal.getRootNode().activeElement?.dataset?.action
      : '';
    const control = (key, text, pressed) =>
      '<button data-action="' +
      key +
      '"' +
      (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') +
      '>' +
      text +
      '</button>';
    const block = (l, i) => {
      const show = plain ? { ...l, deco: 'none', frame: 'none', plate: 'none', fx: 'none' } : l;
      const info = describe(l);
      return (
        '<section class="trayChoice"><div class="trayTop"><strong>Look ' +
        (i + 1) +
        '</strong><span title="' +
        esc(info) +
        '">' +
        esc(info) +
        '</span></div>' +
        '<div class="trayCanvas">' +
        (mode === 'Profile' ? card(show, true, true) : '') +
        '</div>' +
        '<div class="traySamples">' +
        [80, 48, 32]
          .map((n) => '<div>' + face(show, n + 'px') + '<small>' + n + ' px</small></div>')
          .join('') +
        '</div>' +
        '<div class="trayChat">' +
        chat(show, 0) +
        (mode === 'Chat' ? chat(show, 2) : '') +
        '</div>' +
        '<div class="trayPalette" aria-label="Profile and name colors">' +
        [...l.theme, ...l.prism]
          .map((c) => '<i style="background:' + esc(c) + '" title="' + esc(c) + '"></i>')
          .join('') +
        '</div>' +
        '<div data-report="' +
        i +
        '" class="trayReport" role="status"></div>' +
        '<footer>' +
        (replacing
          ? control('replace-' + i, 'Replace look ' + (i + 1))
          : control('use-' + i, 'Use in Studio') + control('remove-' + i, 'Unpin')) +
        '</footer></section>'
      );
    };
    modal.innerHTML =
      '<div class="trayHeader"><div><h2 id="trayHeading">' +
      title +
      '</h2><p>' +
      label +
      '</p></div>' +
      control('close', replacing ? 'Cancel' : 'Done') +
      '</div>' +
      (items.length
        ? '<div class="traySwitch">' +
          control('Profile', 'Profile', mode === 'Profile') +
          control('Chat', 'Chat', mode === 'Chat') +
          control('plain', 'Hide extras', plain) +
          control('square', 'Square', square) +
          control('review', 'Check looks') +
          (items.length > 1 && compareMotion ? control('motion', 'Motion') : '') +
          '</div>'
        : '') +
      '<div id="traySummary" hidden></div><div class="trayRows ' +
      (square ? 'squareMode' : '') +
      '">' +
      items.map(block).join('') +
      Array.from(
        { length: 3 - items.length },
        (_, n) =>
          '<div class="trayEmpty"><strong>Look ' +
          (items.length + n + 1) +
          '</strong><span>Choose an image and select Pin look.</span></div>',
      ).join('') +
      '</div><p id="trayStatus" role="status"></p>';
    if (!modal.open) modal.showModal();
    if (focus && /^(plain|square|Profile|Chat)$/.test(focus))
      q('[data-action="' + focus + '"]')?.focus({ preventScroll: true });
    modal.onclick = async (e) => {
      const button = e.target.closest('[data-action]');
      if (!button || busy) return;
      const [key, num] = button.dataset.action.split('-'),
        i = Number(num);
      if (key === 'close') return modal.close();
      if (key === 'use') {
        const l = clone(items[i]);
        modal.close();
        apply(l);
        return;
      }
      if (key === 'motion') {
        modal.close();
        compareMotion();
        return;
      }
      if (key === 'review') {
        button.disabled = true;
        const reports = await Promise.all(
          items.map(async (l, n) => {
            const el = q('[data-report="' + n + '"]');
            el.textContent = 'Checking crop and colors…';
            try {
              const result = await review(clone(l));
              if (id === epoch) el.textContent = result.report;
              return result;
            } catch {
              el.textContent = 'Could not check this source. Compare the small sizes above.';
            }
          }),
        );
        button.disabled = false;
        if (epoch === id) {
          const target = q('#traySummary');
          target.innerHTML = compare(reports);
          target.hidden = false;
          q('#trayStatus').textContent =
            'Checks use the pinned crops and a decoration sample. Higher contrast helps details stand out. A smaller edge difference gives a softer transition. These are estimates.';
        }
        return;
      }
      if (key === 'replace' || key === 'remove') {
        const a = items.slice();
        if (key === 'remove') a.splice(i, 1);
        else a[i] = replacing;
        busy = true;
        refresh();
        try {
          await write(a);
          replacing = null;
          if (modal.open) open();
        } catch (err) {
          if (modal.open) q('#trayStatus').textContent = err.message;
        } finally {
          busy = false;
          refresh();
        }
        return;
      }
      if (key === 'plain') plain = !plain;
      if (key === 'square') square = !square;
      if (key === 'Profile' || key === 'Chat') mode = key;
      open();
    };
  }
  modal.addEventListener('close', () => {
    if (!modal.open) {
      epoch++;
      modal.replaceChildren();
      replacing = null;
    }
  });
  return { bind, refresh };
};
