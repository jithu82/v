const state = {
  role: null, // 'writer' | 'reader'
  currentView: null, // 'letters' | 'reasons' | 'wonder'
  envelopeMode: 'open', // 'open' | 'closed'
  reasonsMode: 'all', // 'all' | 'one'
  reasonsFilter: 'all', // 'all' | 'mine' | 'theirs' | 'favourites'
  oneReasonIndex: 0,
  oneReasonRandom: true,
  oneReasonHistory: [],
  seenRandomReasonIds: new Set(),
  isComposingOneReason: false,
  letters: [],
  reasons: [],
  reasonsNote: '',
  wonders: []
};

const THEMES = {
  minecraft: {
    label: 'minecraft',
    seal: '💚',
    envDeco: ['🐝', '⚔️', '🌸'],
    letterDeco: ['🐝', '💎', '🌻', '❤️']
  },
  movies: {
    label: 'movies / entertainment',
    seal: '🎬',
    envDeco: ['🍿', '🎟️', '⭐'],
    letterDeco: ['🎬', '🍿', '🎟️', '⭐']
  },
  music: {
    label: 'music',
    seal: '🎵',
    envDeco: ['🎧', '💿', '🎶'],
    letterDeco: ['🎵', '🎧', '💿', '✨']
  },
  medical_students: {
    label: 'medical students',
    seal: '🩺',
    envDeco: ['💊', '🩹', '💓'],
    letterDeco: ['🩺', '💓', '☕', '🩹']
  },
  couples: {
    label: 'couples',
    seal: '🎀',
    envDeco: ['💌', '🌸', '🤍'],
    letterDeco: ['🎀', '🌸', '✨', '🤍']
  },
  girl_energy: {
    label: 'girl energy',
    seal: '🌷',
    envDeco: ['🦋', '🍒', '✨'],
    letterDeco: ['🦋', '🍒', '💖', '🌸']
  },
  living_together: {
    label: 'living together',
    seal: '🏡',
    envDeco: ['☕', '🔑', '🪴'],
    letterDeco: ['☕', '🪴', '🕯️', '🔑']
  },
  marriage: {
    label: 'marriage',
    seal: '💍',
    envDeco: ['🕊️', '🤍', '✨'],
    letterDeco: ['💍', '🕊️', '🌹', '🤍']
  },
  family_with_kids: {
    label: 'family with kids',
    seal: '🧸',
    envDeco: ['☁️', '⭐', '👣'],
    letterDeco: ['🧸', '☁️', '⭐', '🌈']
  },
  intimacy: {
    label: 'intimacy',
    seal: '🌹',
    envDeco: ['🕯️', '💋', '🌙'],
    letterDeco: ['🕯️', '🌹', '🌙', '❤️']
  }
};

const els = {
  bgLayer: document.getElementById('bg-layer'),
  gateScreen: document.getElementById('gate-screen'),
  homeScreen: document.getElementById('home-screen'),
  subviewScreen: document.getElementById('subview-screen'),
  loginForm: document.getElementById('login-form'),
  passwordInput: document.getElementById('password-input'),
  togglePw: document.getElementById('toggle-pw'),
  loginError: document.getElementById('login-error'),
  lockBtn: document.getElementById('lock-btn'),
  lettersCountSub: document.getElementById('letters-count-sub'),
  reasonsCountSub: document.getElementById('reasons-count-sub'),
  backHomeBtn: document.getElementById('back-home-btn'),
  subviewTitle: document.getElementById('subview-title'),
  subviewHeaderAction: document.getElementById('subview-header-action'),
  subviewContent: document.getElementById('subview-content'),
  modalBackdrop: document.getElementById('modal-backdrop'),
  modalSheet: document.getElementById('modal-sheet'),
  modalBody: document.getElementById('modal-body'),
  modalClose: document.getElementById('modal-close')
};

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Something went wrong');
    err.status = res.status;
    throw err;
  }
  return data;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatWrittenDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) + ' · ' + d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit'
  });
}

function parseOpenOnDate(dateLabel) {
  if (!dateLabel || typeof dateLabel !== 'string') return null;
  const trimmed = dateLabel.trim();
  if (!/^\d{4}-\d{2}-\d{2}(T.*)?$/.test(trimmed)) return null;
  const d = new Date(trimmed);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isLetterLocked(letter) {
  const openAt = parseOpenOnDate(letter?.dateLabel);
  if (openAt) return openAt.getTime() > Date.now();
  return Boolean(letter?.locked);
}

function formatOpenOnLabel(dateLabel) {
  if (!dateLabel || !String(dateLabel).trim()) return '';
  const d = parseOpenOnDate(dateLabel);
  if (!d) return String(dateLabel).trim();
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  });
}

function toDatetimeLocalValue(dateLabel) {
  const d = parseOpenOnDate(dateLabel);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function showGate() {
  state.role = null;
  state.currentView = null;
  els.bgLayer.classList.add('blurred');
  els.gateScreen.classList.remove('hidden');
  els.homeScreen.classList.add('hidden');
  els.subviewScreen.classList.add('hidden');
  els.passwordInput.value = '';
  els.loginError.classList.add('hidden');
  setTimeout(() => els.passwordInput.focus(), 100);
}

async function showHome() {
  els.bgLayer.classList.remove('blurred');
  els.gateScreen.classList.add('hidden');
  els.subviewScreen.classList.add('hidden');
  els.homeScreen.classList.remove('hidden');
  state.currentView = null;

  await refreshCounts();
}

async function refreshCounts() {
  try {
    const [lettersRes, reasonsRes, wondersRes] = await Promise.all([
      api('/api/letters'),
      api('/api/reasons'),
      api('/api/wonders')
    ]);
    state.letters = lettersRes.letters || [];
    state.reasons = reasonsRes.reasons || [];
    state.wonders = wondersRes.wonders || [];

    const lCount = state.letters.length;
    els.lettersCountSub.textContent =
      lCount === 1 ? '1 letter waiting for you' : `${lCount} letters waiting for you`;
    els.reasonsCountSub.textContent = `${state.reasons.length} so far`;
  } catch (err) {
    if (err.status === 401) showGate();
  }
}

// Login / Lock
els.togglePw.addEventListener('click', () => {
  els.passwordInput.type = els.passwordInput.type === 'password' ? 'text' : 'password';
});

els.loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  els.loginError.classList.add('hidden');
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ password: els.passwordInput.value })
    });
    state.role = data.role;
    await showHome();
  } catch (err) {
    els.loginError.textContent = err.message;
    els.loginError.classList.remove('hidden');
  }
});

els.lockBtn.addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' }).catch(() => {});
  showGate();
});

document.querySelectorAll('.parchment-card').forEach((btn) => {
  btn.addEventListener('click', () => openView(btn.dataset.view));
});

els.backHomeBtn.addEventListener('click', () => showHome());

async function openView(view) {
  state.currentView = view;
  els.homeScreen.classList.add('hidden');
  els.subviewScreen.classList.remove('hidden');
  els.bgLayer.classList.add('blurred');
  els.subviewHeaderAction.innerHTML = '';

  if (view === 'letters') {
    els.subviewTitle.textContent = 'letters';
    if (state.role === 'writer') {
      const btn = document.createElement('button');
      btn.className = 'write-pill-btn';
      btn.textContent = '+ write';
      btn.addEventListener('click', () => openLetterComposer());
      els.subviewHeaderAction.appendChild(btn);
    }
    await renderLetters();
  } else if (view === 'reasons') {
    els.subviewTitle.textContent = 'favourite things';
    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = 'pin-note-btn';
    pinBtn.setAttribute('aria-label', 'Pinned note');
    pinBtn.setAttribute('title', 'Pinned note');
    pinBtn.textContent = '📌';
    pinBtn.addEventListener('click', () => openReasonsPinNote());
    els.subviewHeaderAction.appendChild(pinBtn);
    await renderReasons();
  } else if (view === 'wonder') {
    els.subviewTitle.textContent = 'if you ever wonder';
    if (state.role === 'writer') {
      const btn = document.createElement('button');
      btn.className = 'write-pill-btn';
      btn.textContent = '+ add';
      btn.addEventListener('click', () => openWonderComposer());
      els.subviewHeaderAction.appendChild(btn);
    }
    await renderWonders();
  }
}

// Letters View (Themed Envelopes: Open & Closed Modes)
async function renderLetters() {
  const data = await api('/api/letters');
  state.letters = data.letters || [];

  const wrapper = document.createElement('div');

  const modeBar = document.createElement('div');
  modeBar.className = 'envelope-mode-bar';
  modeBar.innerHTML = `
    <div class="mode-toggle" role="tablist" aria-label="Envelope display mode">
      <button type="button" class="mode-pill ${state.envelopeMode === 'open' ? 'active' : ''}" data-mode="open">open envelopes</button>
      <button type="button" class="mode-pill ${state.envelopeMode === 'closed' ? 'active' : ''}" data-mode="closed">closed envelopes</button>
    </div>
  `;
  modeBar.querySelectorAll('.mode-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.envelopeMode = pill.dataset.mode;
      renderLettersListOnly();
    });
  });
  wrapper.appendChild(modeBar);

  const listContainer = document.createElement('div');
  listContainer.id = 'letters-list-container';
  wrapper.appendChild(listContainer);

  els.subviewContent.innerHTML = '';
  els.subviewContent.appendChild(wrapper);

  renderLettersListOnly();
}

function renderLettersListOnly() {
  const container = document.getElementById('letters-list-container');
  if (!container) return;

  document.querySelectorAll('.mode-pill').forEach((p) => {
    p.classList.toggle('active', p.dataset.mode === state.envelopeMode);
  });

  if (state.letters.length === 0) {
    container.innerHTML = `<div class="empty-state">No letters yet ♡</div>`;
    return;
  }

  const list = document.createElement('div');
  list.className = state.envelopeMode === 'closed' ? 'closed-letters-grid' : 'letters-list';

  for (const letter of state.letters) {
    const themeKey = THEMES[letter.theme] ? letter.theme : 'couples';
    const t = THEMES[themeKey];

    const writtenStr = formatWrittenDate(letter.createdAt);
    const locked = isLetterLocked(letter);
    const openOnDisplay = formatOpenOnLabel(letter.dateLabel);

    if (state.envelopeMode === 'closed') {
      const item = document.createElement('article');
      item.className = `closed-envelope-item${locked ? ' locked' : ''}`;
      item.innerHTML = `
        <div class="closed-envelope-card${locked ? ' locked' : ''}" data-theme="${themeKey}">
          <div class="closed-env-seams"></div>
          <div class="closed-env-flap"></div>
          <div class="closed-env-seal">${t.seal}</div>
          <span class="env-deco env-deco-tl">${t.envDeco[0]}</span>
          <span class="env-deco env-deco-tr">${t.envDeco[1]}</span>
          <span class="env-deco env-deco-br">${t.envDeco[2]}</span>
          ${
            locked
              ? `<div class="letter-chain-overlay" data-theme="${themeKey}">
                   <div class="letter-chain-band band-a"></div>
                   <div class="letter-chain-band band-b"></div>
                   <div class="letter-chain-badge">
                     <span class="chain-lock-icon">🔒</span>
                     <span class="chain-lock-time">${escapeHtml(openOnDisplay)}</span>
                   </div>
                 </div>`
              : ''
          }
          ${
            locked && state.role === 'writer'
              ? `<button type="button" class="locked-edit-btn" aria-label="Edit locked letter" title="Edit">✎</button>`
              : ''
          }
        </div>
        <h3 class="closed-env-title">${escapeHtml(letter.title)}</h3>
        ${writtenStr ? `<div class="written-date-meta">${escapeHtml(writtenStr)}</div>` : ''}
      `;
      if (locked && state.role === 'writer') {
        item.querySelector('.locked-edit-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          openLetterComposer(letter);
        });
      }
      item.addEventListener('click', () => {
        if (isLetterLocked(letter)) {
          const cardEl = item.querySelector('.closed-envelope-card');
          cardEl.classList.remove('shake-locked');
          void cardEl.offsetWidth;
          cardEl.classList.add('shake-locked');
          return;
        }
        openLetterReader(letter);
      });
      list.appendChild(item);
    } else {
      const card = document.createElement('article');
      card.className = `envelope-card${locked ? ' locked' : ''}`;
      card.dataset.theme = themeKey;
      card.innerHTML = `
        <div class="envelope-flap"></div>
        <div class="envelope-seal">${t.seal}</div>
        <span class="env-deco env-deco-tl">${t.envDeco[0]}</span>
        <span class="env-deco env-deco-tr">${t.envDeco[1]}</span>
        <span class="env-deco env-deco-br">${t.envDeco[2]}</span>
        <div class="envelope-top">
          ${openOnDisplay ? `<span class="envelope-date">${escapeHtml(openOnDisplay)}</span>` : ''}
        </div>
        <h3 class="envelope-title">${escapeHtml(letter.title)}</h3>
        ${
          locked
            ? `<p class="envelope-preview envelope-preview-locked">sealed until ${escapeHtml(openOnDisplay)} ♡</p>
               <div class="letter-chain-overlay" data-theme="${themeKey}">
                 <div class="letter-chain-band band-a"></div>
                 <div class="letter-chain-band band-b"></div>
                 <div class="letter-chain-badge">
                   <span class="chain-lock-icon">🔒</span>
                   <span class="chain-lock-time">opens ${escapeHtml(openOnDisplay)}</span>
                 </div>
               </div>`
            : `<p class="envelope-preview">${escapeHtml(letter.body)}</p>`
        }
        ${
          locked && state.role === 'writer'
            ? `<button type="button" class="locked-edit-btn" aria-label="Edit locked letter" title="Edit">✎</button>`
            : ''
        }
        ${writtenStr ? `<div class="envelope-footer"><span class="envelope-date">${escapeHtml(writtenStr)}</span></div>` : ''}
      `;
      if (locked && state.role === 'writer') {
        card.querySelector('.locked-edit-btn').addEventListener('click', (e) => {
          e.stopPropagation();
          openLetterComposer(letter);
        });
      }
      card.addEventListener('click', () => {
        if (isLetterLocked(letter)) {
          card.classList.remove('shake-locked');
          void card.offsetWidth;
          card.classList.add('shake-locked');
          return;
        }
        openLetterReader(letter);
      });
      list.appendChild(card);
    }
  }

  container.innerHTML = '';
  container.appendChild(list);
}

function openLetterReader(letter) {
  if (isLetterLocked(letter)) return;
  const isWriter = state.role === 'writer';
  const themeKey = THEMES[letter.theme] ? letter.theme : 'couples';
  const t = THEMES[themeKey];
  const writtenStr = formatWrittenDate(letter.createdAt);
  const openOnDisplay = formatOpenOnLabel(letter.dateLabel);
  const metaParts = [openOnDisplay ? `open on ${openOnDisplay}` : '', writtenStr ? `written ${writtenStr}` : ''].filter(Boolean);

  els.modalSheet.dataset.theme = themeKey;
  els.modalBody.innerHTML = `
    <span class="letter-deco letter-deco-tl">${t.letterDeco[0]}</span>
    <span class="letter-deco letter-deco-tr">${t.letterDeco[1]}</span>
    <span class="letter-deco letter-deco-bl">${t.letterDeco[2]}</span>
    <span class="letter-deco letter-deco-br">${t.letterDeco[3]}</span>
    <div class="stationery-inner">
      <div class="stationery-seal">${t.seal}</div>
      <div class="stationery-date">${escapeHtml(metaParts.join(' · '))}</div>
      <h3 class="stationery-title">${escapeHtml(letter.title)}</h3>
      <div class="stationery-body">${escapeHtml(letter.body)}</div>
      ${
        isWriter
          ? `<div class="writer-actions">
               <button id="edit-letter-btn" class="soft-btn">edit</button>
               <button id="delete-letter-btn" class="danger-soft-btn">delete</button>
             </div>`
          : ''
      }
    </div>
  `;

  if (isWriter) {
    document.getElementById('edit-letter-btn').addEventListener('click', () => {
      openLetterComposer(letter);
    });
    document.getElementById('delete-letter-btn').addEventListener('click', async () => {
      await api(`/api/letters/${encodeURIComponent(letter.id)}`, { method: 'DELETE' });
      closeModal();
      await renderLetters();
    });
  }

  openModal();
}

function openLetterComposer(existing = null) {
  if (state.role !== 'writer') return;
  const isEdit = Boolean(existing);
  let selectedTheme = existing?.theme && THEMES[existing.theme] ? existing.theme : 'couples';

  const themeChipsHtml = Object.entries(THEMES)
    .map(
      ([key, t]) => `
      <button type="button" class="compose-theme-chip ${key === selectedTheme ? 'selected' : ''}" data-theme-pick="${key}">
        <span>${t.seal}</span>
        <span>${escapeHtml(t.label)}</span>
      </button>
    `
    )
    .join('');

  const t = THEMES[selectedTheme];
  els.modalSheet.dataset.theme = selectedTheme;
  els.modalBody.innerHTML = `
    <span class="letter-deco letter-deco-tl" id="compose-deco-tl">${t.letterDeco[0]}</span>
    <span class="letter-deco letter-deco-tr" id="compose-deco-tr">${t.letterDeco[1]}</span>
    <span class="letter-deco letter-deco-bl" id="compose-deco-bl">${t.letterDeco[2]}</span>
    <span class="letter-deco letter-deco-br" id="compose-deco-br">${t.letterDeco[3]}</span>
    <div class="stationery-inner">
      <div id="theme-grid" class="compose-theme-strip" aria-label="Choose a theme">${themeChipsHtml}</div>
      <div class="stationery-seal" id="compose-seal">${t.seal}</div>
      <div style="text-align:center;">
        <span class="stationery-theme-pill" id="compose-theme-pill">${escapeHtml(t.label)}</span>
      </div>
      <form id="compose-letter-form">
        <div class="open-on-field">
          <label class="open-on-label" for="letter-date-input">open on (optional)</label>
          <div class="open-on-input-row">
            <input id="letter-date-input" class="stationery-date-input" type="datetime-local" value="${escapeHtml(toDatetimeLocalValue(existing?.dateLabel))}" />
            <button type="button" id="clear-letter-date-btn" class="soft-btn open-on-clear-btn">clear</button>
          </div>
        </div>
        <input id="letter-title-input" class="stationery-title-input" type="text" placeholder="letter title..." value="${escapeHtml(existing?.title || '')}" required />
        <textarea id="letter-body-input" class="stationery-body stationery-body-input" placeholder="write your letter from the heart..." required>${escapeHtml(existing?.body || '')}</textarea>
        <div class="writer-actions" style="justify-content:center; border-top:none; margin-top:14px; padding-top:0;">
          <button type="submit" class="cute-primary-btn">${isEdit ? 'save changes ♡' : 'seal & save ♡'}</button>
        </div>
      </form>
    </div>
  `;

  els.modalBody.querySelectorAll('.compose-theme-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedTheme = btn.dataset.themePick;
      const nextTheme = THEMES[selectedTheme];
      els.modalSheet.dataset.theme = selectedTheme;
      document.getElementById('compose-seal').textContent = nextTheme.seal;
      document.getElementById('compose-theme-pill').textContent = nextTheme.label;
      document.getElementById('compose-deco-tl').textContent = nextTheme.letterDeco[0];
      document.getElementById('compose-deco-tr').textContent = nextTheme.letterDeco[1];
      document.getElementById('compose-deco-bl').textContent = nextTheme.letterDeco[2];
      document.getElementById('compose-deco-br').textContent = nextTheme.letterDeco[3];
      els.modalBody.querySelectorAll('.compose-theme-chip').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });

  document.getElementById('clear-letter-date-btn').addEventListener('click', () => {
    document.getElementById('letter-date-input').value = '';
  });

  document.getElementById('compose-letter-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const rawOpenOn = document.getElementById('letter-date-input').value.trim();
    const dateLabel = rawOpenOn ? new Date(rawOpenOn).toISOString() : '';
    const payload = {
      title: document.getElementById('letter-title-input').value,
      dateLabel,
      theme: selectedTheme,
      body: document.getElementById('letter-body-input').value
    };
    if (isEdit) {
      await api(`/api/letters/${encodeURIComponent(existing.id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    } else {
      await api('/api/letters', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    }
    closeModal();
    await renderLetters();
  });

  openModal();
}

function getReasonHeartInfo(reason) {
  const w = Boolean(reason.liked_by_writer);
  const r = Boolean(reason.liked_by_reader);
  if (w && r) {
    return { color: '#ff6fae', stroke: '#e84d95', state: 'both', label: 'Liked by both' };
  }
  if (w) {
    return { color: '#e03e52', stroke: '#b8283a', state: 'writer', label: 'Liked by him' };
  }
  if (r) {
    return { color: '#f5c22e', stroke: '#cfa014', state: 'reader', label: 'Liked by her' };
  }
  return { color: 'none', stroke: 'rgba(160, 115, 100, 0.7)', state: 'none', label: 'Like reason' };
}

function renderHeartSvg(reason, size = 20) {
  const info = getReasonHeartInfo(reason);
  return `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" data-heart-state="${info.state}">
    <path d="M12 20.5C12 20.5 4 15.2 4 9.3C4 6.5 6.2 4.5 8.8 4.5C10.5 4.5 11.4 5.4 12 6.4C12.6 5.4 13.5 4.5 15.2 4.5C17.8 4.5 20 6.5 20 9.3C20 15.2 12 20.5 12 20.5Z" fill="${info.color}" stroke="${info.stroke}" stroke-width="1.8" stroke-linejoin="round"/>
  </svg>`;
}

async function toggleReasonLike(reason) {
  const res = await api(`/api/reasons/${encodeURIComponent(reason.id)}/like`, { method: 'POST' });
  if (res.reason) {
    const idx = state.reasons.findIndex((r) => r.id === reason.id);
    if (idx !== -1) state.reasons[idx] = res.reason;
  }
  return res.reason;
}

const DEFAULT_REASONS_PIN_NOTE =
  "these are just few favourite things these are not the only reasons i love you . you are more than all these reasons . i love everything about you . there are many more things that i love about you but not realised at this point and many more things i will love about you which will unveil as we spent more time together . nee gurinchi complete ga theliyakunda nenu fake things rayanu baby.  As we experience more of life together, this collection will keep growing. I hope that even when we're old, I'll still be adding reasons to this little corner of our world.";

function openReasonsPinNote() {
  const isWriter = state.role === 'writer';
  const note = state.reasonsNote || DEFAULT_REASONS_PIN_NOTE;

  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = `
    <div class="stationery-inner">
      <div class="stationery-seal">📌</div>
      <h3 class="stationery-title">a little note</h3>
      <div class="stationery-body">${escapeHtml(note)}</div>
      ${
        isWriter
          ? `<div class="writer-actions">
               <button id="edit-pin-note-btn" class="soft-btn">edit</button>
             </div>`
          : ''
      }
    </div>
  `;

  if (isWriter) {
    document.getElementById('edit-pin-note-btn').addEventListener('click', () => {
      openReasonsPinNoteEditor();
    });
  }

  openModal();
}

function openReasonsPinNoteEditor() {
  if (state.role !== 'writer') return;
  const current = state.reasonsNote || DEFAULT_REASONS_PIN_NOTE;

  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = `
    <div class="stationery-inner">
      <div class="stationery-seal">📌</div>
      <h3 class="stationery-title">edit little note</h3>
      <form id="edit-pin-note-form" class="compose-form">
        <label>
          note
          <textarea id="pin-note-input" rows="7" required>${escapeHtml(current)}</textarea>
        </label>
        <div class="reason-compose-actions">
          <button type="button" id="cancel-pin-note-btn" class="soft-btn">cancel</button>
          <button type="submit" class="cute-primary-btn">save changes ♡</button>
        </div>
      </form>
    </div>
  `;

  document.getElementById('cancel-pin-note-btn').addEventListener('click', () => {
    openReasonsPinNote();
  });

  document.getElementById('edit-pin-note-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const content = document.getElementById('pin-note-input').value.trim();
    if (!content) return;
    const res = await api('/api/reasons-note', {
      method: 'PUT',
      body: JSON.stringify({ content })
    });
    state.reasonsNote = res.content || content;
    openReasonsPinNote();
  });

  openModal();
}

function markReasonSeen(index) {
  const reason = state.reasons[index];
  if (reason?.id != null) {
    state.seenRandomReasonIds.add(reason.id);
  }
}

function pickNextRandomReasonIndex() {
  const count = state.reasons.length;
  if (count <= 1) return 0;

  const current = state.reasons[state.oneReasonIndex];
  if (current?.id != null) {
    state.seenRandomReasonIds.add(current.id);
  }

  let candidates = state.reasons
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => !state.seenRandomReasonIds.has(r.id));

  if (candidates.length === 0) {
    state.seenRandomReasonIds.clear();
    if (current?.id != null) {
      state.seenRandomReasonIds.add(current.id);
    }
    candidates = state.reasons
      .map((r, i) => ({ r, i }))
      .filter(({ i }) => i !== state.oneReasonIndex);
  }

  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  if (picked?.r?.id != null) {
    state.seenRandomReasonIds.add(picked.r.id);
  }
  return picked.i;
}

// 1000 Reasons View (All at Once & One at a Time)
async function renderReasons() {
  const [data, noteRes] = await Promise.all([
    api('/api/reasons'),
    api('/api/reasons-note').catch(() => ({ content: '' }))
  ]);
  state.reasons = data.reasons || [];
  if (noteRes?.content) state.reasonsNote = noteRes.content;

  const wrapper = document.createElement('div');

  const modeBar = document.createElement('div');
  modeBar.className = 'envelope-mode-bar';
  modeBar.innerHTML = `
    <div class="mode-toggle" role="tablist" aria-label="Reasons display mode">
      <button type="button" class="mode-pill ${state.reasonsMode === 'all' ? 'active' : ''}" data-rmode="all">all at once</button>
      <button type="button" class="mode-pill ${state.reasonsMode === 'one' ? 'active' : ''}" data-rmode="one">one at a time</button>
    </div>
  `;
  modeBar.querySelectorAll('.mode-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.reasonsMode = pill.dataset.rmode;
      state.isComposingOneReason = false;
      renderReasonsBody();
    });
  });
  wrapper.appendChild(modeBar);

  const bodyContainer = document.createElement('div');
  bodyContainer.id = 'reasons-body-container';
  wrapper.appendChild(bodyContainer);

  els.subviewContent.innerHTML = '';
  els.subviewContent.appendChild(wrapper);

  renderReasonsBody();
}

function renderReasonsBody() {
  const container = document.getElementById('reasons-body-container');
  if (!container) return;

  document.querySelectorAll('[data-rmode]').forEach((p) => {
    p.classList.toggle('active', p.dataset.rmode === state.reasonsMode);
  });

  if (state.reasonsMode === 'one') {
    renderOneReasonAtATime(container);
    return;
  }

  const wrapper = document.createElement('div');
  const count = state.reasons.length;

  const progress = document.createElement('div');
  progress.className = 'reasons-progress';
  progress.innerHTML = `<span class="reasons-badge">${count} favourite things written ♡</span>`;
  wrapper.appendChild(progress);

  if (count > 0) {
    if (state.oneReasonIndex >= count) state.oneReasonIndex = 0;
    markReasonSeen(state.oneReasonIndex);
    const current = state.reasons[state.oneReasonIndex];
    const randomCard = document.createElement('div');
    randomCard.className = 'random-reason-card';
    randomCard.innerHTML = `
      <div class="random-reason-num">#${current.rank ?? state.oneReasonIndex + 1}</div>
      <p class="random-reason-text">${escapeHtml(current.text)}</p>
      <button id="next-random-reason" class="soft-btn">pick another ♡</button>
    `;
    wrapper.appendChild(randomCard);
  }

  if (state.role === 'writer') {
    const form = document.createElement('form');
    form.className = 'inline-add-form';
    form.innerHTML = `
      <input id="new-reason-rank" class="rank-input" type="number" min="1" max="${count + 1}" value="${count + 1}" title="Rank" aria-label="Rank" />
      <input id="new-reason-input" type="text" placeholder="add a favourite thing..." required />
      <button type="submit" class="write-pill-btn">+ add</button>
    `;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('new-reason-input');
      const rankInput = document.getElementById('new-reason-rank');
      const text = input.value.trim();
      const rank = parseInt(rankInput.value, 10);
      if (!text) return;
      await api('/api/reasons', { method: 'POST', body: JSON.stringify({ text, rank }) });
      await renderReasons();
    });
    wrapper.appendChild(form);

    const searchWrap = document.createElement('div');
    searchWrap.className = 'reason-search-wrap';
    searchWrap.innerHTML = `
      <input id="reasons-search-input" class="reason-search-input" type="search" placeholder="🔍 search your favourite things..." />
    `;
    wrapper.appendChild(searchWrap);
  }

  const filterBar = document.createElement('div');
  filterBar.className = 'reason-filter-bar';
  filterBar.setAttribute('role', 'tablist');
  filterBar.setAttribute('aria-label', 'Filter favourite things');
  const otherLabel = state.role === 'writer' ? 'she liked' : 'he liked';
  const filterOptions = [
    { key: 'all', label: 'all' },
    { key: 'mine', label: 'i liked' },
    { key: 'theirs', label: otherLabel },
    { key: 'favourites', label: 'favourites ♡' }
  ];
  filterBar.innerHTML = filterOptions
    .map(
      (opt) =>
        `<button type="button" class="reason-filter-pill ${state.reasonsFilter === opt.key ? 'active' : ''}" data-rfilter="${opt.key}">${opt.label}</button>`
    )
    .join('');
  wrapper.appendChild(filterBar);

  const list = document.createElement('div');
  list.className = 'reasons-list';
  list.id = 'all-reasons-list';
  wrapper.appendChild(list);

  container.innerHTML = '';
  container.appendChild(wrapper);

  let currentQuery = '';

  function matchesReasonFilter(reason) {
    const w = Boolean(reason.liked_by_writer);
    const r = Boolean(reason.liked_by_reader);
    if (state.reasonsFilter === 'mine') {
      return state.role === 'writer' ? w : r;
    }
    if (state.reasonsFilter === 'theirs') {
      return state.role === 'writer' ? r : w;
    }
    if (state.reasonsFilter === 'favourites') {
      return w && r;
    }
    return true;
  }

  function renderAllReasonsList(query = currentQuery) {
    currentQuery = query;
    const q = query.trim().toLowerCase();
    list.innerHTML = '';
    const indexed = state.reasons.map((r, i) => ({ reason: r, idx: i }));
    const filtered = indexed.filter((x) => {
      if (!matchesReasonFilter(x.reason)) return false;
      if (q && !x.reason.text.toLowerCase().includes(q)) return false;
      return true;
    });

    if (filtered.length === 0) {
      list.innerHTML = `<div class="empty-state">${q || state.reasonsFilter !== 'all' ? 'No matching favourite things found ♡' : 'Nothing here yet ♡'}</div>`;
      return;
    }

    filtered.forEach(({ reason, idx }) => {
      const item = document.createElement('div');
      item.className = 'reason-item';
      const writtenStr = formatWrittenDate(reason.created_at);
      const displayRank = reason.rank ?? idx + 1;
      const heartInfo = getReasonHeartInfo(reason);
      item.innerHTML = `
        <span class="reason-num">#${displayRank}</span>
        <div class="reason-content">
          <span class="reason-text">${escapeHtml(reason.text)}</span>
          ${writtenStr ? `<span class="written-date-meta">written ${escapeHtml(writtenStr)}</span>` : ''}
        </div>
        <div class="tiny-actions">
          <button type="button" class="reason-like-btn" aria-label="${heartInfo.label}" title="${heartInfo.label}">${renderHeartSvg(reason, 19)}</button>
          ${
            state.role === 'writer'
              ? `<button class="tiny-edit-btn" aria-label="Edit">✎</button>
                 <button class="tiny-del-btn" aria-label="Delete">×</button>`
              : ''
          }
        </div>
      `;
      const likeBtn = item.querySelector('.reason-like-btn');
      likeBtn.addEventListener('click', async () => {
        const updated = await toggleReasonLike(reason);
        if (updated) {
          const nextInfo = getReasonHeartInfo(updated);
          likeBtn.innerHTML = renderHeartSvg(updated, 19);
          likeBtn.setAttribute('aria-label', nextInfo.label);
          likeBtn.setAttribute('title', nextInfo.label);
          reason.liked_by_writer = updated.liked_by_writer;
          reason.liked_by_reader = updated.liked_by_reader;
          if (state.reasonsFilter !== 'all') {
            renderAllReasonsList();
          }
        }
      });
      if (state.role === 'writer') {
        item.querySelector('.tiny-edit-btn').addEventListener('click', () => {
          openReasonEditor(reason);
        });
        item.querySelector('.tiny-del-btn').addEventListener('click', async () => {
          await api(`/api/reasons/${encodeURIComponent(reason.id)}`, { method: 'DELETE' });
          await renderReasons();
        });
      }
      list.appendChild(item);
    });
  }

  filterBar.querySelectorAll('.reason-filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.reasonsFilter = pill.dataset.rfilter;
      filterBar.querySelectorAll('.reason-filter-pill').forEach((p) => {
        p.classList.toggle('active', p.dataset.rfilter === state.reasonsFilter);
      });
      renderAllReasonsList();
    });
  });

  renderAllReasonsList('');

  const searchInput = document.getElementById('reasons-search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      renderAllReasonsList(e.target.value);
    });
  }

  const nextBtn = document.getElementById('next-random-reason');
  if (nextBtn) {
    nextBtn.addEventListener('click', () => {
      if (state.reasons.length > 1) {
        state.oneReasonIndex = pickNextRandomReasonIndex();
      }
      renderReasonsBody();
    });
  }
}

function renderOneReasonAtATime(container) {
  const count = state.reasons.length;
  if (state.oneReasonIndex >= count) state.oneReasonIndex = 0;

  const wrap = document.createElement('div');
  wrap.className = 'reason-single-wrap';

  const randomBar = document.createElement('div');
  randomBar.className = 'reason-random-bar';
  randomBar.innerHTML = `
    <button type="button" id="one-random-toggle" class="random-toggle-btn ${state.oneReasonRandom ? 'active' : ''}" aria-pressed="${state.oneReasonRandom}">
      <span>🎲</span>
      <span>random: ${state.oneReasonRandom ? 'on' : 'off'}</span>
    </button>
  `;
  wrap.appendChild(randomBar);

  const card = document.createElement('div');
  card.className = 'reason-letter-card';

  if (state.isComposingOneReason && state.role === 'writer') {
    card.innerHTML = `
      <div class="reason-letter-seal">✍️</div>
      <div class="reason-letter-num">
        rank #<input id="one-new-reason-rank" class="rank-input-inline" type="number" min="1" max="${count + 1}" value="${count + 1}" aria-label="Rank" />
      </div>
      <form id="one-reason-compose-form" class="reason-compose-card">
        <input id="one-compose-search" class="reason-search-input" type="search" placeholder="🔍 search existing favourite things..." />
        <div id="one-compose-matches" class="reason-search-matches hidden"></div>
        <textarea id="one-reason-textarea" placeholder="write a favourite thing about her..." required></textarea>
        <div class="reason-compose-actions">
          <button type="button" id="cancel-one-reason" class="soft-btn">cancel</button>
          <button type="submit" class="write-pill-btn">save ♡</button>
        </div>
      </form>
    `;
  } else if (count === 0) {
    card.innerHTML = `<div class="empty-state">Nothing here yet ♡</div>`;
  } else {
    markReasonSeen(state.oneReasonIndex);
    const current = state.reasons[state.oneReasonIndex];
    const writtenStr = formatWrittenDate(current.created_at);
    const displayRank = current.rank ?? state.oneReasonIndex + 1;
    const heartInfo = getReasonHeartInfo(current);
    card.innerHTML = `
      <button type="button" id="one-like-btn" class="one-reason-like-btn" aria-label="${heartInfo.label}" title="${heartInfo.label}">${renderHeartSvg(current, 20)}</button>
      ${
        state.role === 'writer'
          ? `<button type="button" id="one-edit-btn" class="one-reason-edit-btn">✎ edit</button>`
          : ''
      }
      <div class="reason-letter-seal">🌸</div>
      <div class="reason-letter-num">#${displayRank}</div>
      <div class="reason-letter-body">${escapeHtml(current.text)}</div>
      ${writtenStr ? `<div class="written-date-meta" style="margin-top:12px;">written ${escapeHtml(writtenStr)}</div>` : ''}
    `;
  }
  wrap.appendChild(card);

  const nav = document.createElement('div');
  nav.className = 'reason-nav-arrows';
  nav.innerHTML = `
    <button type="button" id="one-prev-btn" class="reason-arrow-btn" aria-label="Previous reason">←</button>
    <button type="button" id="one-next-btn" class="reason-arrow-btn" aria-label="Next reason">→</button>
    ${
      state.role === 'writer'
        ? `<button type="button" id="one-create-btn" class="reason-arrow-btn reason-arrow-create" aria-label="Create new reason" title="New reason">»</button>`
        : ''
    }
  `;
  wrap.appendChild(nav);

  container.innerHTML = '';
  container.appendChild(wrap);

  document.getElementById('one-random-toggle').addEventListener('click', () => {
    state.oneReasonRandom = !state.oneReasonRandom;
    renderReasonsBody();
  });

  if (state.isComposingOneReason && state.role === 'writer') {
    const textarea = document.getElementById('one-reason-textarea');
    const searchEl = document.getElementById('one-compose-search');
    const matchesEl = document.getElementById('one-compose-matches');

    searchEl.addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      if (!q) {
        matchesEl.classList.add('hidden');
        matchesEl.innerHTML = '';
        return;
      }
      const matches = state.reasons
        .map((r, i) => ({ reason: r, idx: i }))
        .filter((x) => x.reason.text.toLowerCase().includes(q));
      matchesEl.classList.remove('hidden');
      if (matches.length === 0) {
        matchesEl.innerHTML = `<div class="reason-match-empty">no duplicate found — safe to write ♡</div>`;
      } else {
        matchesEl.innerHTML = matches
          .map(
            (m) =>
              `<div class="reason-match-row"><span class="reason-match-num">#${m.idx + 1}</span>${escapeHtml(m.reason.text)}</div>`
          )
          .join('');
      }
    });

    setTimeout(() => textarea?.focus(), 50);
    document.getElementById('cancel-one-reason').addEventListener('click', () => {
      state.isComposingOneReason = false;
      renderReasonsBody();
    });
    document.getElementById('one-reason-compose-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const text = textarea.value.trim();
      const rank = parseInt(document.getElementById('one-new-reason-rank').value, 10);
      if (!text) return;
      const created = await api('/api/reasons', { method: 'POST', body: JSON.stringify({ text, rank }) });
      const refreshed = await api('/api/reasons');
      state.reasons = refreshed.reasons || [];
      state.isComposingOneReason = false;
      const newRank = created.reason?.rank ?? state.reasons.length;
      state.oneReasonIndex = Math.max(0, Math.min(state.reasons.length - 1, newRank - 1));
      renderReasonsBody();
    });
  }

  document.getElementById('one-prev-btn').addEventListener('click', () => {
    if (count === 0) return;
    state.isComposingOneReason = false;
    if (state.oneReasonRandom && state.oneReasonHistory.length > 0) {
      state.oneReasonIndex = state.oneReasonHistory.pop();
    } else {
      state.oneReasonIndex = (state.oneReasonIndex - 1 + count) % count;
    }
    renderReasonsBody();
  });

  document.getElementById('one-next-btn').addEventListener('click', () => {
    if (count === 0) return;
    state.isComposingOneReason = false;
    if (state.oneReasonRandom && count > 1) {
      state.oneReasonHistory.push(state.oneReasonIndex);
      state.oneReasonIndex = pickNextRandomReasonIndex();
    } else {
      state.oneReasonIndex = (state.oneReasonIndex + 1) % count;
    }
    renderReasonsBody();
  });

  const createBtn = document.getElementById('one-create-btn');
  if (createBtn) {
    createBtn.addEventListener('click', () => {
      state.isComposingOneReason = true;
      renderReasonsBody();
    });
  }

  const oneLikeBtn = document.getElementById('one-like-btn');
  if (oneLikeBtn && count > 0) {
    oneLikeBtn.addEventListener('click', async () => {
      await toggleReasonLike(state.reasons[state.oneReasonIndex]);
      renderReasonsBody();
    });
  }

  const oneEditBtn = document.getElementById('one-edit-btn');
  if (oneEditBtn && count > 0) {
    oneEditBtn.addEventListener('click', () => {
      openReasonEditor(state.reasons[state.oneReasonIndex]);
    });
  }
}

function openReasonEditor(reason) {
  if (state.role !== 'writer') return;
  const maxRank = Math.max(1, state.reasons.length);
  const currentRank = reason.rank ?? 1;
  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = `
    <div class="stationery-seal">🌸</div>
    <h3 class="stationery-title">edit favourite thing</h3>
    <form id="edit-reason-form" class="compose-form">
      <label>
        rank (1 – ${maxRank})
        <input id="edit-reason-rank" type="number" min="1" max="${maxRank}" value="${currentRank}" required />
      </label>
      <label>
        favourite thing
        <textarea id="edit-reason-input" required>${escapeHtml(reason.text)}</textarea>
      </label>
      <button type="submit" class="cute-primary-btn">save changes ♡</button>
    </form>
  `;

  document.getElementById('edit-reason-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = document.getElementById('edit-reason-input').value.trim();
    const rank = parseInt(document.getElementById('edit-reason-rank').value, 10);
    if (!text) return;
    const updated = await api(`/api/reasons/${encodeURIComponent(reason.id)}`, {
      method: 'PUT',
      body: JSON.stringify({ text, rank })
    });
    if (state.reasonsMode === 'one' && updated.reason?.rank) {
      state.oneReasonIndex = Math.max(0, updated.reason.rank - 1);
    }
    closeModal();
    await renderReasons();
  });

  openModal();
}

// If You Ever Wonder View
async function renderWonders() {
  const data = await api('/api/wonders');
  state.wonders = data.wonders || [];

  if (state.wonders.length === 0) {
    els.subviewContent.innerHTML = `<div class="empty-state">Nothing here yet ♡</div>`;
    return;
  }

  const list = document.createElement('div');
  list.className = 'wonders-list';

  for (const w of state.wonders) {
    const card = document.createElement('div');
    card.className = 'wonder-card';
    const writtenStr = formatWrittenDate(w.created_at);
    card.innerHTML = `
      <div class="wonder-q-row">
        <div class="wonder-q">${escapeHtml(w.question)}</div>
        ${
          state.role === 'writer'
            ? `<div class="tiny-actions">
                 <button class="tiny-edit-btn" aria-label="Edit">✎</button>
                 <button class="tiny-del-btn" aria-label="Delete">×</button>
               </div>`
            : ''
        }
      </div>
      ${writtenStr ? `<div class="written-date-meta" style="margin-top:4px;">written ${escapeHtml(writtenStr)}</div>` : ''}
      <div class="wonder-hint">tap to open ♡</div>
    `;

    card.addEventListener('click', (e) => {
      if (e.target.closest('.tiny-actions')) return;
      openWonderReader(w);
    });

    if (state.role === 'writer') {
      card.querySelector('.tiny-edit-btn').addEventListener('click', () => {
        openWonderComposer(w);
      });
      card.querySelector('.tiny-del-btn').addEventListener('click', async () => {
        await api(`/api/wonders/${encodeURIComponent(w.id)}`, { method: 'DELETE' });
        await renderWonders();
      });
    }

    list.appendChild(card);
  }

  els.subviewContent.innerHTML = '';
  els.subviewContent.appendChild(list);
}

function openWonderReader(w) {
  const isWriter = state.role === 'writer';
  const writtenStr = formatWrittenDate(w.created_at);

  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = `
    <div class="stationery-inner">
      <div class="stationery-seal">✨</div>
      ${writtenStr ? `<div class="stationery-date">${escapeHtml(`written ${writtenStr}`)}</div>` : ''}
      <h3 class="stationery-title">${escapeHtml(w.question)}</h3>
      <div class="stationery-body">${escapeHtml(w.answer)}</div>
      ${
        isWriter
          ? `<div class="writer-actions">
               <button id="edit-wonder-btn" class="soft-btn">edit</button>
               <button id="delete-wonder-btn" class="danger-soft-btn">delete</button>
             </div>`
          : ''
      }
    </div>
  `;

  if (isWriter) {
    document.getElementById('edit-wonder-btn').addEventListener('click', () => {
      openWonderComposer(w);
    });
    document.getElementById('delete-wonder-btn').addEventListener('click', async () => {
      await api(`/api/wonders/${encodeURIComponent(w.id)}`, { method: 'DELETE' });
      closeModal();
      await renderWonders();
    });
  }

  openModal();
}

function openWonderComposer(existing = null) {
  if (state.role !== 'writer') return;
  const isEdit = Boolean(existing);
  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = `
    <div class="stationery-seal">✨</div>
    <h3 class="stationery-title">${isEdit ? 'edit note' : 'if you ever wonder...'}</h3>
    <form id="compose-wonder-form" class="compose-form">
      <label>
        if you ever wonder...
        <input id="wonder-q-input" type="text" placeholder="e.g. if you ever wonder how much I miss you..." value="${escapeHtml(existing?.question || '')}" required />
      </label>
      <label>
        your answer
        <textarea id="wonder-a-input" placeholder="write your sweet answer..." required>${escapeHtml(existing?.answer || '')}</textarea>
      </label>
      <button type="submit" class="cute-primary-btn">${isEdit ? 'save changes ♡' : 'save note ♡'}</button>
    </form>
  `;

  document.getElementById('compose-wonder-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const question = document.getElementById('wonder-q-input').value;
    const answer = document.getElementById('wonder-a-input').value;
    if (isEdit) {
      await api(`/api/wonders/${encodeURIComponent(existing.id)}`, {
        method: 'PUT',
        body: JSON.stringify({ question, answer })
      });
    } else {
      await api('/api/wonders', {
        method: 'POST',
        body: JSON.stringify({ question, answer })
      });
    }
    closeModal();
    await renderWonders();
  });

  openModal();
}

function openModal() {
  els.modalBackdrop.classList.remove('hidden');
}

function closeModal() {
  els.modalBackdrop.classList.add('hidden');
  els.modalSheet.removeAttribute('data-theme');
  els.modalBody.innerHTML = '';
}

els.modalClose.addEventListener('click', closeModal);
els.modalBackdrop.addEventListener('click', (e) => {
  if (e.target === els.modalBackdrop) closeModal();
});

// Boot
(async function init() {
  try {
    const me = await api('/api/me');
    state.role = me.role;
    await showHome();
  } catch {
    showGate();
  }
})();
