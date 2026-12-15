import { $, all, esc, fresh, temporary } from './core.js';
import { myLinks, linkURL, publish, revokeLink } from './links.js';
import { play } from './profile.js';
const date = (n) =>
  new Date(n).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
const profileText = [
  'name',
  'handle',
  'pronouns',
  'bio',
  'status',
  'since',
  'tag',
  'message',
  'presence',
];
const styleOnly = (look) => {
  const out = { ...look },
    blank = fresh();
  for (const k of profileText) out[k] = blank[k] || '';
  return out;
};
const copy = async (url, button) => {
  try {
    await navigator.clipboard.writeText(url);
    button.textContent = 'Copied';
    return true;
  } catch {
    button.textContent = 'Select link';
    return false;
  }
};
function revokeButton(btn, row, success, notify) {
  btn.onclick = async () => {
    if (
      !confirm(
        'Revoke this link? People will no longer be able to open it. Copies they already have will stay available.',
      )
    )
      return;
    btn.disabled = true;
    try {
      await revokeLink(row);
      success();
    } catch (e) {
      notify(e.message);
      btn.disabled = false;
    }
  };
}
export function manageLinks({ notify, open }) {
  const holder = $('#myLinks'),
    rows = myLinks();
  $('#linkCount').textContent = rows.length + ' active';
  holder.innerHTML = rows.length
    ? rows
        .map(
          (row, n) =>
            '<article class="sharedItem"><div><strong>' +
            (row.personal ? 'Full profile' : 'Style only') +
            ' · ' +
            esc(date(row.created)) +
            '</strong><small>Expires ' +
            esc(date(row.until)) +
            ' · ' +
            esc(row.id.slice(-6)) +
            '</small></div><div class="row"><button data-recopy="' +
            n +
            '">Copy link</button><button data-stop="' +
            n +
            '">Revoke</button></div></article>',
        )
        .join('')
    : '<div class="noLinks">No active links saved in this browser.</div>';
  all('[data-recopy]').forEach(
    (btn) =>
      (btn.onclick = async () => {
        const url = linkURL(rows[+btn.dataset.recopy]);
        if (!(await copy(url, btn))) open(url);
      }),
  );
  all('[data-stop]').forEach((btn) =>
    revokeButton(
      btn,
      rows[+btn.dataset.stop],
      () => {
        manageLinks({ notify, open });
        notify('Link revoked.');
      },
      notify,
    ),
  );
}
export function shareDialog({ look, media, card, chat, modal, cleanup, notify, privacy }) {
  const ctrl = new AbortController(),
    signal = ctrl.signal;
  modal(
    'Share a look',
    '<div class="shareGrid"><div class="shareSample"><small>RECIPIENT PREVIEW</small><div id="recipient"></div></div><div class="shareControls"><h3>What should they see?</h3><p>Anyone with the link can try this snapshot in a temporary Studio and save their own copy.</p><label class="scopeCard"><input type="radio" name="scope" value="style" checked><span><strong>Style only</strong>Avatar, banner, colors, fonts, role colors and cosmetics with placeholder text.</span></label><label class="scopeCard"><input type="radio" name="scope" value="full"><span><strong>Full profile</strong>Everything above plus your name, username, bio, status, pronouns, tag, member date and chat sample.</span></label><label id="expiresField">Link expires in<select id="expiry"><option value="1">1 hour</option><option value="24" selected>24 hours</option><option value="168">7 days</option></select></label><p class="shareFine"><strong>Never share passwords, codes or account tokens.</strong> Check the visible crops of images and GIFs for private details. Public artwork credits travel with the look.</p><button class="primary fill" id="createLink">Create link</button><small id="shareProgress" role="status">Your browser encrypts the snapshot before upload.</small><button class="textAction" id="manageLink">Privacy &amp; link management</button></div></div>',
    'shareDialog',
  );
  cleanup(() => ctrl.abort());
  const see = () => {
    const personal = $('[name=scope]:checked').value === 'full',
      preview = personal ? look : styleOnly(look);
    $('#recipient').innerHTML =
      card(preview, true) + chat(preview) + (preview.plate !== 'none' ? chat(preview, 2) : '');
    $('#createLink').textContent = personal ? 'Create full profile link' : 'Create style link';
    play();
  };
  all('[name=scope]').forEach((b) => (b.onchange = see));
  see();
  $('#manageLink').onclick = () => {
    $('#dialog').close();
    privacy();
  };
  $('#createLink').onclick = async (e) => {
    const btn = e.currentTarget,
      personal = $('[name=scope]:checked').value === 'full',
      hours = +$('#expiry').value;
    const pane = $('.shareControls'),
      progress = (msg) => {
        if (!signal.aborted) $('#shareProgress').textContent = msg;
      };
    try {
      pane.inert = true;
      btn.textContent = 'Preparing…';
      const item = await publish({ look, media, personal, hours, progress, signal });
      if (signal.aborted) return;
      pane.inert = false;
      const url = linkURL(item);
      pane.innerHTML =
        '<div class="readyMark">LINK READY</div><h3>' +
        (personal ? 'Full profile' : 'Style only') +
        '</h3><p>Expires ' +
        esc(date(item.until)) +
        '. Anyone with the complete link can view and copy this look. Later edits stay separate.</p><label>Share link<input id="createdLink" readonly spellcheck="false"></label><button id="copyResult" class="fill primary">Copy link</button><a class="openPreview" target="_blank" rel="noopener noreferrer" href="' +
        esc(url) +
        '">Try this link in a new tab ↗</a><p class="shareFine">Keep the part after #. It unlocks the profile. Revoke access here or in Privacy on this browser.</p><button id="stopResult">Revoke link</button>';
      $('#createdLink').value = url;
      $('#createdLink').onclick = (e) => e.target.select();
      $('#copyResult').onclick = async (e) => {
        if (!(await copy(url, e.currentTarget)) && !signal.aborted) {
          $('#createdLink').select();
          notify('Use your device’s Copy command.');
        }
      };
      revokeButton(
        $('#stopResult'),
        item,
        () => {
          if (!signal.aborted) $('#dialog').close();
          notify('Link revoked.');
        },
        notify,
      );
    } catch (e) {
      if (signal.aborted) return;
      pane.inert = false;
      progress(e.message || 'Could not create the link.');
      btn.textContent = 'Try again';
    }
  };
}
export function openFailure(message) {
  document.querySelector('main').hidden = true;
  $('#top').hidden = true;
  $('#peek').hidden = true;
  const note = document.createElement('section');
  note.className = 'linkError';
  note.innerHTML =
    '<img width="46" src="/focus.svg" alt=""><h1>Shared look unavailable</h1><p>' +
    esc(message) +
    '</p><p>Your drafts and Library are unchanged.</p><a href="/">Open my workshop</a>';
  document.body.append(note);
}
export function privacyView({ notify, modal, settings, forget, remove, seenCount }) {
  const page = $('#privacyPage');
  const privacy = () => {
    $('#toast').hidden = true;
    document.body.classList.remove('peek');
    document.body.classList.add('viewPrivacy');
    page.hidden = false;
    $('main').hidden = true;
    $('#privacyTab').setAttribute('aria-pressed', 'true');
    all('[data-tab]').forEach((btn) => btn.setAttribute('aria-pressed', 'false'));
    if (!temporary) history.replaceState(null, '', '#privacy');
    const open = (url) => {
      modal(
        'Copy link',
        '<p>Copy the entire link, including the key after #.</p><input id="manualLink" readonly aria-label="Link">',
        'narrow',
      );
      $('#manualLink').value = url;
      $('#manualLink').select();
    };
    if (!temporary) manageLinks({ notify, open });
    $('#privacySources').onclick = settings;
    $('#eraseHistory').textContent = 'Clear seen history (' + seenCount() + ')';
    $('#eraseHistory').onclick = () => {
      forget();
      $('#eraseHistory').textContent = 'Clear seen history (0)';
      notify('Viewed image history cleared.');
    };
    $('#clearWorkshop').onclick = remove;
    $('#localControls').hidden = temporary;
    $('#guestPrivacy').hidden = !temporary;
    $('#privacySources').hidden = temporary;
    $('#linkList').hidden = temporary;
    page.scrollTop = 0;
    $('#privacyHeading').focus({ preventScroll: true });
  };
  const leave = () => {
    if (page.hidden) return;
    if (!temporary && location.hash === '#privacy')
      history.replaceState(null, '', location.pathname + location.search);
    page.hidden = true;
    document.body.classList.remove('viewPrivacy');
    $('main').hidden = false;
    $('#privacyTab').setAttribute('aria-pressed', 'false');
  };
  $('#privacyTab').onclick = privacy;
  return { privacy, leave };
}
