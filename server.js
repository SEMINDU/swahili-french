import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { buildDeck, shuffle } from './lib/game.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

const vocabPath = path.join(__dirname, 'public', 'vocab.json');
let RAW_VOCAB;
try {
  RAW_VOCAB = JSON.parse(fs.readFileSync(vocabPath, 'utf-8'));
} catch (err) {
  console.error('[ERROR] Failed to read/parse public/vocab.json');
  console.error('Reason:', err.message);
  process.exit(1);
}

function getThemeList(themeKey) {
  if (Array.isArray(RAW_VOCAB)) return RAW_VOCAB;
  const themes = RAW_VOCAB?.themes || {};
  const keys = Object.keys(themes);
  if (themeKey === 'salad') {
    const mixed = [];
    keys.forEach(k => mixed.push(...(themes[k] || [])));
    const seen = new Set();
    return mixed.filter(it => {
      const sig = `${it.fr}|${it.sw}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }
  return themes[themeKey] || [];
}

const LEVELS = [
  { id: 1, pairs: 5  },
  { id: 2, pairs: 10 },
  { id: 3, pairs: 20 },
  { id: 4, pairs: 40 },
];
const idFromPairs = (pairs) => (LEVELS.find(l=>l.pairs===pairs)?.id ?? 1);
const pairsFromId = (id) => (LEVELS.find(l=>l.id===id)?.pairs ?? 5);

const rooms = {};

function serializeRoom(room) {
  return {
    players: room.players.map((p, idx) => ({ id: p.id, username: p.username, score: p.score, isTurn: idx === room.turnIndex })),
    level: room.level,
    levelId: room.levelId,
    theme: room.theme,
    deck: room.deck.map(c => ({ id: c.id, lang: c.lang, term: c.term, revealed: c.revealed, matched: c.matched })),
    started: room.started,
    turnIndex: room.turnIndex,
    revealed: [...room.revealed],
    timeRemaining: room.timer?.deadline ? Math.max(0, Math.floor((room.timer.deadline - Date.now())/1000)) : null
  };
}

function broadcastState(roomId) {
  const room = rooms[roomId];
  if (room) io.to(roomId).emit('state', serializeRoom(room));
}

function clearTimer(room) {
  if (room.timer?.timeoutRef) {
    clearTimeout(room.timer.timeoutRef);
    room.timer.timeoutRef = null;
  }
  if (room.timer) room.timer.deadline = 0;
}

function startTurnTimer(roomId, seconds = 20) {
  const room = rooms[roomId];
  if (!room) return;
  clearTimer(room);
  room.timer = room.timer || { deadline: 0, timeoutRef: null };
  room.timer.deadline = Date.now() + seconds*1000;
  room.timer.timeoutRef = setTimeout(() => {
    const anyRevealed = room.revealed.splice(0, room.revealed.length);
    anyRevealed.forEach(cid => {
      const c = room.deck.find(x => x.id === cid);
      if (c && !c.matched) c.revealed = false;
    });
    room.turnIndex = (room.turnIndex + 1) % room.players.length;
    broadcastState(roomId);
    startTurnTimer(roomId, 20);
  }, seconds*1000);
}

io.on('connection', (socket) => {
  socket.on('join_room', ({ roomId, username, level, levelId, theme }) => {
    if (!roomId || !username) return;
    socket.join(roomId);

    if (!rooms[roomId]) {
      const pairs = (typeof level === 'number') ? level : pairsFromId(levelId ?? 1);
      rooms[roomId] = {
        players: [],
        level: pairs,
        levelId: idFromPairs(pairs),
        theme: theme || 'wild_life',
        deck: [],
        turnIndex: 0,
        revealed: [],
        started: false,
        timer: { deadline: 0, timeoutRef: null }
      };
    }

    const room = rooms[roomId];
    if (!room.players.find(p => p.id === socket.id)) {
      room.players.push({ id: socket.id, username, score: 0 });
    }
    broadcastState(roomId);
  });

  socket.on('start_game', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;
    const pool = getThemeList(room.theme);
    const vocab = shuffle([...pool]);
    const pairs = Math.min(room.level, vocab.length);
    room.deck = buildDeck(vocab, pairs);
    room.players.forEach(p => p.score = 0);
    room.turnIndex = 0;
    room.revealed = [];
    room.started = true;
    broadcastState(roomId);
    startTurnTimer(roomId, 20);
  });

  socket.on('flip_card', ({ roomId, cardId }) => {
    const room = rooms[roomId];
    if (!room || !room.started) return;

    const playerIdx = room.players.findIndex(p => p.id === socket.id);
    if (playerIdx === -1 || playerIdx !== room.turnIndex) return;

    const card = room.deck.find(c => c.id === cardId);
    if (!card || card.matched || card.revealed) return;
    if (room.revealed.length >= 2) return;

    card.revealed = true;
    room.revealed.push(card.id);
    broadcastState(roomId);

    if (room.revealed.length === 2) {
      const [aId, bId] = room.revealed;
      const A = room.deck.find(c => c.id === aId);
      const B = room.deck.find(c => c.id === bId);
      const isMatch = A && B && A.pairId === B.pairId && A.lang !== B.lang;

      if (isMatch) {
  A.matched = true; 
  B.matched = true;
  room.players[playerIdx].score += 1;
  room.revealed = [];
  broadcastState(roomId);

  if (!room.deck.some(c => !c.matched)) {
    clearTimer(room);
    io.to(roomId).emit('game_over', serializeRoom(room));
    return;
  }

  // keep the same player’s turn after a correct match
  startTurnTimer(roomId, 20); // refresh timer for the same player
} else {
  setTimeout(() => {
    const X = room.deck.find(c => c.id === aId);
    const Y = room.deck.find(c => c.id === bId);
    if (X && !X.matched) X.revealed = false;
    if (Y && !Y.matched) Y.revealed = false;
    room.revealed = [];
    room.turnIndex = (room.turnIndex + 1) % room.players.length; // pass turn on miss
    broadcastState(roomId);
    startTurnTimer(roomId, 20);
  }, 1500);
}

    }
  });

  socket.on('play_again', ({ roomId }) => {
    const room = rooms[roomId];
    if (!room) return;
    const pool = getThemeList(room.theme);
    const vocab = shuffle([...pool]);
    const pairs = Math.min(room.level, vocab.length);
    room.deck = buildDeck(vocab, pairs);
    room.players.forEach(p => p.score = 0);
    room.turnIndex = 0;
    room.revealed = [];
    room.started = true;
    broadcastState(roomId);
    startTurnTimer(roomId, 20);
  });

  socket.on('update_settings', ({ roomId, level, levelId, theme }) => {
    const room = rooms[roomId];
    if (!room) return;
    if (typeof level === 'number') {
      room.level = level;
      room.levelId = idFromPairs(level);
    } else if (typeof levelId === 'number') {
      room.level = pairsFromId(levelId);
      room.levelId = levelId;
    }
    if (theme) room.theme = theme;
    broadcastState(roomId);
  });

  socket.on('disconnecting', () => {
    const joined = [...socket.rooms].filter(r => r !== socket.id);
    joined.forEach(roomId => {
      const room = rooms[roomId];
      if (!room) return;
      room.players = room.players.filter(p => p.id !== socket.id);
      if (room.players.length === 0) {
        clearTimer(room);
        delete rooms[roomId];
      } else {
        room.turnIndex = room.turnIndex % room.players.length;
        broadcastState(roomId);
      }
    });
  });
});

const PORT = process.env.PORT || 80;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
