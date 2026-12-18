// Control desde el teléfono: se conecta a la pantalla por WebRTC (PeerJS), muestra el tablero y envía las letras.
import { PEER_PREFIX, peerOptions } from './net.js';
import { ALPHABET } from './words.js';

const $ = (s) => document.querySelector(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem('af-' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('af-' + k, JSON.stringify(v)); } catch { /* */ } },
};
// identificador de este teléfono para recuperar el lugar si se corta la conexión (por pestaña)
let token = sessionStorage.getItem('af-token');
if (!token) { token = Math.random().toString(36).slice(2) + Date.now().toString(36); sessionStorage.setItem('af-token', token); }

let peer = null, conn = null, room = null, me = null, joined = false, wantConnected = false;
let state = null;

function show(id) { for (const s of ['join', 'wait', 'play', 'end']) $('#' + s).classList.toggle('hidden', s !== id); }

const params = new URLSearchParams(location.search);
$('#room').value = (params.get('sala') || store.get('room', '') || '').toUpperCase();
$('#name').value = store.get('name', '');

$('#joinbtn').addEventListener('click', () => {
  const r = $('#room').value.trim().toUpperCase();
  if (r.length !== 4) { setJoinStatus('Escribe el código de 4 letras que aparece en la pantalla.', true); return; }
  store.set('name', $('#name').value.trim()); store.set('room', r);
  room = r;
  requestWakeLock();
  connect();
});
function setJoinStatus(t, err) { const s = $('#joinstatus'); s.textContent = t; s.classList.toggle('err', !!err); }

let wakeLock = null;
async function requestWakeLock() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { /* */ } }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wantConnected) {
    requestWakeLock();
    if (!conn || !conn.open) connect();
  }
});

// ---------- conexión ----------
function connect() {
  wantConnected = true;
  $('#joinbtn').disabled = true;
  if (!joined) setJoinStatus('Conectando…');
  if (!peer || peer.destroyed) {
    peer = new Peer(undefined, peerOptions());
    peer.on('open', () => openConn());
    peer.on('error', (e) => {
      if (!joined) {
        setJoinStatus(e.type === 'peer-unavailable' ? 'No encontré la sala ' + room + '. Revisa el código en la pantalla.' : 'Error de conexión (' + e.type + '). Intenta de nuevo.', true);
        $('#joinbtn').disabled = false; wantConnected = false;
      } else retrySoon();
    });
    peer.on('disconnected', () => { if (wantConnected) setTimeout(() => { if (peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1000); });
  } else if (peer.open) openConn();
  else if (peer.disconnected) peer.reconnect();
}
let retryT = null;
function retrySoon() { clearTimeout(retryT); retryT = setTimeout(() => { if (wantConnected && (!conn || !conn.open)) connect(); }, 2000); }

function openConn() {
  if (conn) { try { conn.close(); } catch { /* */ } }
  const c = peer.connect(PEER_PREFIX + room, { reliable: true, serialization: 'json' });
  conn = c;
  const timeout = setTimeout(() => {
    if (!c.open && conn === c) {
      if (!joined) { setJoinStatus('La pantalla no responde. ¿Está abierta la sala ' + room + '?', true); $('#joinbtn').disabled = false; wantConnected = false; }
      else retrySoon();
    }
  }, 12000);
  c.on('open', () => { clearTimeout(timeout); $('#conn').classList.add('hidden'); c.send({ t: 'join', name: $('#name').value.trim(), token }); });
  c.on('data', onData);
  c.on('close', () => { if (conn === c && wantConnected && joined) { $('#conn').classList.remove('hidden'); retrySoon(); } });
  c.on('error', () => { if (conn === c && joined) retrySoon(); });
}
function send(msg) { if (conn && conn.open) { try { conn.send(msg); } catch { /* */ } } }
function vibrate(p) { try { navigator.vibrate?.(p); } catch { /* */ } }

// ---------- mensajes de la pantalla ----------
function onData(d) {
  if (!d || typeof d !== 'object') return;
  switch (d.t) {
    case 'welcome':
      me = d; joined = true;
      document.documentElement.style.setProperty('--me', d.color);
      $('#me').style.background = d.color;
      $('#me').textContent = d.name;
      { const s = document.createElement('small'); s.textContent = 'Jugador ' + (d.slot + 1); $('#me').append(s); }
      show('wait');
      break;
    case 'full': setJoinStatus('La sala está llena (máximo 4 jugadores).', true); stop(); break;
    case 'busy': setJoinStatus('Ya hay una partida en curso. Espera a que vuelvan a la sala.', true); stop(); break;
    case 'lobby': renderLobby(d); break;
    case 'game': renderGame(d); break;
    case 'buzz': vibrate([80, 60, 80]); break;
  }
}
function stop() { wantConnected = false; joined = false; $('#joinbtn').disabled = false; show('join'); }

function renderLobby(d) {
  state = null;
  show('wait');
  closeSolve();
  $('#plist').innerHTML = '';
  for (const p of d.players) {
    const el = document.createElement('div');
    const dot = document.createElement('i'); dot.style.background = p.color;
    el.append(dot, document.createTextNode(p.name)); $('#plist').append(el);
  }
  $('#o-cat').textContent = d.cat; $('#o-rounds').textContent = d.rounds + ' rondas'; $('#o-time').textContent = '⏱ ' + d.time;
  $('#waitinfo').textContent = d.cat + ' · ' + d.rounds + ' rondas · ⏱ ' + d.time;
  $('#leaderbox').classList.toggle('hidden', !d.leader);
  $('#waitinfo').classList.toggle('hidden', d.leader);
  $('#waitmsg').classList.toggle('hidden', d.leader);
}
document.querySelectorAll('.pick button').forEach((b) => b.addEventListener('click', () => send({ t: 'opt', k: b.dataset.k, dir: +b.dataset.d })));
$('#startbtn').addEventListener('click', () => send({ t: 'start' }));
$('#nextbtn').addEventListener('click', () => send({ t: 'next' }));
$('#lobbybtn').addEventListener('click', () => send({ t: 'lobby' }));

// teclado de letras
const keyEls = {};
for (const l of ALPHABET) {
  const b = document.createElement('button');
  b.className = 'key'; b.textContent = l;
  b.addEventListener('click', () => {
    if (!state || !state.myTurn || b.disabled) return;
    b.disabled = true; // evita doble toque hasta que llegue el nuevo estado
    vibrate(20);
    send({ t: 'guess', l });
  });
  $('#keys').append(b); keyEls[l] = b;
}

let timerI = null, deadline = 0, limit = 0;
function renderGame(d) {
  const wasMyTurn = state && state.myTurn;
  state = d;
  if (d.mode === 'play') show('play'); else renderEnd(d);
  $('#p-cat').textContent = d.cat;
  $('#p-round').textContent = 'Ronda ' + d.round + '/' + d.rounds;
  $('#p-score').textContent = d.myScore + ' pts';
  // tablero
  const pz = $('#p-puzzle'); pz.innerHTML = '';
  const total = d.words.reduce((n, w) => n + w.length + 1, 0);
  pz.className = 'mini ' + (total > 30 ? 'xs' : total > 18 ? 's' : '');
  for (const w of d.words) {
    const we = document.createElement('span'); we.className = 'w';
    for (const ch of w) {
      const t = document.createElement('span');
      const letterLike = ch === '' || /\p{L}/u.test(ch);
      t.className = letterLike ? 't' + (ch ? ' on' : '') : 'p';
      t.textContent = ch;
      we.append(t);
    }
    pz.append(we);
  }
  $('#p-errors').textContent = 'Errores: ' + '🔴'.repeat(d.errors) + '⚪'.repeat(Math.max(0, d.max - d.errors));
  // turno
  const tb = $('#p-turn');
  tb.style.setProperty('--tc', d.turnColor);
  tb.classList.toggle('mine', d.myTurn);
  $('#p-turntext').textContent = d.mode !== 'play' ? '' : d.myTurn ? '¡Tu turno! Elige una letra' : 'Turno de ' + d.turnName;
  const m = $('#p-msg'); m.textContent = d.msg; m.className = 'pmsg ' + d.msgKind;
  // teclas
  for (const l of ALPHABET) {
    const b = keyEls[l];
    const used = d.used.includes(l);
    b.disabled = !d.myTurn || used;
    b.className = 'key' + (used ? (d.wrong.includes(l) ? ' bad' : ' good') : '');
  }
  $('#keys').classList.toggle('mine', d.myTurn);
  $('#solvebtn').disabled = !d.myTurn;
  if (!d.myTurn) closeSolve();
  if (d.myTurn && !wasMyTurn) vibrate([60, 40, 60]);
  // tiempo
  clearInterval(timerI);
  limit = d.limit; deadline = performance.now() + d.left;
  const bar = $('#p-tbar');
  const tick = () => { bar.style.width = limit && d.mode === 'play' ? (100 * Math.max(0, deadline - performance.now()) / (limit * 1000)) + '%' : '0%'; };
  tick();
  if (limit && d.mode === 'play') timerI = setInterval(tick, 200);
}

function renderEnd(d) {
  show('end');
  closeSolve();
  const final = d.mode === 'final';
  const w = d.winner !== null && d.ranking.find((r) => r.slot === d.winner);
  $('#e-title').textContent = final ? '🏆 ¡Fin del juego!' : (d.winner === me.slot ? '🎉 ¡Ganaste la ronda!' : w ? '🎉 Ronda para ' + w.name : '💀 ¡Ahorcado!');
  $('#e-phrase').textContent = d.phrase ? d.phrase.toUpperCase() : '';
  const ol = $('#e-list'); ol.innerHTML = '';
  d.ranking.forEach((r, i) => {
    const li = document.createElement('li'); li.style.setProperty('--c', r.color);
    if (r.slot === me.slot) li.classList.add('me');
    li.append(document.createTextNode((final ? ['🥇', '🥈', '🥉', '4º'][i] + ' ' : '') + r.name));
    const b = document.createElement('b'); b.textContent = r.score; li.append(b);
    ol.append(li);
  });
  $('#nextbtn').textContent = final ? 'Jugar otra vez' : 'Siguiente ronda';
  $('#e-leader').classList.toggle('hidden', !d.leader);
  $('#e-wait').classList.toggle('hidden', d.leader);
}

// resolver
function closeSolve() { $('#solvebox').classList.add('hidden'); $('#solvein').blur(); }
$('#solvebtn').addEventListener('click', () => { if (!state || !state.myTurn) return; $('#solvebox').classList.remove('hidden'); $('#solvein').value = ''; $('#solvein').focus(); });
$('#solvecancel').addEventListener('click', closeSolve);
$('#solvesend').addEventListener('click', () => {
  const t = $('#solvein').value.trim();
  if (!t || !state || !state.myTurn) return;
  send({ t: 'solve', text: t });
  closeSolve();
});
$('#solvein').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#solvesend').click(); });

// mantener viva la conexión
setInterval(() => send({ t: 'ping', ts: Date.now() }), 5000);
