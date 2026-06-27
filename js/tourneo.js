// ======================= STATE =======================
const STATE = {
  tournaments: [],
  drawHistory: [],
  currentTournament: null,
  currentMatch: null,
  currentStep: 1,
  selectedSport: 'football',
  selectedLogo: '🏆',
  selectedFormat: 'single_elimination',
  participants: [],
  isDark: true,
  charts: {},
};

// ======================= STORAGE =======================
function save() {
  localStorage.setItem('tourneo_tournaments', JSON.stringify(STATE.tournaments));
  localStorage.setItem('tourneo_drawHistory', JSON.stringify(STATE.drawHistory));
}
function load() {
  try {
    STATE.tournaments = JSON.parse(localStorage.getItem('tourneo_tournaments') || '[]');
    STATE.drawHistory = JSON.parse(localStorage.getItem('tourneo_drawHistory') || '[]');
    STATE.isDark = localStorage.getItem('tourneo_theme') !== 'light';
  } catch(e) { STATE.tournaments = []; STATE.drawHistory = []; }
  applyTheme();
  if (typeof repairAllTournamentBrackets === 'function') {
    const fixed = repairAllTournamentBrackets();
    if (fixed > 0) {
      setTimeout(() => toast(`Fixed ${fixed} bracket(s) for ${fixed === 1 ? 'your tournament' : 'your tournaments'}`, 'success'), 500);
    }
  }
}

// ======================= THEME =======================
function toggleTheme() {
  STATE.isDark = !STATE.isDark;
  applyTheme();
  localStorage.setItem('tourneo_theme', STATE.isDark ? 'dark' : 'light');
}
function applyTheme() {
  document.documentElement.setAttribute('data-theme', STATE.isDark ? 'dark' : 'light');
  document.getElementById('theme-btn').textContent = STATE.isDark ? '☀️' : '🌙';
}

// ======================= NAVIGATION =======================
function showPage(name) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));
  
  const page = document.getElementById('page-' + name);
  if (page) page.classList.add('active');
  
  const navEl = document.getElementById('nav-' + name);
  if (navEl) navEl.classList.add('active');
  
  window.scrollTo(0, 0);
  
  if (name === 'tournaments') renderTournaments();
  if (name === 'dashboard') renderDashboard();
  if (name === 'draw') renderDrawNames();
  if (name === 'home') updateHeroStats();
  if (name === 'tournament-view' && STATE.currentTournament) renderTournamentView();
  if (name === 'create-tournament') initCreateForm();
}

function scrollTo(id) {
  setTimeout(() => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }, 100);
}

// ======================= HERO STATS =======================
function updateHeroStats() {
  const totalTeams = STATE.tournaments.reduce((s, t) => s + (t.participants || []).length, 0);
  const totalMatches = STATE.tournaments.reduce((s, t) => s + (t.matches || []).filter(m => m.played).length, 0);
  document.getElementById('stat-tournaments').textContent = STATE.tournaments.length;
  document.getElementById('stat-teams').textContent = totalTeams;
  document.getElementById('stat-matches').textContent = totalMatches;
}

// ======================= DRAW =======================
let drawNames = [];
let drawIsRunning = false;

function addDrawName() {
  const inp = document.getElementById('draw-name-input');
  const val = inp.value.trim();
  if (!val) return;
  if (drawNames.includes(val)) { toast('Name already added', 'error'); return; }
  drawNames.push(val);
  inp.value = '';
  renderDrawNames();
}

function addDrawSample() {
  const samples = ['Ahmed', 'Ali', 'Mohamed', 'Youssef', 'Khalid', 'Omar', 'Hassan', 'Ibrahim', 'Karim', 'Nour'];
  drawNames = [...samples];
  renderDrawNames();
}

function removeDrawName(name) {
  drawNames = drawNames.filter(n => n !== name);
  renderDrawNames();
}

function clearDraw() {
  drawNames = [];
  document.getElementById('draw-result').textContent = 'Ready to draw';
  document.getElementById('draw-subtitle').textContent = 'Add participants and click Draw!';
  document.getElementById('draw-wheel').textContent = '🎯';
  document.getElementById('draw-wheel').className = 'draw-wheel';
  document.getElementById('draw-multi-results').style.display = 'none';
  renderDrawNames();
}

function renderDrawNames() {
  const c = document.getElementById('draw-names');
  if (!c) return;
  c.innerHTML = drawNames.map(n => `
    <div class="name-chip" onclick="removeDrawName('${n.replace(/'/g, "\\'")}')">
      ${n} <span class="del"><i class="fas fa-times" style="font-size:10px"></i></span>
    </div>
  `).join('');
}

function startDraw() {
  if (drawNames.length === 0) { toast('Add at least one name!', 'error'); return; }
  if (drawIsRunning) return;
  
  const count = parseInt(document.getElementById('draw-winners-count').value) || 1;
  const clampedCount = Math.min(count, drawNames.length);
  
  drawIsRunning = true;
  const wheel = document.getElementById('draw-wheel');
  const result = document.getElementById('draw-result');
  const subtitle = document.getElementById('draw-subtitle');
  
  wheel.className = 'draw-wheel spinning';
  result.style['-webkit-text-fill-color'] = 'var(--text-muted)';
  result.textContent = '...';
  
  let iterations = 0;
  const total = 20 + Math.floor(Math.random() * 15);
  let interval = 80;
  
  const roll = () => {
    result.textContent = drawNames[Math.floor(Math.random() * drawNames.length)];
    iterations++;
    if (iterations < total) {
      interval = 80 + (iterations / total) * 200;
      setTimeout(roll, interval);
    } else {
      finishDraw(clampedCount);
    }
  };
  setTimeout(roll, 100);
}

function finishDraw(count) {
  const shuffled = [...drawNames].sort(() => Math.random() - 0.5);
  const winners = shuffled.slice(0, count);
  
  const wheel = document.getElementById('draw-wheel');
  const result = document.getElementById('draw-result');
  const subtitle = document.getElementById('draw-subtitle');
  
  wheel.className = 'draw-wheel done';
  wheel.textContent = '🏆';
  
  result.style['-webkit-text-fill-color'] = '';
  
  if (count === 1) {
    result.textContent = winners[0];
    subtitle.textContent = '🎉 Winner!';
    document.getElementById('draw-multi-results').style.display = 'none';
  } else {
    result.textContent = winners[0];
    subtitle.textContent = `🎉 ${count} winners drawn!`;
    const list = document.getElementById('draw-winners-list');
    list.innerHTML = winners.map((w, i) => `
      <div class="history-item">
        <span style="font-size:20px">${['🥇','🥈','🥉'][i] || '🏅'}</span>
        <span style="font-weight:600">${w}</span>
        <span class="tag tag-amber" style="margin-left:auto">Place ${i+1}</span>
      </div>
    `).join('');
    document.getElementById('draw-multi-results').style.display = 'block';
  }
  
  launchConfetti();
  
  // Save to history
  const histEntry = {
    id: Date.now(),
    winners,
    pool: [...drawNames],
    date: new Date().toISOString(),
  };
  STATE.drawHistory.unshift(histEntry);
  if (STATE.drawHistory.length > 50) STATE.drawHistory.pop();
  save();
  
  drawIsRunning = false;
  toast('Draw complete! 🎉', 'success');
}

function showDrawHistory() {
  const panel = document.getElementById('draw-history-panel');
  const list = document.getElementById('draw-history-list');
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  
  if (STATE.drawHistory.length === 0) {
    list.innerHTML = '<div class="empty-state"><i class="fas fa-history"></i><h3>No draws yet</h3><p>Run a draw to see history here</p></div>';
    return;
  }
  
  list.innerHTML = STATE.drawHistory.map(h => `
    <div class="history-item">
      <span>🎲</span>
      <div>
        <div style="font-size:14px;font-weight:600">Winner${h.winners.length > 1 ? 's' : ''}: ${h.winners.join(', ')}</div>
        <div style="font-size:12px;color:var(--text-muted)">${h.pool.length} participants · ${new Date(h.date).toLocaleDateString()}</div>
      </div>
      <span class="tag tag-green" style="margin-left:auto">${h.winners.length} won</span>
    </div>
  `).join('');
}

// ======================= TOURNAMENTS =======================
function renderTournaments() {
  const grid = document.getElementById('tournaments-grid');
  const search = (document.getElementById('tournament-search')?.value || '').toLowerCase();
  const statusF = document.getElementById('tournament-filter-status')?.value || '';
  const sportF = document.getElementById('tournament-filter-sport')?.value || '';
  
  let ts = STATE.tournaments.filter(t => {
    if (search && !t.name.toLowerCase().includes(search)) return false;
    if (statusF && t.status !== statusF) return false;
    if (sportF && t.sport !== sportF) return false;
    return true;
  });
  
  if (ts.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <i class="fas fa-trophy"></i>
        <h3>No tournaments yet</h3>
        <p>Create your first tournament to get started</p>
        <button class="btn btn-primary" style="margin-top:16px" onclick="showPage('create-tournament')">
          <i class="fas fa-plus"></i> Create Tournament
        </button>
      </div>
    `;
    return;
  }
  
  grid.innerHTML = ts.map(t => {
    const played = (t.matches||[]).filter(m=>m.played).length;
    const total = (t.matches||[]).length;
    const progress = total ? Math.round(played/total*100) : 0;
    return `
      <div class="tournament-card" onclick="openTournament('${t.id}')">
        <div class="tc-header">
          <div class="tc-logo">${t.logo || '🏆'}</div>
          <div class="tc-info">
            <h3>${t.name}</h3>
            <div class="tc-meta">${t.sport || 'Sport'} · ${t.organizer || 'Organizer'}</div>
            <div style="margin-top:4px">${getStatusTag(t.status)}</div>
          </div>
        </div>
        ${total > 0 ? `
        <div style="margin-bottom:10px;">
          <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:4px;">
            <span>${played}/${total} matches</span><span>${progress}%</span>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
        </div>` : ''}
        <div class="tc-stats">
          <div class="tc-stat"><strong>${(t.participants||[]).length}</strong>Teams</div>
          <div class="tc-stat"><strong>${formatType(t.format)}</strong>Format</div>
          <div class="tc-stat"><strong>${t.date ? new Date(t.date).toLocaleDateString() : '—'}</strong>Date</div>
        </div>
        <div class="tc-actions" onclick="event.stopPropagation()">
          <button class="btn btn-primary btn-sm" onclick="openTournament('${t.id}')">
            <i class="fas fa-eye"></i> View
          </button>
          <button class="btn btn-outline btn-sm" onclick="duplicateTournament('${t.id}')">
            <i class="fas fa-copy"></i>
          </button>
          <button class="btn btn-danger btn-sm" onclick="deleteTournament('${t.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

function filterTournaments() { renderTournaments(); }

function getStatusTag(status) {
  const map = {
    upcoming: '<span class="tag tag-blue">Upcoming</span>',
    active: '<span class="tag tag-amber">Active</span>',
    completed: '<span class="tag tag-green">Completed</span>',
  };
  return map[status] || map.upcoming;
}

function formatType(f) {
  const map = {
    single_elimination: 'Elimination',
    round_robin: 'Round Robin',
    groups_knockout: 'Groups+KO',
    double_elimination: 'Double Elim.',
  };
  return map[f] || f || 'Custom';
}

function openTournament(id) {
  STATE.currentTournament = STATE.tournaments.find(t => t.id === id);
  if (!STATE.currentTournament) return;
  showPage('tournament-view');
}

function deleteTournament(id) {
  if (!confirm('Delete this tournament?')) return;
  STATE.tournaments = STATE.tournaments.filter(t => t.id !== id);
  save();
  renderTournaments();
  toast('Tournament deleted');
}

function deleteTournamentCurrent() {
  if (!STATE.currentTournament) return;
  deleteTournament(STATE.currentTournament.id);
  showPage('tournaments');
}

function duplicateTournament(id) {
  const t = STATE.tournaments.find(t => t.id === id);
  if (!t) return;
  const copy = JSON.parse(JSON.stringify(t));
  copy.id = 'T' + Date.now();
  copy.name = t.name + ' (Copy)';
  copy.status = 'upcoming';
  copy.matches = [];
  copy.winner = null;
  STATE.tournaments.unshift(copy);
  save();
  renderTournaments();
  toast('Tournament duplicated!', 'success');
}

function exportTournamentJSON() {
  if (!STATE.currentTournament) return;
  const blob = new Blob([JSON.stringify(STATE.currentTournament, null, 2)], {type: 'application/json'});
  downloadBlob(blob, STATE.currentTournament.name + '.json');
  toast('Exported as JSON');
}

async function exportTournamentPNG() {
  const el = document.getElementById('bracket-display');
  if (!el) return;
  try {
    const canvas = await html2canvas(el, { backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() });
    const link = document.createElement('a');
    link.download = (STATE.currentTournament?.name || 'tournament') + '.png';
    link.href = canvas.toDataURL();
    link.click();
    toast('Saved as PNG!', 'success');
  } catch(e) { toast('Export failed', 'error'); }
}

async function exportTournamentPDF() {
  const el = document.getElementById('bracket-display');
  if (!el || !window.jspdf) return;
  try {
    const canvas = await html2canvas(el);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('l', 'px', [canvas.width, canvas.height]);
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, canvas.width, canvas.height);
    pdf.save((STATE.currentTournament?.name || 'tournament') + '.pdf');
    toast('Saved as PDF!', 'success');
  } catch(e) { toast('Export failed', 'error'); }
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

// ======================= CREATE TOURNAMENT =======================
function initCreateForm() {
  STATE.currentStep = 1;
  STATE.selectedSport = 'football';
  STATE.selectedLogo = '🏆';
  STATE.selectedFormat = 'single_elimination';
  STATE.participants = [];
  
  goToStep(1);
  renderParticipants();
  
  // Reset format selection
  document.querySelectorAll('#format-grid .feature-card').forEach(c => {
    c.style.borderColor = '';
    c.style.background = '';
  });
  const first = document.querySelector('#format-grid .feature-card');
  if (first) { first.style.borderColor = 'var(--primary)'; first.style.background = 'rgba(37,99,235,0.05)'; }
  
  // Set today's date
  document.getElementById('t-date').value = new Date().toISOString().split('T')[0];
}

function goToStep(n) {
  STATE.currentStep = n;
  for (let i = 1; i <= 4; i++) {
    const content = document.getElementById(`step-${i}-content`);
    if (content) content.style.display = i === n ? 'block' : 'none';
    const stepEl = document.getElementById(`step${i}`);
    if (stepEl) {
      stepEl.className = 'step' + (i === n ? ' active' : (i < n ? ' done' : ''));
    }
  }
}

function selectSport(el, sport) {
  document.querySelectorAll('#sport-grid .sport-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
  STATE.selectedSport = sport;
}

function selectLogo(el, emoji) {
  document.querySelectorAll('#logo-picker .sport-btn').forEach(b => b.classList.remove('selected'));
  el.classList.add('selected');
  STATE.selectedLogo = emoji;
}

function selectFormat(el, format) {
  document.querySelectorAll('#format-grid .feature-card').forEach(c => {
    c.style.borderColor = ''; c.style.background = '';
  });
  el.style.borderColor = 'var(--primary)';
  el.style.background = 'rgba(37,99,235,0.05)';
  STATE.selectedFormat = format;
}

function addParticipant() {
  const inp = document.getElementById('participant-input');
  const val = inp.value.trim();
  if (!val) return;
  if (STATE.participants.includes(val)) { toast('Already added', 'error'); return; }
  STATE.participants.push(val);
  inp.value = '';
  renderParticipants();
}

function addSampleParticipants() {
  const samples = {
    football: ['yahya', 'Zakaria', 'amar', 'Oussama', 'Abdellah'],
    basketball: ['Lakers', 'Warriors', 'Bulls', 'Celtics', 'Heat'],
    esports: ['Team Liquid', 'FaZe Clan', 'NAVI', 'Vitality', 'G2 Esports'],
    other: ['Team Alpha', 'Team Beta', 'Team Gamma', 'Team Delta', 'Team Epsilon'],
  };
  STATE.participants = samples[STATE.selectedSport] || samples.other;
  renderParticipants();
}

function clearParticipants() {
  STATE.participants = [];
  renderParticipants();
}

function removeParticipant(i) {
  STATE.participants.splice(i, 1);
  renderParticipants();
}

function renderParticipants() {
  const list = document.getElementById('participants-list');
  const count = document.getElementById('participant-count');
  if (!list) return;
  list.innerHTML = STATE.participants.map((p, i) => `
    <div class="name-chip" onclick="removeParticipant(${i})">
      ${p} <span class="del"><i class="fas fa-times" style="font-size:10px"></i></span>
    </div>
  `).join('');
  if (count) count.textContent = `${STATE.participants.length} participant${STATE.participants.length !== 1 ? 's' : ''}`;
}

function generateTournament() {
  const name = document.getElementById('t-name').value.trim();
  if (!name) { toast('Please enter a tournament name', 'error'); goToStep(1); return; }
  if (STATE.participants.length < 2) { toast('Add at least 2 participants', 'error'); goToStep(2); return; }
  
  const t = {
    id: 'T' + Date.now(),
    name,
    organizer: document.getElementById('t-organizer').value.trim(),
    location: document.getElementById('t-location').value.trim(),
    date: document.getElementById('t-date').value,
    desc: document.getElementById('t-desc').value.trim(),
    sport: STATE.selectedSport,
    logo: STATE.selectedLogo,
    format: STATE.selectedFormat,
    participants: [...STATE.participants],
    thirdPlace: document.getElementById('t-third-place').checked,
    randomSeeding: document.getElementById('t-random-seeding').checked,
    matches: [],
    status: 'active',
    createdAt: new Date().toISOString(),
    winner: null,
  };
  
  // Generate matches
  t.matches = generateMatches(t);
  
  STATE.tournaments.unshift(t);
  STATE.currentTournament = t;
  save();
  
  goToStep(4);
  renderBracketPreview();
  toast('Tournament created! 🏆', 'success');
  launchConfetti();
}

// ======================= TOURNAMENT VIEW =======================
function renderTournamentView() {
  const t = resolveTournament(STATE.currentTournament?.id);
  if (!t) return;

  if (typeof repairTournamentBracket === 'function' && repairTournamentBracket(t)) {
    save();
  }

  document.getElementById('tv-title').textContent = (t.logo || '') + ' ' + t.name;
  document.getElementById('tv-meta').textContent = [
    t.sport, formatType(t.format), t.participants.length + ' teams',
    t.date ? new Date(t.date).toLocaleDateString() : ''
  ].filter(Boolean).join(' · ');
  
  refreshAllBracketViews();
  renderMatchesList();
  renderStandings();
  renderPodium();
}

// ======================= STANDINGS =======================
function renderStandings() {
  const t = STATE.currentTournament;
  const el = document.getElementById('standings-table');
  if (!t || !el) return;
  
  // Calculate standings from played matches
  const stats = {};
  t.participants.forEach(p => {
    stats[p] = { played: 0, wins: 0, losses: 0, gf: 0, ga: 0, pts: 0 };
  });
  
  t.matches.filter(m => m.played && !m.isBye).forEach(m => {
    if (stats[m.teamA]) {
      stats[m.teamA].played++;
      stats[m.teamA].gf += m.scoreA || 0;
      stats[m.teamA].ga += m.scoreB || 0;
      if (m.winner === m.teamA) { stats[m.teamA].wins++; stats[m.teamA].pts += 3; }
      else stats[m.teamA].losses++;
    }
    if (stats[m.teamB]) {
      stats[m.teamB].played++;
      stats[m.teamB].gf += m.scoreB || 0;
      stats[m.teamB].ga += m.scoreA || 0;
      if (m.winner === m.teamB) { stats[m.teamB].wins++; stats[m.teamB].pts += 3; }
      else stats[m.teamB].losses++;
    }
  });
  
  const sorted = Object.entries(stats).sort(([,a],[,b]) => b.pts - a.pts || (b.gf-b.ga) - (a.gf-a.ga));
  
  el.innerHTML = `
    <table style="width:100%;border-collapse:collapse;font-size:14px;">
      <thead>
        <tr style="border-bottom:1px solid var(--border)">
          <th style="padding:10px;text-align:left;color:var(--text-dim);font-size:12px;">#</th>
          <th style="padding:10px;text-align:left;color:var(--text-dim);font-size:12px;">Team</th>
          <th style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">P</th>
          <th style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">W</th>
          <th style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">L</th>
          <th style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">GF</th>
          <th style="padding:10px;text-align:center;color:var(--text-dim);font-size:12px;">GA</th>
          <th style="padding:10px;text-align:center;color:var(--text-muted);font-size:12px;font-weight:700;">Pts</th>
        </tr>
      </thead>
      <tbody>
        ${sorted.map(([team, s], i) => `
          <tr style="border-bottom:1px solid var(--border);${i<3?'background:rgba(37,99,235,0.03)':''}">
            <td style="padding:12px 10px;color:var(--text-dim);font-weight:600">${i+1}</td>
            <td style="padding:12px 10px;font-weight:600">${['🥇','🥈','🥉'][i] || ''} ${team}</td>
            <td style="padding:12px 10px;text-align:center">${s.played}</td>
            <td style="padding:12px 10px;text-align:center;color:var(--green)">${s.wins}</td>
            <td style="padding:12px 10px;text-align:center;color:var(--red)">${s.losses}</td>
            <td style="padding:12px 10px;text-align:center">${s.gf}</td>
            <td style="padding:12px 10px;text-align:center">${s.ga}</td>
            <td style="padding:12px 10px;text-align:center;font-weight:800;color:var(--primary-light)">${s.pts}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

// ======================= PODIUM =======================
function renderPodium() {
  const t = STATE.currentTournament;
  const el = document.getElementById('podium-display');
  if (!t || !el) return;
  
  const maxRound = getMaxRound(t);
  const finalMatch = t.matches.find(m => !m.isThirdPlace && m.round === maxRound && m.played);
  const thirdPlaceMatch = t.matches.find(m => m.isThirdPlace && m.played);
  
  if (!finalMatch) {
    el.innerHTML = '<div class="empty-state"><i class="fas fa-trophy"></i><h3>Tournament in progress</h3><p>Complete all matches to see the podium</p></div>';
    return;
  }
  
  const champion = finalMatch.winner;
  const runnerUp = finalMatch.winner === finalMatch.teamA ? finalMatch.teamB : finalMatch.teamA;
  const third = thirdPlaceMatch?.winner;
  
  el.innerHTML = `
    <div class="winner-banner">
      <div class="trophy">🏆</div>
      <h2>${champion}</h2>
      <p>Champion of ${t.name}</p>
    </div>
    <div class="podium">
      <div class="podium-place podium-2">
        <div class="podium-trophy">🥈</div>
        <div class="podium-name">${runnerUp}</div>
        <div class="podium-bar">2</div>
      </div>
      <div class="podium-place podium-1">
        <div class="podium-trophy">🥇</div>
        <div class="podium-name">${champion}</div>
        <div class="podium-bar">1</div>
      </div>
      ${third ? `
      <div class="podium-place podium-3">
        <div class="podium-trophy">🥉</div>
        <div class="podium-name">${third}</div>
        <div class="podium-bar">3</div>
      </div>` : ''}
    </div>
    <div style="display:flex;gap:8px;justify-content:center;margin-top:28px;flex-wrap:wrap">
      <button class="btn btn-primary" onclick="exportPodiumPNG()"><i class="fas fa-image"></i> Save Image</button>
      <button class="btn btn-outline" onclick="sharePodium()"><i class="fas fa-share"></i> Share</button>
      <button class="btn btn-outline" onclick="launchConfetti()">🎊 Celebrate!</button>
    </div>
  `;
  
  if (t.status === 'completed') launchConfetti();
}

async function exportPodiumPNG() {
  const el = document.getElementById('podium-display');
  if (!el) return;
  try {
    const canvas = await html2canvas(el, { backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#0f172a' });
    const link = document.createElement('a');
    link.download = (STATE.currentTournament?.name || 'podium') + '-champion.png';
    link.href = canvas.toDataURL();
    link.click();
    toast('Podium saved!', 'success');
  } catch(e) { toast('Export failed', 'error'); }
}

function sharePodium() {
  const t = STATE.currentTournament;
  if (!t) return;
  const text = `🏆 ${t.winner} is the champion of ${t.name}! Generated with Tourneo.`;
  if (navigator.share) {
    navigator.share({ title: t.name, text });
  } else {
    navigator.clipboard?.writeText(text);
    toast('Copied to clipboard!', 'success');
  }
}

// ======================= DASHBOARD =======================
let chartInstances = {};

function renderDashboard() {
  const ts = STATE.tournaments;
  const totalTeams = ts.reduce((s, t) => s + t.participants.length, 0);
  const totalMatches = ts.reduce((s, t) => s + t.matches.filter(m => m.played && !m.isBye).length, 0);
  const completed = ts.filter(t => t.status === 'completed').length;
  
  // Stats
  document.getElementById('dashboard-stats').innerHTML = [
    { label: 'Tournaments', val: ts.length, icon: '🏆', color: 'var(--primary)' },
    { label: 'Total Teams', val: totalTeams, icon: '👥', color: 'var(--secondary)' },
    { label: 'Matches Played', val: totalMatches, icon: '⚡', color: 'var(--accent)' },
    { label: 'Champions Crowned', val: completed, icon: '🥇', color: 'var(--green)' },
    { label: 'Random Draws', val: STATE.drawHistory.length, icon: '🎲', color: 'var(--purple)' },
  ].map(s => `
    <div class="stat-card">
      <div class="stat-card-icon">${s.icon}</div>
      <div class="stat-card-val" style="color:${s.color}">${s.val}</div>
      <div class="stat-card-label">${s.label}</div>
    </div>
  `).join('');
  
  // Charts
  renderFormatChart();
  renderSportChart();
  
  // Activity
  const activity = document.getElementById('recent-activity');
  if (ts.length === 0) {
    activity.innerHTML = '<div class="empty-state" style="padding:30px"><i class="fas fa-chart-bar"></i><h3>No activity yet</h3><p>Create a tournament to see activity here</p></div>';
    return;
  }
  activity.innerHTML = ts.slice(0, 6).map(t => `
    <div class="history-item">
      <span style="font-size:20px">${t.logo || '🏆'}</span>
      <div>
        <div style="font-size:14px;font-weight:600">${t.name}</div>
        <div style="font-size:12px;color:var(--text-muted)">${t.participants.length} teams · ${formatType(t.format)}</div>
      </div>
      <div style="margin-left:auto;display:flex;align-items:center;gap:8px;">
        ${getStatusTag(t.status)}
        <button class="btn btn-ghost btn-sm" onclick="openTournament('${t.id}')"><i class="fas fa-eye"></i></button>
      </div>
    </div>
  `).join('');
}

function renderFormatChart() {
  const ctx = document.getElementById('chart-formats');
  if (!ctx) return;
  
  if (chartInstances.formats) { chartInstances.formats.destroy(); }
  
  const formatCounts = {};
  STATE.tournaments.forEach(t => {
    const f = formatType(t.format);
    formatCounts[f] = (formatCounts[f] || 0) + 1;
  });
  
  if (Object.keys(formatCounts).length === 0) {
    ctx.parentElement.innerHTML = '<div class="empty-state" style="padding:20px"><i class="fas fa-chart-pie"></i><p>No data yet</p></div>';
    return;
  }
  
  chartInstances.formats = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: Object.keys(formatCounts),
      datasets: [{ data: Object.values(formatCounts), backgroundColor: ['#2563EB','#06B6D4','#F59E0B','#10b981','#8b5cf6'], borderWidth: 0 }]
    },
    options: { responsive: true, plugins: { legend: { labels: { color: getComputedStyle(document.documentElement).getPropertyValue('--text').trim() } } } }
  });
}

function renderSportChart() {
  const ctx = document.getElementById('chart-sports');
  if (!ctx) return;
  
  if (chartInstances.sports) { chartInstances.sports.destroy(); }
  
  const sportCounts = {};
  STATE.tournaments.forEach(t => {
    sportCounts[t.sport || 'other'] = (sportCounts[t.sport || 'other'] || 0) + 1;
  });
  
  if (Object.keys(sportCounts).length === 0) {
    ctx.parentElement.innerHTML = '<div class="empty-state" style="padding:20px"><i class="fas fa-chart-bar"></i><p>No data yet</p></div>';
    return;
  }
  
  chartInstances.sports = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(sportCounts),
      datasets: [{ data: Object.values(sportCounts), backgroundColor: '#2563EB', borderRadius: 6 }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { ticks: { color: '#64748b' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        x: { ticks: { color: '#64748b' }, grid: { display: false } }
      }
    }
  });
}

// ======================= TABS =======================
function switchTvTab(tab, btn) {
  document.querySelectorAll('.tv-panel').forEach(p => p.style.display = 'none');
  document.querySelectorAll('.tabs .tab').forEach(b => b.classList.remove('active'));
  document.getElementById('tv-' + tab).style.display = 'block';
  btn.classList.add('active');
  
  if (tab === 'matches') renderMatchesList();
  if (tab === 'standings') renderStandings();
  if (tab === 'podium') renderPodium();
  if (tab === 'bracket') refreshAllBracketViews();
}

// ======================= MODAL =======================
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ======================= CONFETTI =======================
function launchConfetti() {
  const canvas = document.getElementById('confetti-canvas');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');
  const particles = [];
  const colors = ['#2563EB','#06B6D4','#F59E0B','#10b981','#ef4444','#8b5cf6','#f97316'];
  
  for (let i = 0; i < 120; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height - canvas.height,
      r: Math.random() * 8 + 3,
      d: Math.random() * 120,
      color: colors[Math.floor(Math.random() * colors.length)],
      tilt: Math.random() * 10 - 10,
      tiltAngle: 0,
      tiltAngleInc: Math.random() * 0.1 + 0.04,
    });
  }
  
  let angle = 0;
  let frame = 0;
  const maxFrames = 200;
  
  const draw = () => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    angle += 0.01;
    frame++;
    
    particles.forEach((p, i) => {
      p.tiltAngle += p.tiltAngleInc;
      p.y += (Math.cos(angle + p.d) + 2 + p.r / 2) * 1.5;
      p.x += Math.sin(angle) * 2;
      p.tilt = Math.sin(p.tiltAngle) * 12;
      
      const opacity = frame < 150 ? 1 : 1 - (frame - 150) / 50;
      ctx.globalAlpha = Math.max(0, opacity);
      ctx.beginPath();
      ctx.lineWidth = p.r / 2;
      ctx.strokeStyle = p.color;
      ctx.moveTo(p.x + p.tilt + p.r / 4, p.y);
      ctx.lineTo(p.x + p.tilt, p.y + p.tilt + p.r / 4);
      ctx.stroke();
      
      if (p.y > canvas.height) { p.y = -10; p.x = Math.random() * canvas.width; }
    });
    
    ctx.globalAlpha = 1;
    if (frame < maxFrames) requestAnimationFrame(draw);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  
  draw();
}

// ======================= TOAST =======================
function toast(msg, type = '') {
  const container = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.innerHTML = `
    <span>${type === 'success' ? '✅' : type === 'error' ? '❌' : 'ℹ️'}</span>
    <span>${msg}</span>
  `;
  container.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ======================= FAQ =======================
function toggleFaq(btn) {
  const item = btn.parentElement;
  item.classList.toggle('open');
  const icon = btn.querySelector('i');
  icon.style.transform = item.classList.contains('open') ? 'rotate(180deg)' : '';
}

// ======================= NEWSLETTER =======================
function subscribeNewsletter() {
  const email = document.getElementById('newsletter-email').value.trim();
  if (!email || !email.includes('@')) { toast('Enter a valid email', 'error'); return; }
  const subs = JSON.parse(localStorage.getItem('tourneo_subs') || '[]');
  if (!subs.includes(email)) subs.push(email);
  localStorage.setItem('tourneo_subs', JSON.stringify(subs));
  document.getElementById('newsletter-email').value = '';
  toast('Subscribed! We\'ll be in touch 🎉', 'success');
}

// ======================= COOKIE =======================
function dismissCookie() {
  document.getElementById('cookie-banner').style.display = 'none';
  localStorage.setItem('tourneo_cookie', '1');
}

// ======================= INIT =======================
function init() {
  load();
  updateHeroStats();
  
  // Hide cookie banner if already dismissed
  if (localStorage.getItem('tourneo_cookie')) {
    document.getElementById('cookie-banner').style.display = 'none';
  }
  
  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if (e.target === o) o.classList.remove('open'); });
  });
  
  // Keyboard nav
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.querySelectorAll('.modal-overlay').forEach(o => o.classList.remove('open'));
  });
  
  // Demo: add sample if no data
  if (STATE.tournaments.length === 0) {
    addSampleTournament();
  }
  
  showPage('home');
}

function addSampleTournament() {
  const t = {
    id: 'T_DEMO',
    name: 'Summer Cup 2025',
    organizer: 'Tourneo Demo',
    location: 'Madrid',
    date: '2025-08-15',
    sport: 'football',
    logo: '⚽',
    format: 'single_elimination',
    participants: ['yahya', 'Zakaria', 'amar', 'Oussama', 'Abdellah'],
    thirdPlace: true,
    randomSeeding: false,
    status: 'active',
    createdAt: new Date().toISOString(),
    winner: null,
    matches: [],
  };
  t.matches = generateMatches(t);
  STATE.tournaments.push(t);
  save();
}

window.addEventListener('load', init);
