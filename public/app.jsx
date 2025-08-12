const { useState, useEffect, useMemo, useRef } = React;
const socket = io(location.origin);

const THEMES = [
  { key: "wild_life", label: "Wildlife & Nature" },
  { key: "food", label: "Food & Drinks" },
  { key: "home", label: "Home & Household" },
  { key: "travel", label: "Travel & Places" },
  { key: "verbs", label: "Verbs (Actions)" },
  { key: "salad", label: "Salad (Mix All)" },
];

const LEVELS = [
  { id: 1, label: "Level 1 — 10 cards (5 pairs)", pairs: 5 },
  { id: 2, label: "Level 2 — 20 cards (10 pairs)", pairs: 10 },
  { id: 3, label: "Level 3 — 40 cards (20 pairs)", pairs: 20 },
  { id: 4, label: "Level 4 — 80 cards (40 pairs)", pairs: 40 },
];

const storage = {
  get(key, def) {
    try {
      const v = localStorage.getItem(key);
      return v ? JSON.parse(v) : def;
    } catch {
      return def;
    }
  },
  set(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  },
  getHistory() {
    return storage.get("swfr_history", []);
  },
  pushResult(result) {
    const all = storage.getHistory();
    all.push({ ...result, at: Date.now() });
    storage.set("swfr_history", all);
  },
};

function useProfile() {
  const [username, setUsername] = useState(
    storage.get("swfr_username", "Player" + Math.floor(Math.random() * 1000))
  );
  const [roomId, setRoomId] = useState(storage.get("swfr_roomId", "room1"));
  const [theme, setTheme] = useState(storage.get("swfr_theme", "wild_life"));
  const [levelId, setLevelId] = useState(storage.get("swfr_levelId", 1));
  const [mode, setMode] = useState(storage.get("swfr_mode", "remote"));
  useEffect(() => storage.set("swfr_username", username), [username]);
  useEffect(() => storage.set("swfr_roomId", roomId), [roomId]);
  useEffect(() => storage.set("swfr_theme", theme), [theme]);
  useEffect(() => storage.set("swfr_levelId", levelId), [levelId]);
  useEffect(() => storage.set("swfr_mode", mode), [mode]);
  return {
    username,
    setUsername,
    roomId,
    setRoomId,
    theme,
    setTheme,
    levelId,
    setLevelId,
    mode,
    setMode,
  };
}

function Header({ players, timeRemaining, ownerNote }) {
  return (
    <div className="w-full flex flex-col md:flex-row items-center justify-between gap-3 p-4 bg-black/20 backdrop-blur rounded-b-xl">
      <div className="text-xl md:text-2xl font-bold tracking-wide">
        Swahili ↔ French Match
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {players.map((p) => (
          <div
            key={p.id || p.username}
            className={`px-3 py-2 rounded-xl bg-card/50 border ${
              p.isTurn ? "border-accent" : "border-white/10"
            } flex items-center gap-2`}
          >
            <span className="text-sm opacity-80">{p.isTurn ? "▶" : ""}</span>
            <span className="font-semibold">{p.username}</span>
            <span className="text-accent font-bold">{p.score}</span>
          </div>
        ))}
      </div>
      <div className="text-xs md:text-sm opacity-90">
        Turn timer: <span className="font-bold">{timeRemaining ?? "-"}s</span>
      </div>
      {!!ownerNote && (
        <div className="w-full text-center text-xs opacity-80 md:hidden mt-2">
          {ownerNote}
        </div>
      )}
    </div>
  );
}

function LobbyRemote({
  onJoin,
  onStart,
  onExit,
  players,
  started,
  levelId,
  setLevelId,
  theme,
  setTheme,
  roomId,
  setRoomId,
  username,
  setUsername,
  ownerId,
  mySocketId,
}) {
  const ownerNote = ownerId
    ? mySocketId === ownerId
      ? "You are the room owner. Your Level/Theme are the rules."
      : "First player sets rules. Only the owner can change Level/Theme."
    : "First player sets rules.";
  return (
    <div className="max-w-3xl mx-auto p-6 mt-6 bg-black/30 border border-white/10 rounded-2xl shadow-xl">
      <div className="text-sm mb-2 opacity-80">{ownerNote}</div>
      <h2 className="text-xl font-semibold mb-4">Remote Mode</h2>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm opacity-80">Room ID</label>
          <input
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 outline-none border border-white/10 focus:border-accent"
            placeholder="e.g. class1"
          />
        </div>
        <div>
          <label className="text-sm opacity-80">Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 outline-none border border-white/10 focus:border-accent"
            placeholder="e.g. Amina"
          />
        </div>
        <div>
          <label className="text-sm opacity-80">Level</label>
          <select
            value={levelId}
            onChange={(e) => setLevelId(parseInt(e.target.value))}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
            disabled={started || (ownerId && mySocketId !== ownerId)}
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm opacity-80">Theme</label>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
            disabled={started || (ownerId && mySocketId !== ownerId)}
          >
            {THEMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 mt-5">
        <button
          onClick={onJoin}
          className="px-4 py-2 rounded-xl bg-accent/20 border border-accent hover:bg-accent/30 transition"
        >
          Join Room
        </button>
        <button
          onClick={onStart}
          disabled={started || players.length < 2}
          className="px-4 py-2 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 transition disabled:opacity-40"
        >
          Start Game (2+)
        </button>
        <button
          onClick={onExit}
          className="px-4 py-2 rounded-xl bg-red-500/20 border border-red-400 hover:bg-red-500/30 transition"
        >
          Exit Room
        </button>
      </div>
      <div className="mt-4 text-sm opacity-80">
        Players: {players.map((p) => p.username).join(", ") || "—"}
      </div>
    </div>
  );
}

function LobbyLocal({
  onStart,
  localNames,
  setLocalNames,
  levelId,
  setLevelId,
  theme,
  setTheme,
}) {
  return (
    <div className="max-w-3xl mx-auto p-6 mt-6 bg-black/30 border border-white/10 rounded-2xl shadow-xl">
      <h2 className="text-xl font-semibold mb-4">Local Mode (One Screen)</h2>
      <div className="grid md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm opacity-80">Player 1</label>
          <input
            value={localNames[0]}
            onChange={(e) => setLocalNames([e.target.value, localNames[1]])}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
            placeholder="e.g. Amina"
          />
        </div>
        <div>
          <label className="text-sm opacity-80">Player 2</label>
          <input
            value={localNames[1]}
            onChange={(e) => setLocalNames([localNames[0], e.target.value])}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
            placeholder="e.g. Jean"
          />
        </div>
        <div>
          <label className="text-sm opacity-80">Level</label>
          <select
            value={levelId}
            onChange={(e) => setLevelId(parseInt(e.target.value))}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
          >
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm opacity-80">Theme</label>
          <select
            value={theme}
            onChange={(e) => setTheme(e.target.value)}
            className="w-full mt-1 rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
          >
            {THEMES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-5">
        <button
          onClick={onStart}
          className="px-4 py-2 rounded-xl bg-accent/20 border border-accent hover:bg-accent/30 transition"
        >
          Start Local Game
        </button>
      </div>
    </div>
  );
}

function Card({ card, onFlip, disabled }) {
  const { id, term, revealed, matched, lang } = card;
  const flip = () => {
    if (!disabled) onFlip(id);
  };
  return (
    <div
      className={`relative select-none ${
        matched ? "opacity-40 pointer-events-none" : ""
      }`}
    >
      <div
        onClick={flip}
        className={`w-full aspect-[3/4] rounded-2xl border ${
          revealed ? "border-accent" : "border-white/10 hover:border-white/30"
        } bg-card shadow-lg overflow-hidden grid place-items-center p-2`}
      >
        {!revealed && <div className="text-base md:text-lg font-bold">★</div>}
        {revealed && (
          <div className="text-center px-1 flex flex-col items-center justify-center h-full">
            <div className="font-bold leading-snug break-words text-[clamp(0.7rem,1.1vw,0.9rem)] max-h-[50%] overflow-hidden">
              {term}
            </div>
            <div className="text-[9px] md:text-[10px] mt-1 opacity-70 whitespace-nowrap">
              {lang === "fr" ? "French" : "Swahili"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Grid({ deck, onFlip, turnLocked }) {
  const columns = React.useMemo(() => {
    const count = deck.length;
    if (count <= 10) return "grid-cols-5 md:grid-cols-5";
    if (count <= 20) return "grid-cols-5 md:grid-cols-8";
    if (count <= 40) return "grid-cols-6 md:grid-cols-10";
    if (count <= 80) return "grid-cols-8 md:grid-cols-12";
    return "grid-cols-10 md:grid-cols-14";
  }, [deck.length]);
  return (
    <div className={`grid ${columns} gap-3 w-full`}>
      {deck.map((card) => (
        <Card key={card.id} card={card} onFlip={onFlip} disabled={turnLocked} />
      ))}
    </div>
  );
}

function Footer({ onPlayAgain, history }) {
  return (
    <div className="mt-6 p-4 bg-black/20 border border-white/10 rounded-2xl">
      <div className="flex items-center justify-between">
        <button
          onClick={onPlayAgain}
          className="px-4 py-2 rounded-xl bg-accent/20 border border-accent hover:bg-accent/30 transition"
        >
          Play Again
        </button>
        <div className="text-sm opacity-80">
          Your win history:{" "}
          <span className="opacity-100 font-semibold">
            {history.filter((h) => h.win).length} wins
          </span>{" "}
          / {history.length} games
        </div>
      </div>
    </div>
  );
}

// Local-only helpers
function shuffleLocal(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function buildDeckLocal(vocabList, pairsCount) {
  const selected = vocabList.slice(0, pairsCount);
  let id = 0;
  const deck = [];
  selected.forEach((item, idx) => {
    const pairId = idx + 1;
    deck.push({
      id: id++,
      pairId,
      lang: "fr",
      term: item.fr,
      revealed: false,
      matched: false,
    });
    deck.push({
      id: id++,
      pairId,
      lang: "sw",
      term: item.sw,
      revealed: false,
      matched: false,
    });
  });
  return shuffleLocal(deck);
}
async function loadThemePool(themeKey) {
  const res = await fetch("./vocab.json");
  const data = await res.json();
  if (Array.isArray(data)) return data;
  const themes = data?.themes || {};
  if (themeKey === "salad") {
    const mixed = [];
    Object.keys(themes).forEach((k) => mixed.push(...(themes[k] || [])));
    const seen = new Set();
    return mixed.filter((x) => {
      const s = `${x.fr}|${x.sw}`;
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    });
  }
  return themes[themeKey] || [];
}

function App() {
  const profile = useProfile();
  const {
    username,
    setUsername,
    roomId,
    setRoomId,
    theme,
    setTheme,
    levelId,
    setLevelId,
    mode,
    setMode,
  } = profile;

  const [state, setState] = useState({
    players: [],
    deck: [],
    started: false,
    timeRemaining: null,
    turnIndex: 0,
    revealed: [],
    levelId: 1,
    theme: "wild_life",
    ownerId: null,
  });
  const [joined, setJoined] = useState(false);
  const [history, setHistory] = useState(storage.getHistory());
  const [mySocketId, setMySocketId] = useState(null);

  // Local mode state
  const [localPlayers, setLocalPlayers] = useState([
    { username: "Player1", score: 0 },
    { username: "Player2", score: 0 },
  ]);
  const [localDeck, setLocalDeck] = useState([]);
  const [localRevealed, setLocalRevealed] = useState([]);
  const [localStarted, setLocalStarted] = useState(false);
  const [localTurnIndex, setLocalTurnIndex] = useState(0);
  const localTimerRef = useRef(null);
  const [localTimeRemaining, setLocalTimeRemaining] = useState(null);

  useEffect(() => {
    socket.on("connect", () => setMySocketId(socket.id));
    function onState(s) {
      setState(s);
    }
    function onGameOver(s) {
      setState(s);
      const maxScore = Math.max(...s.players.map((p) => p.score));
      const winners = s.players
        .filter((p) => p.score === maxScore)
        .map((p) => p.username);
      const win = winners.includes(username);
      const result = {
        roomId,
        win,
        score: s.players.find((p) => p.username === username)?.score || 0,
        maxScore,
        players: s.players.map((p) => ({ u: p.username, s: p.score })),
      };
      storage.pushResult(result);
      setHistory(storage.getHistory());
      alert(
        win
          ? `🎉 You win! Score ${result.score}`
          : `Game over. Winner: ${winners.join(", ")} (max ${maxScore})`
      );

      setState((prev) => ({
        ...prev,
        started: false, // back to in-room lobby
        deck: [],
        revealed: [],
        timeRemaining: null,
      }));
    }

    socket.on("state", onState);
    socket.on("game_over", onGameOver);
    return () => {
      socket.off("state", onState);
      socket.off("game_over", onGameOver);
    };
  }, [roomId, username]);

  useEffect(() => {
    if (!joined || mode !== "remote") return;
    socket.emit("update_settings", { roomId, levelId, theme });
  }, [levelId, theme, joined, roomId, mode]);

  // Guard against refresh closing the room (user must click Exit)
  useEffect(() => {
    function beforeUnload(e) {
      if (mode === "remote" && joined && !window.__SWFR_ALLOW_UNLOAD__) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [joined, mode]);

  function join() {
    if (mode !== "remote") return;
    if (!roomId || !username) return;
    socket.emit("join_room", {
      roomId,
      username,
      levelId,
      theme,
      userId: storage.get("swfr_userId", null),
    });
    if (!storage.get("swfr_userId", null))
      storage.set("swfr_userId", crypto.randomUUID());
    setJoined(true);
  }
  function start() {
    if (mode === "remote") socket.emit("start_game", { roomId });
  }
  function flip(cardId) {
    if (mode === "remote") socket.emit("flip_card", { roomId, cardId });
  }
  function playAgain() {
    if (mode === "remote") socket.emit("play_again", { roomId });
    if (mode === "local") startLocalGame();
  }
  function exitRoom() {
    if (mode === "remote" && joined) {
      window.__SWFR_ALLOW_UNLOAD__ = true;
      socket.emit("exit_room", { roomId });
      setJoined(false);
      setState((prev) => ({ ...prev, started: false, players: [], deck: [] }));
      setTimeout(() => {
        window.__SWFR_ALLOW_UNLOAD__ = false;
      }, 0);
    }
  }

  // Local mode engine
  async function startLocalGame() {
    const pool = await loadThemePool(theme);
    const pairs = LEVELS.find((l) => l.id === levelId).pairs;
    const deck = buildDeckLocal(
      shuffleLocal([...pool]),
      Math.min(pairs, pool.length)
    );
    const players = [
      { username: localPlayers[0].username || "Player1", score: 0 },
      { username: localPlayers[1].username || "Player2", score: 0 },
    ];
    setLocalPlayers(players);
    setLocalDeck(deck);
    setLocalRevealed([]);
    setLocalTurnIndex(0);
    setLocalStarted(true);
    startLocalTurnTimer();
  }
  function startLocalTurnTimer() {
    clearTimeout(localTimerRef.current);
    const deadline = Date.now() + 20000;
    function tick() {
      const remain = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setLocalTimeRemaining(remain);
      if (remain <= 0) {
        const any = localRevealed.slice();
        if (any.length) {
          const [a, b] = any;
          setLocalDeck((prev) => {
            const nd = prev.map((c) => ({ ...c }));
            if (a != null) {
              const A = nd.find((x) => x.id === a);
              if (A && !A.matched) A.revealed = false;
            }
            if (b != null) {
              const B = nd.find((x) => x.id === b);
              if (B && !B.matched) B.revealed = false;
            }
            return nd;
          });
          setLocalRevealed([]);
        }
        setLocalTurnIndex((x) => (x + 1) % 2);
        startLocalTurnTimer();
      } else {
        localTimerRef.current = setTimeout(tick, 250);
      }
    }
    tick();
  }
  function localFlip(cardId) {
    if (!localStarted) return;
    if (localRevealed.length >= 2) return;
    setLocalDeck((prev) => {
      const nd = prev.map((c) =>
        c.id === cardId ? { ...c, revealed: true } : c
      );
      return nd;
    });
    const newRev = [...localRevealed, cardId];
    setLocalRevealed(newRev);
    if (newRev.length === 2) {
      const [aId, bId] = newRev;
      setTimeout(() => {
        setLocalDeck((prev) => {
          const A = prev.find((c) => c.id === aId);
          const B = prev.find((c) => c.id === bId);
          const match = A && B && A.pairId === B.pairId && A.lang !== B.lang;
          const nd = prev.map((c) => ({ ...c }));
          if (match) {
            nd.find((c) => c.id === aId).matched = true;
            nd.find((c) => c.id === bId).matched = true;
            const mult = levelId; // 1..4
            setLocalPlayers((p) => {
              const cp = [...p];
              cp[localTurnIndex] = {
                ...cp[localTurnIndex],
                score: cp[localTurnIndex].score + 1 * mult,
              };
              return cp;
            });
          } else {
            nd.find((c) => c.id === aId).revealed = false;
            nd.find((c) => c.id === bId).revealed = false;
          }
          return nd;
        });
        setLocalRevealed([]);
        setLocalTurnIndex((x) => (x + 1) % 2);
        startLocalTurnTimer();
      }, 600);
    }
  }
  function localPlayAgain() {
    startLocalGame();
  }

  function endLocalGame() {
    clearTimeout(localTimerRef.current);
    setLocalStarted(false);
    setLocalDeck([]);
    setLocalRevealed([]);
    setLocalTurnIndex(0);
    setLocalTimeRemaining(null);
  }

  const myTurnRemote = useMemo(
    () => !!state.players.find((p) => p.username === username && p.isTurn),
    [state.players, username]
  );
  const turnLockedRemote = !myTurnRemote || state.revealed.length >= 2;

  useEffect(() => {
    setLocalPlayers([
      { username: "Player1", score: 0 },
      { username: "Player2", score: 0 },
    ]);
  }, []);

  const ownerNote = state.ownerId
    ? mySocketId === state.ownerId
      ? "You are the room owner. Your settings are the rules."
      : "First player sets the rules (Level, Theme)."
    : "";

  return (
    <div className="max-w-7xl mx-auto p-4">
      <div className="flex items-center gap-3 mb-3">
        <label className="text-sm opacity-80">Mode</label>
        <select
          value={mode}
          onChange={(e) => profile.setMode(e.target.value)}
          className="rounded-xl bg-card/60 px-3 py-2 border border-white/10 focus:border-accent"
        >
          <option value="remote">Remote (Multiple Tabs)</option>
          <option value="local">Local (One Tab)</option>
        </select>
      </div>

      <Header
        players={
          mode === "remote"
            ? state.players
            : [
                {
                  id: "p1",
                  username: localPlayers[0].username,
                  score: localPlayers[0].score,
                  isTurn:
                    mode === "local" && localStarted && localTurnIndex === 0,
                },
                {
                  id: "p2",
                  username: localPlayers[1].username,
                  score: localPlayers[1].score,
                  isTurn:
                    mode === "local" && localStarted && localTurnIndex === 1,
                },
              ]
        }
        timeRemaining={
          mode === "remote" ? state.timeRemaining : localTimeRemaining
        }
        ownerNote={mode === "remote" ? ownerNote : null}
      />

      {mode === "remote" && !joined && (
        <LobbyRemote
          onJoin={join}
          onStart={start}
          onExit={exitRoom}
          players={state.players}
          started={state.started}
          levelId={levelId}
          setLevelId={setLevelId}
          theme={theme}
          setTheme={setTheme}
          roomId={roomId}
          setRoomId={setRoomId}
          username={username}
          setUsername={setUsername}
          ownerId={state.ownerId}
          mySocketId={mySocketId}
        />
      )}

      {mode === "local" && !localStarted && (
        <LobbyLocal
          onStart={startLocalGame}
          localNames={[localPlayers[0].username, localPlayers[1].username]}
          setLocalNames={(arr) =>
            setLocalPlayers([
              { username: arr[0], score: 0 },
              { username: arr[1], score: 0 },
            ])
          }
          levelId={levelId}
          setLevelId={setLevelId}
          theme={theme}
          setTheme={setTheme}
        />
      )}

      {mode === "remote" && joined && (
        <div className="mt-6 grid lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            {!state.started ? (
              <div className="p-6 bg-black/30 border border-white/10 rounded-2xl">
                <h3 className="text-lg font-semibold">Lobby</h3>
                <p className="opacity-80 text-sm">
                  Waiting for players. First player sets rules.
                </p>
                <button
                  onClick={start}
                  disabled={state.players.length < 2}
                  className="mt-4 px-4 py-2 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 transition disabled:opacity-40"
                >
                  Start Game (2+ players)
                </button>
              </div>
            ) : (
              <div className="p-2">
                <Grid
                  deck={state.deck}
                  onFlip={flip}
                  turnLocked={turnLockedRemote}
                />
              </div>
            )}
          </div>
          <div className="lg:col-span-1">
            <div className="p-4 bg-black/30 border border-white/10 rounded-2xl">
              <h4 className="font-semibold mb-2">Status</h4>
              <div className="text-sm">
                Room: <span className="font-mono">{roomId}</span>
              </div>
              <div className="text-sm">
                You: <span className="font-semibold">{username}</span>{" "}
                {myTurnRemote ? "— Your turn" : ""}
              </div>
              <div className="text-sm mt-1">
                Level: {state.levelId} (pairs{" "}
                {LEVELS.find((l) => l.id === state.levelId)?.pairs})
              </div>
              <div className="text-sm mt-1">Theme: {state.theme}</div>
              <div className="text-sm mt-1">
                Cards left: {state.deck.filter((c) => !c.matched).length}
              </div>
              <div className="text-xs mt-2 opacity-80">
                Only the room owner can change settings.
              </div>
              <button
                onClick={exitRoom}
                className="mt-3 w-full px-4 py-2 rounded-xl bg-red-500/20 border border-red-400 hover:bg-red-500/30 transition"
              >
                Exit Room
              </button>
            </div>
            <Footer onPlayAgain={playAgain} history={history} />
          </div>
        </div>
      )}

      {mode === "local" && localStarted && (
        <div className="mt-6 grid lg:grid-cols-4 gap-6">
          <div className="lg:col-span-3">
            <div className="p-2">
              <Grid
                deck={localDeck}
                onFlip={localFlip}
                turnLocked={localRevealed.length >= 2}
              />
            </div>
          </div>
          <div className="lg:col-span-1">
            <div className="p-4 bg-black/30 border border-white/10 rounded-2xl">
              <h4 className="font-semibold mb-2">Status (Local)</h4>
              <div className="text-sm">
                Level: {levelId} (pairs{" "}
                {LEVELS.find((l) => l.id === levelId)?.pairs})
              </div>
              <div className="text-sm">Theme: {theme}</div>
              <div className="text-sm mt-1">
                Cards left: {localDeck.filter((c) => !c.matched).length}
              </div>
              <div className="text-xs mt-2 opacity-80">
                Turns alternate even after a match. 20s timer.
              </div>
              <button
                onClick={localPlayAgain}
                className="mt-3 w-full px-4 py-2 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 transition"
              >
                Play Again
              </button>
              <div className="lg:col-span-1">
                <div className="p-4 bg-black/30 border border-white/10 rounded-2xl">
                  <h4 className="font-semibold mb-2">Status (Local)</h4>
                  <div className="text-sm">
                    Level: {levelId} (pairs{" "}
                    {LEVELS.find((l) => l.id === levelId)?.pairs})
                  </div>
                  <div className="text-sm">Theme: {theme}</div>
                  <div className="text-sm mt-1">
                    Cards left: {localDeck.filter((c) => !c.matched).length}
                  </div>
                  <div className="text-xs mt-2 opacity-80">
                    Turns alternate even after a match. 20s timer.
                  </div>
                  <button
                    onClick={localPlayAgain}
                    className="mt-3 w-full px-4 py-2 rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 transition"
                  >
                    Play Again
                  </button>
                  <button
                    onClick={endLocalGame}
                    className="mt-2 w-full px-4 py-2 rounded-xl bg-red-500/20 border border-red-400 hover:bg-red-500/30 transition"
                  >
                    Exit Local Game
                  </button>
                </div>
                <Footer onPlayAgain={localPlayAgain} history={history} />
              </div>
            </div>
            <Footer onPlayAgain={localPlayAgain} history={history} />
          </div>
        </div>
      )}
    </div>
  );
}

const container = document.getElementById("root");
window.__SWFR_ROOT__ = window.__SWFR_ROOT__ || ReactDOM.createRoot(container);
window.__SWFR_ROOT__.render(<App />);
