// Fearless Draft Organizer — vanilla JS, no build step, no backend.
// State lives in localStorage; series can be exported/imported as JSON.

// Standard LoL draft order (10 bans + 10 picks).
const DRAFT_ORDER = [
  { side: 'blue', kind: 'ban',  label: 'B1' }, { side: 'red',  kind: 'ban',  label: 'B1' },
  { side: 'blue', kind: 'ban',  label: 'B2' }, { side: 'red',  kind: 'ban',  label: 'B2' },
  { side: 'blue', kind: 'ban',  label: 'B3' }, { side: 'red',  kind: 'ban',  label: 'B3' },
  { side: 'blue', kind: 'pick', label: 'P1' }, { side: 'red',  kind: 'pick', label: 'P1' },
  { side: 'red',  kind: 'pick', label: 'P2' }, { side: 'blue', kind: 'pick', label: 'P2' },
  { side: 'blue', kind: 'pick', label: 'P3' }, { side: 'red',  kind: 'pick', label: 'P3' },
  { side: 'red',  kind: 'ban',  label: 'B4' }, { side: 'blue', kind: 'ban',  label: 'B4' },
  { side: 'red',  kind: 'ban',  label: 'B5' }, { side: 'blue', kind: 'ban',  label: 'B5' },
  { side: 'red',  kind: 'pick', label: 'P4' }, { side: 'blue', kind: 'pick', label: 'P4' },
  { side: 'blue', kind: 'pick', label: 'P5' }, { side: 'red',  kind: 'pick', label: 'P5' },
];
const ROLES = ['Top', 'Jungle', 'Mid', 'ADC', 'Support'];
const LS_KEY = 'fdo-state-v1';

let AGG = null; // {meta, champions:{name:{games,picks,bans,wins,winRate,pickRate,banRate,presence}}}
let state = loadState();
let selectedSlot = null;   // index into DRAFT_ORDER
let roleFilter = 'All';
let sortBy = 'score';
let searchQ = '';

function defaultState() {
  return { format: 5, blue: 'Cloud9 Kia', red: 'T1', currentGame: 1, games: {} };
}
function loadState() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && s.games) return s; }
  } catch (e) { /* fresh state */ }
  return defaultState();
}
function saveState() { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
function gameState(n) {
  if (!state.games[n]) state.games[n] = { slots: {}, winner: '' };
  return state.games[n];
}
function cur() { return gameState(state.currentGame); }

// ---- Fearless rules: only PICKS from earlier games lock a champion. ----
function lockedChampions() {
  const locked = new Map(); // name -> game number
  for (let g = 1; g < state.currentGame; g++) {
    const gs = state.games[g];
    if (!gs) continue;
    DRAFT_ORDER.forEach((s, i) => {
      if (s.kind === 'pick' && gs.slots[i]) locked.set(gs.slots[i], g);
    });
  }
  return locked;
}
function usedThisGame() {
  const used = new Set(Object.values(cur().slots));
  return used;
}

function champStats(name) {
  if (!AGG || !AGG.champions) return null;
  return AGG.champions[name] || null;
}
function draftScore(name) {
  const st = champStats(name);
  if (!st || !st.games) return -1;
  return (st.winRate || 0) * 0.7 + (st.presence || 0) * 0.3;
}

// ---- Rendering ----
const $ = id => document.getElementById(id);

function renderAll() {
  renderSetup(); renderDraft(); renderFearless(); renderRecs(); renderPool();
}

function renderSetup() {
  $('teamBlue').value = state.blue;
  $('teamRed').value = state.red;
  $('seriesFormat').value = String(state.format);
  $('blueName').textContent = state.blue + ' (Blue)';
  $('redName').textContent = state.red + ' (Red)';
  const tabs = $('gameTabs');
  tabs.innerHTML = '';
  for (let g = 1; g <= state.format; g++) {
    const b = document.createElement('button');
    b.textContent = 'Game ' + g + (state.games[g] && state.games[g].winner ? ' ✓' : '');
    if (g === state.currentGame) b.classList.add('active');
    if (state.games[g] && state.games[g].winner) b.classList.add('done');
    b.onclick = () => { state.currentGame = g; selectedSlot = null; saveState(); renderAll(); };
    tabs.appendChild(b);
  }
  let bw = 0, rw = 0;
  for (let g = 1; g <= state.format; g++) {
    const w = state.games[g] && state.games[g].winner;
    if (w === 'blue') bw++;
    if (w === 'red') rw++;
  }
  $('scoreboard').textContent = `${state.blue} ${bw} — ${rw} ${state.red}` +
    (bw > state.format / 2 || rw > state.format / 2 ? '  ·  Series decided' : '');
  $('gameLabel').textContent = 'Game ' + state.currentGame;
  $('winnerLabel').textContent = cur().winner
    ? 'Winner: ' + (cur().winner === 'blue' ? state.blue : state.red) : '';
  if (AGG && AGG.meta) {
    $('dataNote').textContent = `Stats: ${AGG.meta.series_count} pro series (${AGG.meta.leagues.join(', ')}) · ` +
      `${AGG.meta.champions_with_data} champions with pro data · ${AGG.meta.generated} · ` +
      'Derived aggregates only — no raw match data is shipped.';
  }
}

function renderDraft() {
  ['blue', 'red'].forEach(side => {
    const box = $(side + 'Slots');
    box.innerHTML = '';
    DRAFT_ORDER.forEach((s, i) => {
      if (s.side !== side) return;
      const div = document.createElement('div');
      div.className = 'slot' + (cur().slots[i] ? ' filled' : '') + (selectedSlot === i ? ' selected' : '');
      const tag = document.createElement('span');
      tag.className = 'tag';
      tag.textContent = (s.kind === 'ban' ? 'Ban ' : 'Pick ') + s.label;
      const who = document.createElement('span');
      who.className = 'who';
      who.textContent = cur().slots[i] || '— empty —';
      const clr = document.createElement('span');
      clr.className = 'clear';
      clr.textContent = cur().slots[i] ? '✕' : '';
      div.append(tag, who, clr);
      div.onclick = () => {
        if (cur().slots[i]) { delete cur().slots[i]; selectedSlot = null; }
        else { selectedSlot = (selectedSlot === i ? null : i); }
        saveState(); renderAll();
      };
      box.appendChild(div);
    });
  });
}

function renderFearless() {
  const locked = lockedChampions();
  $('lockCount').textContent = locked.size + ' locked';
  const list = $('lockedList');
  list.innerHTML = '';
  if (!locked.size) {
    list.innerHTML = '<p class="muted">No champions locked yet &mdash; finish a game&rsquo;s picks and move on.</p>';
  } else {
    [...locked.entries()].sort((a, b) => a[1] - b[1]).forEach(([name, g]) => {
      const chip = document.createElement('span');
      chip.className = 'lock-chip';
      chip.textContent = `${name} · G${g}`;
      list.appendChild(chip);
    });
  }
  const roles = $('poolByRole');
  roles.innerHTML = '';
  ROLES.forEach(r => {
    const avail = window.CHAMPIONS.filter(c => c.roles.includes(r) && !locked.has(c.name)).length;
    const total = window.CHAMPIONS.filter(c => c.roles.includes(r)).length;
    const d = document.createElement('div');
    d.className = 'pool-role';
    d.innerHTML = `<b>${avail}/${total}</b><span>${r} left</span>`;
    roles.appendChild(d);
  });
}

function statusOf(name) {
  const locked = lockedChampions();
  if (locked.has(name)) return 'locked';
  const gs = cur();
  for (let i = 0; i < DRAFT_ORDER.length; i++) {
    if (gs.slots[i] === name) return DRAFT_ORDER[i].kind === 'pick' ? 'picked' : 'banned';
  }
  return champStats(name) ? 'available' : 'nodata';
}

function renderRecs() {
  const grid = $('recGrid');
  grid.innerHTML = '';
  const locked = lockedChampions();
  const used = usedThisGame();
  ROLES.forEach(role => {
    const box = document.createElement('div');
    box.className = 'rec-role';
    const h = document.createElement('h4');
    h.textContent = role;
    box.appendChild(h);
    const cands = window.CHAMPIONS
      .filter(c => c.roles.includes(role) && !locked.has(c.name) && !used.has(c.name))
      .map(c => ({ name: c.name, score: draftScore(c.name), st: champStats(c.name) }))
      .filter(c => c.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    if (!cands.length) {
      const p = document.createElement('p');
      p.className = 'muted small';
      p.textContent = 'No pro-data pick left for this role — check the pool for unplayed champions.';
      box.appendChild(p);
    } else {
      cands.forEach(c => {
        const row = document.createElement('div');
        row.className = 'rec-item';
        row.innerHTML = `<span>${c.name}</span><span><span class="wr">${(c.st.winRate * 100).toFixed(0)}% WR</span> · ${(c.st.presence * 100).toFixed(0)}% pres. · ${c.st.games}g</span>`;
        box.appendChild(row);
      });
    }
    grid.appendChild(box);
  });
}

function renderPool() {
  const locked = lockedChampions();
  const grid = $('champGrid');
  grid.innerHTML = '';
  let list = window.CHAMPIONS.filter(c =>
    (roleFilter === 'All' || c.roles.includes(roleFilter)) &&
    (!searchQ || c.name.toLowerCase().includes(searchQ)));
  const key = {
    score: c => -draftScore(c.name),
    winRate: c => -((champStats(c.name) || {}).winRate || 0),
    presence: c => -((champStats(c.name) || {}).presence || 0),
    name: c => c.name,
  }[sortBy];
  list.sort((a, b) => {
    const ka = key(a), kb = key(b);
    if (typeof ka === 'string') return ka.localeCompare(kb);
    if (ka !== kb) return ka - kb;
    return a.name.localeCompare(b.name);
  });
  $('poolCount').textContent = `· ${list.length} champions shown · ${locked.size} Fearless-locked this series`;
  list.forEach(c => {
    const st = champStats(c.name);
    const status = statusOf(c.name);
    const btn = document.createElement('button');
    btn.className = 'champ st-' + status;
    const statusLabel = { available: 'Available', picked: 'Picked · this game', banned: 'Banned · this game', locked: 'Fearless-locked', nodata: 'No pro data yet' }[status];
    btn.innerHTML = `<div class="name">${c.name}</div><div class="roles">${c.roles.join(' · ')}</div>` +
      (st ? `<div class="stats"><b>${(st.winRate * 100).toFixed(0)}% WR</b> · ${(st.pickRate * 100).toFixed(0)}% pick · ${(st.banRate * 100).toFixed(0)}% ban<br>${st.games} series games · ${st.wins}W–${st.games - st.wins}L</div>`
           : `<div class="stats muted">Not picked/banned in the 2025 pro sample.</div>`) +
      `<div class="status">${statusLabel}</div>`;
    btn.onclick = () => assignChampion(c.name, status);
    grid.appendChild(btn);
  });
}

function assignChampion(name, status) {
  if (selectedSlot === null) {
    // No slot selected: pick the next empty slot, preferring a pick slot.
    const gs = cur();
    let idx = DRAFT_ORDER.findIndex((s, i) => !gs.slots[i] && s.kind === 'pick');
    if (idx === -1) idx = DRAFT_ORDER.findIndex((s, i) => !gs.slots[i]);
    if (idx === -1) { alert('Draft board is full for this game.'); return; }
    selectedSlot = idx;
  }
  const slot = DRAFT_ORDER[selectedSlot];
  if (status === 'locked' && slot.kind === 'pick') {
    alert(`${name} is Fearless-locked — it was picked in an earlier game of this series and cannot be picked again.`);
    return;
  }
  if (status === 'picked' || status === 'banned') {
    alert(`${name} is already ${status} in this game.`);
    return;
  }
  cur().slots[selectedSlot] = name;
  selectedSlot = null;
  saveState(); renderAll();
}

// ---- Events ----
$('teamBlue').addEventListener('change', e => { state.blue = e.target.value.trim() || 'Blue'; saveState(); renderAll(); });
$('teamRed').addEventListener('change', e => { state.red = e.target.value.trim() || 'Red'; saveState(); renderAll(); });
$('seriesFormat').addEventListener('change', e => {
  state.format = parseInt(e.target.value, 10);
  if (state.currentGame > state.format) state.currentGame = state.format;
  saveState(); renderAll();
});
$('search').addEventListener('input', e => { searchQ = e.target.value.trim().toLowerCase(); renderPool(); });
$('sortBy').addEventListener('change', e => { sortBy = e.target.value; renderPool(); });
$('roleFilters').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  roleFilter = b.dataset.role;
  document.querySelectorAll('#roleFilters button').forEach(x => x.classList.toggle('active', x === b));
  renderPool();
});
document.querySelectorAll('[data-winner]').forEach(b => b.addEventListener('click', () => {
  cur().winner = b.dataset.winner;
  saveState(); renderAll();
}));
$('btnReset').addEventListener('click', () => {
  if (!confirm('Reset the whole series? All games, picks and bans will be cleared.')) return;
  state = defaultState(); saveState(); renderAll();
});
$('btnExport').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'fearless-draft-organizer', exported: new Date().toISOString(), state, aggregatesMeta: AGG ? AGG.meta : null }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'fearless-draft-series.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
$('btnImport').addEventListener('click', () => $('fileImport').click());
$('fileImport').addEventListener('change', e => {
  const f = e.target.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      if (data.state && data.state.games) { state = data.state; saveState(); renderAll(); }
      else alert('That file is not a Fearless Draft Organizer export.');
    } catch (err) { alert('Could not read that file: ' + err.message); }
  };
  r.readAsText(f);
});

// ---- Load aggregates (derived only) ----
fetch('data/aggregates.json')
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then(j => { AGG = j; renderAll(); })
  .catch(err => {
    $('dataNote').textContent = 'Pro aggregates not loaded (' + err.message + '). The draft tracker still works fully; champion stats will show "no pro data yet".';
    renderAll();
  });

renderAll();
