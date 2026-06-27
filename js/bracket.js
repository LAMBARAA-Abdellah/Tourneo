/**
 * Tourneo — Bracket generation, rendering & scoring
 * Handles odd team counts (e.g. 5 teams) with proper bye placement.
 */

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

/** How many first-round bye matches to create (handles 5, 6, 7, 9… teams correctly). */
function countFirstRoundByes(n) {
  let size = 1;
  while (size < n) size *= 2;
  if (n === size) return 0;
  if (n % 2 === 1) return 1;
  return size - n;
}

/** Build round-1 pairs with correct bye count — no ghost null-vs-null matches. */
function buildFirstRoundPairs(teams) {
  const n = teams.length;
  const numByes = countFirstRoundByes(n);
  const queue = [...teams];
  const pairs = [];

  if (n % 2 === 1) {
    // 5, 7, 9… — play real matches first, bye for the last unpaired team
    while (queue.length >= 2) {
      pairs.push([queue.shift(), queue.shift()]);
    }
    if (queue.length === 1) {
      pairs.push([queue.shift(), null]);
    }
  } else {
    // 6, 10, 12… — byes first, then remaining pairs
    for (let b = 0; b < numByes && queue.length > 0; b++) {
      pairs.push([queue.shift(), null]);
    }
    while (queue.length >= 2) {
      pairs.push([queue.shift(), queue.shift()]);
    }
  }

  return pairs;
}

function generateMatches(t) {
  const participants = [...t.participants];
  const seed = t.randomSeeding !== false ? shuffle(participants) : participants;

  if (t.format === 'round_robin') return generateRoundRobin(seed);
  return generateElimination(seed, t.thirdPlace);
}

function generateElimination(participants, hasThirdPlace) {
  const matches = [];
  let round = 1;
  let matchId = 1;

  const pairs = buildFirstRoundPairs(participants);
  let prevRoundMatches = [];

  for (const [teamA, teamB] of pairs) {
    const isBye = teamB === null;
    const m = {
      id: 'M' + matchId++,
      round,
      teamA,
      teamB,
      scoreA: null,
      scoreB: null,
      winner: null,
      loser: null,
      played: false,
      isBye,
      isWalkover: false,
    };

    if (isBye) {
      m.winner = teamA;
      m.played = true;
    }

    matches.push(m);
    prevRoundMatches.push(m);
  }

  while (prevRoundMatches.length > 1) {
    round++;
    const nextRoundMatches = [];
    let i = 0;

    while (i < prevRoundMatches.length) {
      if (i + 1 < prevRoundMatches.length) {
        nextRoundMatches.push({
          id: 'M' + matchId++,
          round,
          teamA: null,
          teamB: null,
          prevA: prevRoundMatches[i].id,
          prevB: prevRoundMatches[i + 1].id,
          scoreA: null,
          scoreB: null,
          winner: null,
          loser: null,
          played: false,
          isBye: false,
          isWalkover: false,
          isFinal: prevRoundMatches.length === 2,
        });
        i += 2;
      } else {
        nextRoundMatches.push({
          id: 'M' + matchId++,
          round,
          teamA: null,
          teamB: null,
          prevA: prevRoundMatches[i].id,
          prevB: null,
          scoreA: null,
          scoreB: null,
          winner: null,
          loser: null,
          played: false,
          isBye: true,
          isWalkover: true,
        });
        i += 1;
      }
    }

    matches.push(...nextRoundMatches);
    prevRoundMatches = nextRoundMatches;
  }

  const semis = matches.filter(m => m.round === round - 1 && !m.isThirdPlace);
  if (hasThirdPlace && semis.length >= 1 && round > 2) {
    matches.push({
      id: 'M' + matchId++,
      round,
      teamA: null,
      teamB: null,
      prevA: semis[0]?.id || null,
      prevB: semis[1]?.id || null,
      scoreA: null,
      scoreB: null,
      winner: null,
      loser: null,
      played: false,
      isThirdPlace: true,
    });
  }

  advanceByes(matches);
  updateThirdPlaceTeams({ matches });
  return matches;
}

function advanceByes(matches) {
  const propagate = (matchId) => {
    const source = matches.find(m => m.id === matchId);
    if (!source?.played || !source.winner) return;

    matches.forEach(m => {
      if (m.played) return;

      let updated = false;
      if (m.prevA === matchId && !m.teamA) {
        m.teamA = source.winner;
        updated = true;
      }
      if (m.prevB === matchId && !m.teamB && !m.isThirdPlace) {
        m.teamB = source.winner;
        updated = true;
      }

      if (updated && (m.isWalkover || (m.isBye && m.teamA && !m.teamB))) {
        m.winner = m.teamA;
        m.played = true;
        propagate(m.id);
      }
    });
  };

  matches.filter(m => m.played && m.winner).forEach(m => propagate(m.id));
}

function generateRoundRobin(participants) {
  const matches = [];
  let matchId = 1;
  let round = 1;

  const n = participants.length;
  const totalRounds = n % 2 === 0 ? n - 1 : n;
  const teams = n % 2 === 0 ? [...participants] : [...participants, 'BYE'];
  const half = teams.length / 2;

  for (let r = 0; r < totalRounds; r++) {
    for (let i = 0; i < half; i++) {
      const a = teams[i];
      const b = teams[teams.length - 1 - i];
      if (a !== 'BYE' && b !== 'BYE') {
        matches.push({
          id: 'M' + matchId++,
          round,
          teamA: a,
          teamB: b,
          scoreA: null,
          scoreB: null,
          winner: null,
          played: false,
        });
      }
    }
    round++;
    teams.splice(1, 0, teams.pop());
  }

  return matches;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTeamLabel(team, isByeSlot) {
  if (team) return escapeHtml(team);
  if (isByeSlot) return '<span class="bracket-bye">BYE</span>';
  return '<span class="bracket-tbd">TBD</span>';
}

function isVisibleBracketMatch(m, firstRound) {
  if (m.isBye && !m.isWalkover && m.round === firstRound && m.teamB === null) {
    return false;
  }
  return true;
}

function getRoundName(round, maxRound) {
  const diff = maxRound - round;
  if (diff === 0) return 'Final';
  if (diff === 1) return 'Semi-Finals';
  if (diff === 2) return 'Quarter-Finals';
  return `Round ${round}`;
}

function renderBracketPreview() {
  refreshAllBracketViews();
}

/** Update bracket on both the create-step preview and the tournament view. */
function refreshAllBracketViews() {
  const t = resolveTournament(STATE.currentTournament?.id);
  if (!t) return null;

  const html = renderBracketHTML(t);
  const preview = document.getElementById('bracket-preview');
  const display = document.getElementById('bracket-display');
  if (preview) preview.innerHTML = html;
  if (display) display.innerHTML = html;
  return t;
}

function renderBracketHTML(t) {
  if (t.format === 'round_robin') return renderRoundRobinBracket(t);
  return renderEliminationBracket(t);
}

function renderEliminationBracket(t) {
  const matches = t.matches.filter(m => !m.isThirdPlace);
  const rounds = [...new Set(matches.map(m => m.round))].sort((a, b) => a - b);
  const thirdPlace = t.matches.find(m => m.isThirdPlace);
  const firstRound = rounds[0];
  const maxRound = Math.max(...rounds);

  let html = '<div class="bracket-rounds" role="list" aria-label="Tournament bracket">';

  rounds.forEach((round, ri) => {
    const roundMatches = matches.filter(m => m.round === round && isVisibleBracketMatch(m, firstRound));
    const totalMatchesInFirstRound = matches.filter(m => m.round === firstRound && isVisibleBracketMatch(m, firstRound)).length;
    const matchesInRound = Math.max(roundMatches.length, 1);
    const spacing = (totalMatchesInFirstRound / matchesInRound - 1) * 62;

    html += `<div class="bracket-round" role="listitem">`;
    html += `<div class="round-label">${getRoundName(round, maxRound)}</div>`;
    html += `<div class="bracket-matches">`;

    roundMatches.forEach(m => {
      const aWin = m.winner === m.teamA;
      const bWin = m.winner === m.teamB;
      const showByeSlot = m.isWalkover && !m.teamB;
      const clickable = m.teamA && m.teamB && !m.isWalkover;
      const clickAttr = clickable ? `onclick="openScoreModal('${m.id}','${t.id}')"` : '';
      const cursorStyle = clickable ? 'cursor:pointer;' : 'cursor:default;opacity:0.95;';

      html += `
        <div class="bracket-match-wrap" style="margin-bottom:${spacing}px;margin-top:${ri > 0 ? spacing / 2 : 0}px;">
          <div class="bracket-match" style="${cursorStyle}" ${clickAttr}>
            <div class="bracket-team ${aWin ? 'winner' : ''} ${bWin && !aWin ? 'loser' : ''}">
              <span>${formatTeamLabel(m.teamA, false)}</span>
              <span class="bracket-score">${m.scoreA !== null ? m.scoreA : ''}</span>
            </div>
            <div class="bracket-team ${bWin ? 'winner' : ''} ${aWin && !bWin ? 'loser' : ''}">
              <span>${formatTeamLabel(m.teamB, showByeSlot)}</span>
              <span class="bracket-score">${m.scoreB !== null ? m.scoreB : ''}</span>
            </div>
          </div>
        </div>
      `;
    });

    html += '</div></div>';
  });

  html += '</div>';

  if (thirdPlace) {
    html += `
      <div class="bracket-third-place">
        <div class="round-label">3rd Place Match</div>
        <div class="bracket-match" style="width:200px;" onclick="openScoreModal('${thirdPlace.id}','${t.id}')">
          <div class="bracket-team ${thirdPlace.winner === thirdPlace.teamA ? 'winner' : ''}">
            <span>${formatTeamLabel(thirdPlace.teamA, false)}</span>
            <span class="bracket-score">${thirdPlace.scoreA !== null ? thirdPlace.scoreA : ''}</span>
          </div>
          <div class="bracket-team ${thirdPlace.winner === thirdPlace.teamB ? 'winner' : ''}">
            <span>${formatTeamLabel(thirdPlace.teamB, false)}</span>
            <span class="bracket-score">${thirdPlace.scoreB !== null ? thirdPlace.scoreB : ''}</span>
          </div>
        </div>
      </div>
    `;
  }

  return html;
}

function renderRoundRobinBracket(t) {
  const rounds = [...new Set(t.matches.map(m => m.round))].sort((a, b) => a - b);
  let html = '<div class="bracket-round-robin">';

  rounds.forEach(round => {
    const roundMatches = t.matches.filter(m => m.round === round);
    html += `<div><div class="round-label" style="margin-bottom:8px">Round ${round}</div><div class="bracket-round-robin-matches">`;
    roundMatches.forEach(m => {
      html += `
        <div class="bracket-match" style="width:200px;cursor:pointer;" onclick="openScoreModal('${m.id}','${t.id}')">
          <div class="bracket-team ${m.winner === m.teamA ? 'winner' : ''}">
            <span>${escapeHtml(m.teamA)}</span><span class="bracket-score">${m.scoreA !== null ? m.scoreA : ''}</span>
          </div>
          <div class="bracket-team ${m.winner === m.teamB ? 'winner' : ''}">
            <span>${escapeHtml(m.teamB)}</span><span class="bracket-score">${m.scoreB !== null ? m.scoreB : ''}</span>
          </div>
        </div>
      `;
    });
    html += '</div></div>';
  });

  return html + '</div>';
}

/** Detect old broken brackets (null vs null ghost matches, wrong round-1 size). */
function isBrokenEliminationBracket(t) {
  if (!t?.matches?.length || t.format === 'round_robin') return false;
  const n = t.participants?.length || 0;
  if (n < 2) return false;

  const expectedR1 = countFirstRoundByes(n) + Math.floor((n - countFirstRoundByes(n)) / 2);
  const r1Count = t.matches.filter(m => m.round === 1 && !m.isThirdPlace).length;

  if (r1Count > expectedR1) return true;
  if (t.matches.some(m => m.isBye && m.played && !m.winner && !m.teamA)) return true;
  if (t.matches.some(m => m.isBye && m.round === 1 && !m.teamA && !m.teamB)) return true;

  return false;
}

/** Regenerate bracket for tournaments saved with the old buggy logic. */
function repairTournamentBracket(t) {
  if (!isBrokenEliminationBracket(t)) return false;

  const saved = t.matches
    .filter(m => m.played && m.teamA && m.teamB && m.scoreA !== null && m.scoreB !== null)
    .map(m => ({
      a: m.teamA,
      b: m.teamB,
      scoreA: m.scoreA,
      scoreB: m.scoreB,
      winner: m.winner,
      loser: m.loser,
    }));

  t.matches = generateMatches(t);

  saved.forEach(old => {
    const match = t.matches.find(m => {
      if (!m.teamA || !m.teamB || m.played) return false;
      return (m.teamA === old.a && m.teamB === old.b) || (m.teamA === old.b && m.teamB === old.a);
    });
    if (!match) return;

    const flipped = match.teamA === old.b;
    match.scoreA = flipped ? old.scoreB : old.scoreA;
    match.scoreB = flipped ? old.scoreA : old.scoreB;
    match.winner = old.winner;
    match.loser = old.loser;
    match.played = true;
  });

  advanceByes(t.matches);
  propagatePlayedWinners(t.matches);
  updateThirdPlaceTeams(t);
  return true;
}

/** Re-apply all played results through the bracket (after re-scoring). */
function propagatePlayedWinners(matches) {
  const rounds = [...new Set(matches.map(m => m.round))].sort((a, b) => a - b);

  rounds.forEach(round => {
    matches
      .filter(m => m.round === round && m.played && m.winner && !m.isThirdPlace && !m.isWalkover)
      .forEach(m => propagateMatchResult(matches, m));
  });

  advanceByes(matches);
}

function repairAllTournamentBrackets() {
  let fixed = 0;
  STATE.tournaments.forEach(t => {
    if (repairTournamentBracket(t)) fixed++;
  });
  if (fixed > 0) save();
  return fixed;
}

let scoreModalMatchId = null;
let scoreModalTournamentId = null;

function parseScoreInput(id) {
  const el = document.getElementById(id);
  if (!el) return null;
  const raw = el.value.trim();
  if (raw === '') return 0;
  const n = parseInt(raw, 10);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

function resolveTournament(tId) {
  const id = tId || scoreModalTournamentId || STATE.currentTournament?.id;
  if (!id) return null;
  const t = STATE.tournaments.find(x => x.id === id);
  if (t) STATE.currentTournament = t;
  return t;
}

/** Push winner/loser into every match fed by this result. */
function propagateMatchResult(matches, source) {
  if (!source?.winner) return;

  matches.forEach(nm => {
    if (nm.id === source.id) return;

    if (nm.prevA === source.id) {
      nm.teamA = nm.isThirdPlace ? source.loser : source.winner;
    }
    if (nm.prevB === source.id) {
      nm.teamB = nm.isThirdPlace ? source.loser : source.winner;
    }
  });
}

/** Clear slots fed by this match and cascade downstream (for re-scoring). */
function clearFeederSlot(matches, sourceId) {
  matches.forEach(nm => {
    if (nm.isWalkover) return;

    let cleared = false;
    if (nm.prevA === sourceId) {
      nm.teamA = null;
      cleared = true;
    }
    if (nm.prevB === sourceId) {
      nm.teamB = null;
      cleared = true;
    }
    if (!cleared) return;

    nm.scoreA = null;
    nm.scoreB = null;
    nm.winner = null;
    nm.loser = null;
    nm.played = false;
    clearFeederSlot(matches, nm.id);
  });

  const thirdPlace = matches.find(m => m.isThirdPlace);
  if (thirdPlace && !thirdPlace.played) {
    thirdPlace.teamA = null;
    thirdPlace.teamB = null;
  }
}

function openScoreModal(matchId, tId) {
  const t = resolveTournament(tId);
  if (!t) return;
  const m = t.matches.find(x => x.id === matchId);
  if (!m) return;

  if (m.isWalkover && m.played) {
    toast('This team advanced automatically (bye)', 'info');
    return;
  }
  if (!m.teamA || !m.teamB) {
    toast('Teams not set yet', 'error');
    return;
  }

  scoreModalMatchId = matchId;
  scoreModalTournamentId = t.id;

  const scoreA = m.scoreA !== null ? m.scoreA : 0;
  const scoreB = m.scoreB !== null ? m.scoreB : 0;

  document.getElementById('score-modal-content').innerHTML = `
    <div class="match-card" style="background:var(--bg2);">
      <div class="match-team" style="font-size:16px">${escapeHtml(m.teamA)}</div>
      <div class="match-score-area">
        <input type="number" class="score-input" id="score-a" value="${scoreA}" min="0" placeholder="0" aria-label="Score for ${escapeHtml(m.teamA)}">
        <span class="score-sep">:</span>
        <input type="number" class="score-input" id="score-b" value="${scoreB}" min="0" placeholder="0" aria-label="Score for ${escapeHtml(m.teamB)}">
      </div>
      <div class="match-team" style="font-size:16px">${escapeHtml(m.teamB)}</div>
    </div>
    <p style="font-size:12px;color:var(--text-muted);margin-top:10px;text-align:center">Scores default to 0 — set the winner to 1 or more</p>
  `;

  openModal('score-modal');
}

function getMaxRound(t) {
  return Math.max(...t.matches.filter(m => !m.isThirdPlace).map(m => m.round));
}

function updateThirdPlaceTeams(t) {
  const thirdPlace = t.matches.find(x => x.isThirdPlace);
  if (!thirdPlace || thirdPlace.played) return;

  const maxRound = getMaxRound(t);
  const semis = t.matches.filter(x => x.round === maxRound - 1 && !x.isThirdPlace);
  const semiLosers = semis.filter(x => x.played && x.loser).map(x => x.loser);

  if (semiLosers.length >= 1) thirdPlace.teamA = semiLosers[0];
  if (semiLosers.length >= 2) {
    thirdPlace.teamB = semiLosers[1];
  } else if (semiLosers.length === 1) {
    const qfLosers = t.matches
      .filter(m => m.round === maxRound - 2 && m.played && m.loser && m.loser !== semiLosers[0])
      .map(m => m.loser);
    if (qfLosers.length >= 1) thirdPlace.teamB = qfLosers[0];
  }
}

function saveScore() {
  const t = resolveTournament(scoreModalTournamentId);
  if (!t) {
    toast('Tournament not found', 'error');
    return;
  }
  const m = t.matches.find(x => x.id === scoreModalMatchId);
  if (!m) return;

  const a = parseScoreInput('score-a');
  const b = parseScoreInput('score-b');

  if (a === null || b === null) {
    toast('Enter valid scores (0 or more)', 'error');
    return;
  }
  if (a === b) {
    toast('Scores cannot be equal — set the winner to 1 or more', 'error');
    return;
  }

  if (m.played) clearFeederSlot(t.matches, m.id);

  m.scoreA = a;
  m.scoreB = b;
  m.winner = a > b ? m.teamA : m.teamB;
  m.loser = a > b ? m.teamB : m.teamA;
  m.played = true;

  propagateMatchResult(t.matches, m);
  propagatePlayedWinners(t.matches);
  advanceByes(t.matches);
  updateThirdPlaceTeams(t);
  checkTournamentComplete(t);

  save();
  closeModal('score-modal');
  refreshAllBracketViews();

  if (document.getElementById('page-tournament-view')?.classList.contains('active')) {
    renderMatchesList();
    renderStandings();
    renderPodium();
  }

  toast('Score saved! Winner advanced.', 'success');
}

function checkTournamentComplete(t) {
  const playable = t.matches.filter(m => {
    if (m.isThirdPlace) return false;
    if (m.isBye && !m.isWalkover && m.teamB === null) return false;
    if (m.isWalkover) return false;
    return true;
  });

  if (!playable.every(m => m.played)) return;

  const finalMatch = t.matches.find(m => !m.isThirdPlace && m.round === getMaxRound(t));
  if (finalMatch?.winner) {
    t.status = 'completed';
    t.winner = finalMatch.winner;
    toast('🏆 Tournament complete! ' + finalMatch.winner + ' wins!', 'success');
    launchConfetti();
  }
}

function renderMatchesList() {
  const t = STATE.currentTournament;
  const el = document.getElementById('matches-list');
  if (!t || !el) return;

  const rounds = [...new Set(t.matches.map(m => m.round))].sort((a, b) => a - b);
  const firstRound = rounds[0];

  el.innerHTML = rounds.map(round => {
    const roundMatches = t.matches.filter(m => {
      if (m.isThirdPlace) return round === m.round;
      return m.round === round && isVisibleBracketMatch(m, firstRound);
    });
    if (roundMatches.length === 0) return '';

    const label = t.format === 'round_robin'
      ? 'Round ' + round
      : (roundMatches[0].isThirdPlace ? '3rd Place' : getRoundName(round, getMaxRound(t)));

    return `
      <div style="margin-bottom:20px;">
        <h4 style="font-size:13px;font-weight:600;color:var(--text-muted);text-transform:uppercase;letter-spacing:1px;margin-bottom:10px">${label}</h4>
        ${roundMatches.map(m => `
          <div class="match-card" onclick="openScoreModal('${m.id}','${t.id}')" style="cursor:pointer">
            <div class="match-team" style="${m.winner && m.winner !== m.teamA ? 'opacity:0.5' : ''}">
              ${m.teamA ? escapeHtml(m.teamA) : '<span class="bracket-tbd">TBD</span>'}
              ${m.winner === m.teamA ? '<span class="tag tag-green" style="margin-left:8px;font-size:10px">W</span>' : ''}
            </div>
            <div style="display:flex;flex-direction:column;align-items:center;gap:4px;">
              ${m.played
                ? `<div style="font-size:20px;font-weight:800">${m.scoreA} — ${m.scoreB}</div>`
                : '<div class="match-vs">VS</div><div style="font-size:11px;color:var(--text-dim)">Click to score</div>'}
            </div>
            <div class="match-team" style="${m.winner && m.winner !== m.teamB ? 'opacity:0.5' : ''}">
              ${m.winner === m.teamB ? '<span class="tag tag-green" style="margin-right:8px;font-size:10px">W</span>' : ''}
              ${m.teamB ? escapeHtml(m.teamB) : (m.isWalkover ? '<span class="bracket-bye">BYE</span>' : '<span class="bracket-tbd">TBD</span>')}
            </div>
          </div>
        `).join('')}
      </div>
    `;
  }).join('');
}
