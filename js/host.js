// Pantalla principal (anfitrión): sala, conexión con los teléfonos y partida de ahorcado por turnos.
import { CATEGORIES, ALPHABET, VOWELS, norm, isLetter, sameText } from './words.js';
import { PEER_PREFIX, COLORS, makeCode, peerOptions, LOCAL_PEER } from './net.js';

const $ = (s) => document.querySelector(s);
const MAX_ERRORS = 7;
const ROUND_OPTIONS = [3, 5, 7, 10];
const TIME_OPTIONS = [15, 25, 40, 0]; // 0 = sin límite
const PTS_CONSONANT = 10, PTS_VOWEL = 5, BONUS_FINISH = 30, PTS_SOLVE_PER_LETTER = 10;

// ---------- estado ----------
const options = { cat: -1, rounds: 1, time: 1 }; // índices: cat -1 = todas
const slots = [null, null, null, null];
let mode = 'lobby'; // lobby | play | roundend | final
let game = null;
const usedPhrases = new Set();

// ---------- sonido ----------
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function beep(freq, dur = 0.15, type = 'square', vol = 0.1, delay = 0) {
  const a = audio(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain();
  const t = a.currentTime + delay;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  join: () => beep(880, 0.1, 'triangle'),
  good: (n) => { for (let i = 0; i < Math.min(n, 5); i++) beep(660 + i * 110, 0.12, 'triangle', 0.12, i * 0.09); },
  bad: () => { beep(180, 0.35, 'sawtooth', 0.09); },
  tick: () => beep(1200, 0.04, 'square', 0.04),
  win: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.25, 'triangle', 0.13, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => beep(f, 0.3, 'sawtooth', 0.08, i * 0.18)),
};
window.addEventListener('pointerdown', audio);
window.addEventListener('keydown', audio);

// ---------- red (PeerJS) ----------
let peer = null;
let roomCode = sessionStorage.getItem('af-room') || makeCode();

function controllerUrl() {
  const u = new URL('control.html', location.href);
  u.search = '?sala=' + roomCode + (LOCAL_PEER ? '&afpeer=' + LOCAL_PEER : '');
  u.hash = '';
  return u.toString();
}

function showJoinInfo() {
  $('#code').textContent = roomCode;
  const url = controllerUrl();
  $('#joinurl').textContent = url.replace(/^https?:\/\//, '');
  const qr = qrcode(0, 'M');
  qr.addData(url); qr.make();
  $('#qr').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}

function startPeer() {
  const ns = $('#netstatus');
  ns.textContent = 'Conectando con el servidor…'; ns.classList.remove('err');
  peer = new Peer(PEER_PREFIX + roomCode, peerOptions());
  peer.on('open', () => {
    sessionStorage.setItem('af-room', roomCode);
    showJoinInfo();
    ns.textContent = 'Listo. Esperando jugadores.';
  });
  peer.on('connection', onConnection);
  peer.on('disconnected', () => { ns.textContent = 'Reconectando…'; setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1000); });
  peer.on('error', (e) => {
    if (e.type === 'unavailable-id') { peer.destroy(); roomCode = makeCode(); startPeer(); return; }
    if (e.type === 'peer-unavailable') return;
    console.warn('peer error', e.type, e);
    ns.textContent = 'Problema de conexión (' + e.type + '). Reintentando…'; ns.classList.add('err');
    if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) {
      setTimeout(() => { if (peer.destroyed || peer.disconnected) { peer.destroy(); startPeer(); } }, 3000);
    }
  });
}

function send(p, msg) { if (p && p.conn && p.conn.open) { try { p.conn.send(msg); } catch { /* ignorar */ } } }

function onConnection(conn) {
  let player = null;
  conn.on('data', (d) => {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'join') {
      const token = String(d.token || '').slice(0, 40);
      const name = String(d.name || '').trim().slice(0, 12) || null;
      let p = slots.find((s) => s && s.kind === 'phone' && token && s.token === token);
      if (p) { // reconexión
        if (p.conn && p.conn !== conn) { try { p.conn.close(); } catch { /* */ } }
        p.conn = conn; p.connected = true; if (name) p.name = name;
      } else {
        if (mode !== 'lobby') { conn.send({ t: 'busy' }); setTimeout(() => conn.close(), 500); return; }
        const free = slots.findIndex((s) => !s);
        if (free < 0) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return; }
        p = { slot: free, name: name || 'Jugador ' + (free + 1), color: COLORS[free].hex, kind: 'phone', conn, token, connected: true, score: 0 };
        slots[free] = p;
        sfx.join();
      }
      player = p;
      send(p, { t: 'welcome', slot: p.slot, name: p.name, color: p.color });
      refreshAll();
      return;
    }
    if (!player || slots[player.slot] !== player) return;
    const lead = isLeader(player);
    switch (d.t) {
      case 'guess': guess(player.slot, String(d.l || '')); break;
      case 'solve': solve(player.slot, String(d.text || '').slice(0, 120)); break;
      case 'start': if (lead && mode === 'lobby') startGame(); break;
      case 'next': if (lead) nextOrRestart(); break;
      case 'lobby': if (lead && (mode === 'roundend' || mode === 'final')) toLobby(); break;
      case 'opt': if (lead && mode === 'lobby') cycleOption(d.k, d.dir === -1 ? -1 : 1); break;
      case 'ping': send(player, { t: 'pong', ts: d.ts }); break;
    }
  });
  conn.on('close', () => {
    if (!player || slots[player.slot] !== player || player.conn !== conn) return;
    player.connected = false;
    if (mode === 'lobby') slots[player.slot] = null;
    else if (mode === 'play' && game.turn === player.slot) {
      // si se desconecta en su turno, esperamos un momento y pasamos el turno
      setTimeout(() => { if (mode === 'play' && game.turn === player.slot && !player.connected) { say(player.name + ' se desconectó. Turno de ' + nextName() + '.'); passTurn(); } }, 6000);
    }
    refreshAll();
  });
}

function present() { return slots.filter(Boolean); }
function active(p) { return p && (p.kind === 'local' || p.connected); }
function leader() { return slots.find((s) => active(s)) || null; }
function isLeader(p) { return leader() === p; }

// ---------- opciones de la sala ----------
function catLabel() { return options.cat < 0 ? '🎲 Todas' : CATEGORIES[options.cat].icon + ' ' + CATEGORIES[options.cat].name; }
function timeLabel() { const t = TIME_OPTIONS[options.time]; return t ? t + ' s' : 'Sin límite'; }
function cycleOption(k, dir) {
  if (k === 'cat') options.cat = ((options.cat + 1 + dir + CATEGORIES.length + 1) % (CATEGORIES.length + 1)) - 1;
  else if (k === 'rounds') options.rounds = (options.rounds + dir + ROUND_OPTIONS.length) % ROUND_OPTIONS.length;
  else if (k === 'time') options.time = (options.time + dir + TIME_OPTIONS.length) % TIME_OPTIONS.length;
  else return;
  refreshAll();
}
$('#opt-cat').addEventListener('click', () => cycleOption('cat', 1));
$('#opt-rounds').addEventListener('click', () => cycleOption('rounds', 1));
$('#opt-time').addEventListener('click', () => cycleOption('time', 1));
$('#start').addEventListener('click', () => { if (mode === 'lobby') startGame(); });
$('#next').addEventListener('click', () => nextOrRestart());
$('#tolobby').addEventListener('click', () => toLobby());
$('#add-local').addEventListener('click', () => {
  const free = slots.findIndex((s) => !s);
  if (free < 0 || mode !== 'lobby') return;
  slots[free] = { slot: free, name: 'Jugador ' + (free + 1), color: COLORS[free].hex, kind: 'local', connected: true, score: 0 };
  sfx.join();
  refreshAll();
});

function renderLobby() {
  const box = $('#slots'); box.innerHTML = '';
  slots.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'slot' + (p ? '' : ' empty') + (p && !active(p) ? ' off' : '');
    el.style.setProperty('--c', COLORS[i].hex);
    const n = document.createElement('b'); n.textContent = p ? p.name : 'Libre';
    const s = document.createElement('small');
    s.textContent = p ? (p.kind === 'local' ? '⌨️ en esta pantalla' : (p.connected ? '📱 conectado' : 'desconectado')) + (isLeader(p) ? ' · líder' : '') : 'Esperando…';
    el.append(n, s);
    if (p && p.kind === 'local') {
      const x = document.createElement('button'); x.className = 'x'; x.textContent = '✕'; x.title = 'Quitar';
      x.onclick = () => { slots[i] = null; refreshAll(); };
      el.append(x);
    }
    box.append(el);
  });
  $('#opt-cat').textContent = catLabel();
  $('#opt-rounds').textContent = ROUND_OPTIONS[options.rounds];
  $('#opt-time').textContent = timeLabel();
  $('#start').disabled = !present().length;
  $('#start').textContent = present().length ? 'Empezar' : 'Esperando jugadores…';
}

// ---------- partida ----------
function pickPhrase() {
  const cats = options.cat < 0 ? CATEGORIES.map((_, i) => i) : [options.cat];
  let pool = [];
  for (const ci of cats) for (const w of CATEGORIES[ci].list) pool.push({ ci, w });
  let fresh = pool.filter((x) => !usedPhrases.has(x.w));
  if (!fresh.length) { for (const x of pool) usedPhrases.delete(x.w); fresh = pool; }
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  usedPhrases.add(pick.w);
  return pick;
}

function startGame() {
  if (!present().length) return;
  for (const p of present()) p.score = 0;
  game = { round: 0, rounds: ROUND_OPTIONS[options.rounds], timeLimit: TIME_OPTIONS[options.time] };
  startRound();
}

function startRound() {
  const order = present();
  game.round++;
  const { ci, w } = pickPhrase();
  game.phrase = w;
  game.cat = CATEGORIES[ci];
  game.used = new Set();
  game.wrong = [];
  game.errors = 0;
  game.winner = null;
  game.lastReveal = new Set();
  game.endReveal = new Set();
  const starter = order[(game.round - 1) % order.length];
  game.turn = starter.slot;
  if (!active(starter)) game.turn = nextSlot(starter.slot);
  mode = 'play';
  say('Empieza ' + slots[game.turn].name + '. ¡Elige una letra!');
  resetTimer();
  showScreen('game');
  refreshAll();
}

function hiddenLetters() {
  const set = new Set();
  for (const ch of game.phrase) if (isLetter(ch) && !game.used.has(norm(ch))) set.add(norm(ch));
  return set;
}
function isShown(ch) { return game.used.has(norm(ch)) || game.endReveal.has(norm(ch)); }
function countHiddenChars() { let n = 0; for (const ch of game.phrase) if (isLetter(ch) && !game.used.has(norm(ch))) n++; return n; }

function nextSlot(from) {
  for (let k = 1; k <= 4; k++) { const s = (from + k) % 4; if (active(slots[s])) return s; }
  for (let k = 1; k <= 4; k++) { const s = (from + k) % 4; if (slots[s]) return s; }
  return from;
}
function nextName() { const s = slots[nextSlot(game.turn)]; return s ? s.name : ''; }

function passTurn() {
  game.turn = nextSlot(game.turn);
  resetTimer();
  refreshAll();
  buzz(game.turn);
}

function guess(slot, raw) {
  if (mode !== 'play' || game.turn !== slot) return;
  const l = norm(raw.slice(0, 1));
  if (!ALPHABET.includes(l) || game.used.has(l)) return;
  const p = slots[slot];
  game.used.add(l);
  let count = 0;
  for (const ch of game.phrase) if (isLetter(ch) && norm(ch) === l) count++;
  game.lastReveal = new Set([l]);
  if (count > 0) {
    const pts = count * (VOWELS.has(l) ? PTS_VOWEL : PTS_CONSONANT);
    p.score += pts;
    sfx.good(count);
    if (!hiddenLetters().size) {
      p.score += BONUS_FINISH;
      endRound(slot, `¡${p.name} completó la palabra! +${pts + BONUS_FINISH}`);
      return;
    }
    say(`¡Sí! La ${l} aparece ${count === 1 ? '1 vez' : count + ' veces'}. +${pts} para ${p.name}. Sigue en turno.`, 'good');
    resetTimer();
    refreshAll();
  } else {
    game.wrong.push(l);
    game.errors++;
    sfx.bad();
    if (game.errors >= MAX_ERRORS) { endRound(null, `La ${l} no está… ¡Ahorcado!`); return; }
    say(`La ${l} no está. Turno de ${nextName()}.`, 'bad');
    passTurn();
  }
}

function solve(slot, text) {
  if (mode !== 'play' || game.turn !== slot || !text.trim()) return;
  const p = slots[slot];
  if (sameText(text, game.phrase)) {
    const pts = BONUS_FINISH + countHiddenChars() * PTS_SOLVE_PER_LETTER;
    p.score += pts;
    game.lastReveal = hiddenLetters();
    game.endReveal = game.lastReveal;
    endRound(slot, `¡${p.name} lo resolvió! +${pts}`);
  } else {
    game.errors++;
    game.lastReveal = new Set();
    sfx.bad();
    if (game.errors >= MAX_ERRORS) { endRound(null, `“${text.trim()}” no es… ¡Ahorcado!`); return; }
    say(`“${text.trim()}” no es la respuesta. Turno de ${nextName()}.`, 'bad');
    passTurn();
  }
}

function endRound(winnerSlot, text) {
  stopTimer();
  game.winner = winnerSlot;
  mode = game.round >= game.rounds ? 'final' : 'roundend';
  if (winnerSlot === null) {
    game.lastReveal = hiddenLetters();
    game.endReveal = game.lastReveal;
    sfx.lose();
  } else sfx.win();
  say(text, winnerSlot === null ? 'bad' : 'good');
  refreshAll();
  clearTimeout(game.overlayT);
  game.overlayT = setTimeout(() => { if (mode === 'roundend' || mode === 'final') { renderRoundEnd(); $('#roundend').classList.remove('hidden'); } }, 2200);
}

function nextOrRestart() {
  if (mode === 'roundend') { hideOverlays(); startRound(); }
  else if (mode === 'final') { hideOverlays(); startGame(); }
}
function toLobby() {
  stopTimer();
  mode = 'lobby';
  game = null;
  hideOverlays();
  for (let i = 0; i < 4; i++) if (slots[i] && slots[i].kind === 'phone' && !slots[i].connected) slots[i] = null;
  showScreen('lobby');
  refreshAll();
}
function hideOverlays() { $('#roundend').classList.add('hidden'); closeSolve(); if (game) clearTimeout(game.overlayT); }

function ranking() {
  return present().slice().sort((a, b) => b.score - a.score).map((p) => ({ slot: p.slot, name: p.name, color: p.color, score: p.score }));
}

// ---------- temporizador de turno ----------
let timerI = null;
function resetTimer() {
  stopTimer();
  if (!game.timeLimit) { game.deadline = 0; return; }
  game.deadline = performance.now() + game.timeLimit * 1000;
  let lastSec = null;
  timerI = setInterval(() => {
    const left = game.deadline - performance.now();
    const sec = Math.ceil(left / 1000);
    if (sec !== lastSec && sec <= 5 && sec > 0) sfx.tick();
    lastSec = sec;
    renderTimer();
    if (left <= 0 && mode === 'play') {
      say(`Se acabó el tiempo de ${slots[game.turn].name}. Turno de ${nextName()}.`, 'bad');
      passTurn();
    }
  }, 200);
}
function stopTimer() { clearInterval(timerI); timerI = null; }
function timeLeft() { return game && game.deadline ? Math.max(0, game.deadline - performance.now()) : 0; }
function renderTimer() {
  const bar = document.querySelector('.pcard.turn .tbar > i');
  if (!bar || !game.timeLimit) return;
  bar.style.width = (100 * timeLeft() / (game.timeLimit * 1000)) + '%';
}

// ---------- pantalla de juego ----------
function say(text, kind = '') {
  if (!game) return;
  game.msg = text; game.msgKind = kind;
}

function renderPuzzle() {
  const box = $('#puzzle'); box.innerHTML = '';
  const len = game.phrase.length;
  box.className = 'puzzle ' + (len > 32 ? 'xs' : len > 22 ? 's' : len > 12 ? 'm' : 'l');
  for (const word of game.phrase.split(' ')) {
    const w = document.createElement('span'); w.className = 'word';
    for (const ch of word) {
      const t = document.createElement('span');
      if (isLetter(ch)) {
        const shown = isShown(ch);
        t.className = 'tile' + (shown ? ' on' : '') + (shown && game.lastReveal.has(norm(ch)) ? ' new' : '') + (shown && game.winner === null && mode !== 'play' && game.lastReveal.has(norm(ch)) ? ' miss' : '');
        t.textContent = shown ? ch.toUpperCase() : '';
      } else { t.className = 'punct'; t.textContent = ch; }
      w.append(t);
    }
    box.append(w);
  }
}

function renderGame() {
  if (!game) return;
  $('#cat').textContent = game.cat.icon + ' ' + game.cat.name;
  $('#round').textContent = 'Ronda ' + game.round + ' de ' + game.rounds;
  renderPuzzle();
  document.querySelectorAll('#hang [data-p]').forEach((el) => el.classList.toggle('show', +el.dataset.p <= game.errors));
  $('#hang').classList.toggle('dead', game.errors >= MAX_ERRORS);
  $('#errors').innerHTML = '';
  for (let i = 0; i < MAX_ERRORS; i++) { const d = document.createElement('i'); if (i < game.errors) d.className = 'x'; $('#errors').append(d); }
  const m = $('#msg');
  if (m.textContent !== (game.msg || '')) { m.textContent = game.msg || ''; m.style.animation = 'none'; void m.offsetWidth; m.style.animation = ''; }
  m.className = 'msg ' + (game.msgKind || '');
  // letras usadas (y teclado para jugadores en esta pantalla)
  const cur = slots[game.turn];
  const localTurn = mode === 'play' && cur && cur.kind === 'local';
  const lb = $('#letters'); lb.innerHTML = ''; lb.classList.toggle('clickable', localTurn);
  for (const l of ALPHABET) {
    const b = document.createElement('button');
    const used = game.used.has(l);
    b.textContent = l;
    b.className = 'lt' + (used ? (game.wrong.includes(l) ? ' bad' : ' good') : '');
    b.disabled = !localTurn || used;
    b.onclick = () => { const c = slots[game.turn]; if (c && c.kind === 'local') guess(c.slot, l); };
    lb.append(b);
  }
  if (localTurn) {
    const s = document.createElement('button'); s.className = 'lt solve'; s.textContent = 'Resolver';
    s.onclick = openSolve; lb.append(s);
  }
  // jugadores
  const pb = $('#players'); pb.innerHTML = '';
  for (const p of present()) {
    const c = document.createElement('div');
    c.className = 'pcard' + (mode === 'play' && p.slot === game.turn ? ' turn' : '') + (active(p) ? '' : ' off') + (game.winner === p.slot ? ' won' : '');
    c.style.setProperty('--c', p.color);
    const n = document.createElement('b'); n.textContent = p.name + (p.kind === 'local' ? ' ⌨️' : '');
    const s = document.createElement('span'); s.className = 'score'; s.textContent = p.score;
    const tb = document.createElement('div'); tb.className = 'tbar'; tb.append(document.createElement('i'));
    const tag = document.createElement('small');
    tag.textContent = mode === 'play' && p.slot === game.turn ? 'EN TURNO' : (active(p) ? '' : 'desconectado');
    c.append(n, s, tag, tb);
    pb.append(c);
  }
  renderTimer();
}

function renderRoundEnd() {
  const final = mode === 'final';
  const w = game.winner !== null ? slots[game.winner] : null;
  $('#re-title').textContent = final ? '🏆 ¡Fin del juego!' : (w ? '🎉 Ronda para ' + w.name : '💀 Nadie la adivinó');
  $('#re-phrase').textContent = game.phrase.toUpperCase();
  const ol = $('#re-scores'); ol.innerHTML = '';
  ranking().forEach((r, i) => {
    const li = document.createElement('li'); li.style.setProperty('--c', r.color);
    const medal = final ? ['🥇', '🥈', '🥉', '4º'][i] + ' ' : '';
    li.append(document.createTextNode(medal + r.name));
    const s = document.createElement('b'); s.textContent = r.score + ' pts'; li.append(s);
    ol.append(li);
  });
  $('#next').textContent = final ? 'Jugar otra vez' : 'Siguiente ronda';
}

// ---------- resolver desde esta pantalla ----------
function openSolve() {
  const c = slots[game.turn];
  if (mode !== 'play' || !c || c.kind !== 'local') return;
  $('#solve-who').textContent = c.name + ', escribe la respuesta';
  $('#solve-input').value = '';
  $('#solvebox').classList.remove('hidden');
  $('#solve-input').focus();
}
function closeSolve() { $('#solvebox').classList.add('hidden'); }
$('#solve-ok').addEventListener('click', () => { const c = slots[game.turn]; const t = $('#solve-input').value; closeSolve(); if (c && c.kind === 'local') solve(c.slot, t); });
$('#solve-cancel').addEventListener('click', closeSolve);
$('#solve-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#solve-ok').click(); if (e.key === 'Escape') closeSolve(); e.stopPropagation(); });

window.addEventListener('keydown', (e) => {
  if (mode !== 'play' || !$('#solvebox').classList.contains('hidden')) return;
  const c = slots[game.turn];
  if (!c || c.kind !== 'local') return;
  if (e.key === 'Enter') { e.preventDefault(); openSolve(); return; }
  if (e.key.length === 1 && ALPHABET.includes(norm(e.key))) guess(c.slot, e.key);
});

// ---------- sincronización con los teléfonos ----------
function maskWords() {
  return game.phrase.split(' ').map((w) => [...w].map((ch) => (isLetter(ch) ? (isShown(ch) ? ch.toUpperCase() : '') : ch)));
}
function lobbyInfo(p) {
  return {
    t: 'lobby', mode, leader: isLeader(p),
    players: present().map((s) => ({ name: s.name, color: s.color, on: active(s) })),
    cat: catLabel(), rounds: ROUND_OPTIONS[options.rounds], time: timeLabel(),
  };
}
function gameInfo(p) {
  const cur = slots[game.turn];
  return {
    t: 'game', mode, leader: isLeader(p),
    cat: game.cat.icon + ' ' + game.cat.name, round: game.round, rounds: game.rounds,
    words: maskWords(), used: [...game.used], wrong: game.wrong, errors: game.errors, max: MAX_ERRORS,
    turn: game.turn, turnName: cur ? cur.name : '', turnColor: cur ? cur.color : '#fff',
    myTurn: mode === 'play' && game.turn === p.slot,
    left: Math.round(timeLeft()), limit: game.timeLimit,
    msg: game.msg || '', msgKind: game.msgKind || '',
    phrase: mode === 'play' ? null : game.phrase,
    winner: game.winner, myScore: p.score,
    ranking: ranking(),
  };
}
function syncPhones() {
  for (const p of slots) {
    if (!p || p.kind !== 'phone') continue;
    send(p, mode === 'lobby' ? lobbyInfo(p) : gameInfo(p));
  }
}
function buzz(slot) { const p = slots[slot]; if (p && p.kind === 'phone') send(p, { t: 'buzz' }); }

function refreshAll() {
  if (mode === 'lobby') renderLobby(); else renderGame();
  if ((mode === 'roundend' || mode === 'final') && !$('#roundend').classList.contains('hidden')) renderRoundEnd();
  syncPhones();
}

function showScreen(id) {
  $('#lobby').classList.toggle('hidden', id !== 'lobby');
  $('#game').classList.toggle('hidden', id !== 'game');
}

$('#fs').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
});

// para pruebas automáticas
window.__af = { get mode() { return mode; }, get game() { return game; }, slots };

renderLobby();
startPeer();
