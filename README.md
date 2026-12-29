# QuizBlitz

A real-time, multiplayer live quiz game inspired by Kahoot. The host runs the game on a laptop or projector; players join from their phones with a 6-digit PIN and tap colored shapes to answer.

## Features

- Landing page with **Host a Quiz** and **Join a Game** flows
- Quiz builder: title, unlimited questions (up to 50), 4 answers each, correct answer, per-question timer (presets or any custom value from 10–60s)
- **QuizBlitz Bot** (offline, no account, no API key): a chat panel in the quiz builder. Paste notes or attach up to 3 files (PDF, DOCX, TXT, MD, CSV, JSON; 8 MB each — extracted in the browser, nothing is uploaded), then command it in plain language: `make 10 hard questions`, `add 5 easy`, `replace with 8`, `summarize this`, `clear`, `help`. Choose **Add** to append to the questions you already wrote or **Replace** to swap them in. Questions are built from your own material as fill-in-the-blank, definition, true/false, and which-is-which items with four options each
- **The QuizBlitz Arcade** (`/games`): browser games with **100 levels each** and difficulty that rises with every level, plus timed competition modes (duels, blitz). Progress (unlocked levels + best score per level) is saved on the device. **Neon Drift** (car racing — dodge traffic, faster and denser each level, swerving cars from level 25, oncoming traffic from 50, two-way lanes from 75; drag or arrow keys), **Number Crunch** (math — 5 questions per level, 3 lives, from single-digit addition up to two-digit products, powers and remainders), **Mind Maze** (reasoning — number/letter series, odd-one-out, code words, analogies), **Blitz Chess** (play White against an AI that gets deeper and less blunder-prone each level, from Beginner to Grandmaster), **Matrix Recall** (memory — flash sequences on a grid, recall them in order; 100 levels from 3-cell sequences up to 12), **Time Attack** (60-second blitz — answer as many questions as you can, streak bonuses, personal best saved locally), **Duel Arena** (1v1 head-to-head — same questions, same clock, fastest correct answer wins the round; share a 5-letter code)
- **Difficulty labels**: every question can be tagged **Easy**, **Medium**, or **Hard** in the editor. Bot-drafted questions arrive pre-labelled, and the badge is shown on the host screen and on players' phones while the question is live
- **Holo-cam hand tracking**: the landing page has an optional webcam demo that draws a glowing wireframe twin of your hand (MediaPipe HandLandmarker, up to two hands × 21 points). It only starts when you press the button, and video never leaves the browser — no server, no uploads
- **BOLT the holo-bot — follows you and copies your whole body**: a robot drawn next to the camera feed (MediaPipe PoseLandmarker, on-device). BOLT glides around the panel to stay with you as you move, mirrors both arms (raised, out to the side, hanging down), leg kicks, torso leans and head tilt, looks where your head points, raises its arms, hops and kicks with the original hand gestures, blinks when you pinch, and dances on its own when nobody is in frame. The preview is mirrored, so BOLT's left/right always matches yours on screen
- **Talk to BOLT — understands and responds** (offline, no account, no API key): a chat panel under the camera feed where you can type or use your voice mic and hear spoken replies (toggleable). Try `dance`, `jump`, `spin`, `wave`, `sleep`, `wake`, `stop`, `follow me`, `tell me a joke`, `who are you?`, `what is 12 × 8?`, `15% of 80`, `how do I host a quiz?`, `what is Matrix Recall?` — commands move the robot, questions get answers about QuizBlitz and small talk. The brain is a local keyword/math engine in the browser; on supported Chrome builds with the built-in LanguageModel available it can also answer free-form questions on-device, otherwise it falls back gracefully. Voice output uses the browser's speech synthesis; voice input uses the browser's SpeechRecognition where available
- **QR join**: the host lobby shows a scannable QR code next to the PIN. Pointing a phone camera at it opens the player page with the PIN already filled in — no typing
- **Answer by pointing (camera mode)**: on the player's phone, "Answer with camera" opens a full-screen mirrored preview split into the four answer quadrants. Point your index finger at the quadrant you want and hold for one second — the answer locks in and is submitted, just like tapping the shape. Runs on-device with MediaPipe; video is never uploaded
- Pick-your-avatar join screen with a Wizarding-world set (wizard, witch, owl, serpent, lion, unicorn, dragon…) and animal favorites — avatars appear in the lobby, scoreboards, and podium
- Built-in sample quiz so you can play immediately
- Host lobby with a random 6-digit PIN, live-updating player list, copyable PIN and join link, and a scan-to-join QR code
- Live gameplay: countdown synchronized to the server clock every 30s (immune to device clock drift), answer-count tracking, early reveal when everyone answers
- Kahoot-style scoring: up to 1,000 points per correct answer based on response speed
- Answer reveal with a live bar chart of choices; per-player "Correct!" / "Wrong!" and points
- Top-5 leaderboard between questions and an animated 1st/2nd/3rd podium with confetti
- Mobile-first player UI (four large colored shape buttons, no answer text)
- Graceful disconnects: players are marked offline and keep their score; host has a 25s reconnect window; host can end the game cleanly
- Player refresh/reconnect support (session is restored automatically)

## Tech stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS v4, Framer Motion, Lucide icons, React Router |
| Real-time server | Node.js, Express, Socket.IO |
| State | Server-authoritative game rooms in memory (no database required) |

## Requirements

- Node.js 20 or newer
- npm 10 or newer
- All devices on the same network (for phone play)

## Run locally

```bash
npm install
npm run dev
```

- Client (Vite): http://localhost:5173
- Real-time server: http://localhost:3001

`npm run dev` runs both processes together with `concurrently`. The Vite dev server is exposed on your LAN (`host: true`), and the client automatically connects to the Socket.IO server on port 3001 of the same hostname.

### Production-style run

```bash
npm run build   # builds the React app into ./dist
npm start       # Express serves ./dist and Socket.IO on port 3001
```

Open http://localhost:3001.

### Play with phones

1. Start the app with `npm run dev` (or build + `npm start`).
2. Find your computer's LAN IP (e.g. `192.168.1.20`). On Windows: `ipconfig`.
3. Open the host on your laptop: `http://localhost:5173` (dev) or `http://localhost:3001` (prod).
4. Players open `http://192.168.1.20:5173/join` (dev) or `http://192.168.1.20:3001/join` (prod) and enter the PIN.
5. If phones cannot connect, allow Node.js through your firewall / keep both devices on the same Wi-Fi.

The host lobby also shows the exact join URL to copy.

## Deploy publicly (anyone can join)

GitHub Pages only serves static files, so it cannot host the Socket.IO server. Deploy the whole app as one Node service instead — the Express server serves the built React app and the real-time server on the same URL, which is what makes cross-device play work.

### Render (free tier, WebSockets supported)

The repo includes [render.yaml](render.yaml), so Render configures everything automatically.

1. Push this repo to GitHub.
2. Sign in at [render.com](https://render.com) and choose **New → Blueprint**.
3. Pick this repository. Render reads `render.yaml`, runs `npm ci && npm run build`, and starts `npm start`.
4. When the deploy finishes, open the `https://<service>.onrender.com` URL. That is the permanent host URL — share it with players.

Free instances sleep after ~15 minutes of inactivity and take 30–60 seconds to wake, so open the host page a minute before a game. Everything else (PIN join, live timers, scoring, leaderboard, podium) works the same as locally.

One-click shortcut after the repo exists:

```
https://render.com/deploy?repo=https://github.com/gbaisetty-alt/quiznyt
```

Alternative hosts that support Node + WebSockets: Railway, Fly.io, Heroku. Any of them just needs `npm run build` and `npm start`.

## QuizBlitz Bot (offline quiz generation)

The **QuizBlitz Bot** panel in the quiz builder drafts questions from your own material without any account, API key, or internet call — everything runs in the browser.

1. Pick **Add** or **Replace** in the panel header. Add keeps the questions you already wrote and appends new ones; Replace swaps everything. Add is the default.
2. Paste your notes into the message box, or press the paperclip to attach up to 3 source files (PDF, DOCX, TXT, MD, CSV, JSON; 8 MB each). File text is extracted in the browser — files are never uploaded. Scanned PDFs with no selectable text and PowerPoint files are not supported (export slides to PDF first).
3. Tell the bot what to do, for example:
   - `make 10 hard questions` (also `easy` / `medium`, any count up to 50)
   - `add 5 easy` — remembers your pasted/attached notes for follow-up commands
   - `replace with 8` — replaces the quiz with fresh questions from the material
   - `summarize this` — short offline summary: word/sentence count, key topics, key points
   - `clear` — empties the quiz, `help` — lists commands
4. Review and edit the drafted questions on the right; they are normal editor rows with difficulty badges.

The bot writes questions from the sentences in your material: fill-in-the-blank (cloze) items, "What is …?" definition items, true/false items, and which-is-which items, each with four options and one correct answer. If the material is too short it will say so and ask for more. A quiz JSON reply can still be pasted straight into the chat to import it.

PDF and DOCX text extraction runs entirely in the browser (`pdfjs-dist` and `mammoth`, loaded on demand).

### Optional: OpenAI key (server endpoint only)

The server still exposes `POST /api/ai/quiz` for programmatic use, but the app's UI no longer calls it and the bot never needs it. To use it, add `OPENAI_API_KEY` (and optionally `OPENAI_MODEL`, default `gpt-4o-mini`) to your host environment. A ChatGPT Plus subscription does **not** include API access — the key needs its own billing. The endpoint is rate-limited to 5 requests per IP per 10 minutes and caps questions at 15.

## Arcade — seven games, 100 levels each (plus timed competitions)

Open **Games** from the landing page (or go to `/games`). Each level-based game has 100 levels; level 1 is open and clearing a level unlocks the next. The level grid shows cleared (gold), unlocked, and locked levels, plus your best score per level. **Reset progress** clears saved progress for that game. Progress lives in `localStorage` under `quizblitz:game:<id>`, per device and per browser — nothing is sent to the server. Timed competitions (duels, blitz) run live against other players or the clock.

| Game | How it plays | Difficulty ramp |
| --- | --- | --- |
| **Neon Drift** (car racing) | Steer with the left/right arrow keys, A/D, hold pads, or drag anywhere on the track. 3 lanes, 3 lives, reach the distance target to clear. | Target distance +95 m, scroll speed +5, spawn interval shrinks and traffic speeds up every level; swerving cars from level 25, oncoming traffic from 50, two-way lanes from 75 |
| **Number Crunch** (math) | 5 questions per level, 3 lives, numpad or keyboard entry. 100 points per correct answer; lives left add a 50-point bonus each. | 10 bands of 10 levels: single-digit addition → subtraction & teen addition → times tables & 2-digit sums → division & 2-digit × 1-digit → order of operations → percentages, negatives & missing numbers → simple equations & squares → multi-step & factors → both-sides equations & ratios → two-digit products, powers & remainders |
| **Mind Maze** (reasoning) | 5 multiple-choice puzzles per level, 3 lives: number series, letter series, odd one out, Caesar code words, and analogies. | Larger steps, harder sequences (second-order, interleaved, Fibonacci, cubes), primes/powers/squares tricks, and wider numeric ranges at higher levels |
| **Blitz Chess** | You play White against an AI. Tap a piece to see its legal moves (dots = move, ring = capture); promotion is automatic to queen. Checkmate wins the level; stalemate is a draw. | AI search depth 1 → 4 plies, thinking budget 60 → 1200 ms, blunder chance 55% → 0%, from Beginner to Grandmaster |
| **Matrix Recall** (memory) | Watch a sequence of cells flash on a grid, then tap them in the same order. 3 lives per level; a wrong tap loses a life and replays the sequence. | Sequence length 3 → 12 across 100 levels; grid grows from 3×3 to 6×6; flash speed tightens every 10 levels |
| **Time Attack** (blitz) | 60 seconds on the clock. Answer as many quiz questions as you can; each correct answer in a row adds a streak bonus (+10% per consecutive correct, capped at +100%). Wrong answers cost 3 seconds. Personal best is saved locally. | Question pool scales with time; streak bonuses reward speed and accuracy |
| **Duel Arena** (1v1) | Create a duel to get a 5-letter code, share it, and a challenger joins from their phone. Same questions, same clock — fastest correct answer wins the round (speed points = round(1000 × remaining / total)). Match has a 3-minute clock; rounds advance automatically. | Duel questions are built from your quiz material (1–20 questions, 4 options each, timer 5–60s per question). Rematch available after the duel ends. |

Each level is generated deterministically from the level number, so a level is always the same puzzle for everyone. Score formulas: race `level × 100 + lives × 50`, math/reasoning `100 per correct answer + lives × 50`, chess `level × 100`, matrix recall `sequence length × 100 + lives × 50`, time attack `correct answers × 100 + streak bonus`, duel `speed points per correct answer (max 1000)`.

## How to play

1. **Host a Quiz** → build questions or press **Sample quiz** to load the 8-question starter pack.
2. Press **Create & host**. You'll get a 6-digit PIN.
3. Players open `/join`, enter the PIN and a nickname.
4. Press **Start game** once at least one player has joined.
5. Players tap a colored shape on their phone. Faster correct answers earn more points.
6. After each question the host reviews the answer chart, shows the Top 5, then advances.
7. Final animated podium crowns the winner. The host can start a new quiz or end the room.

### Scoring

```js
points = correct ? Math.round(1000 * (timeRemaining / totalTime)) : 0
```

`timeRemaining` is computed on the server from the question deadline, so the clock cannot be gamed from the client. Disconnected or unanswered players receive 0 for that question.

## Project structure

```
.
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx, App.jsx, index.css
│       ├── components/         # Brand, Shape, TimerRing, Confetti, LeaderboardList, Button, HandHolo, HoloRobot, BoltChat, Hologram
│       ├── games/              # CarRace, ChessGame, MathGame, ReasoningGame, MatrixRecall, TimeAttack, DuelGame
│       ├── lib/                # socket client, answer palette, quizBot, boltBrain, mathLevels, reasoningLevels, chessEngine, gameProgress, file text extraction
│       └── pages/              # Landing, CreateQuiz, Join, HostGame, PlayerGame, Games
├── server/
│   ├── index.js                # Express + Socket.IO game engine (rooms, timers, scoring)
│   └── sampleQuiz.js
├── render.yaml                 # zero-config Render deployment blueprint
└── package.json
```

## Socket.IO events

| Direction | Event | Purpose |
| --- | --- | --- |
| host → server | `host:create`, `host:rejoin`, `host:start`, `host:next`, `host:continue`, `host:end`, `host:leave` | Create/restore a room and drive the game loop |
| player → server | `player:join`, `player:rejoin`, `player:answer`, `player:leave` | Join, reconnect, answer a question, leave |
| duel → server | `duel:create`, `duel:join`, `duel:answer`, `duel:rematch`, `duel:leave`, `duel:rejoin` | Create/join a 1v1 duel, answer, rematch, leave, rejoin after refresh |
| any client → server | `time:sync` | Returns the server clock so every device's countdown agrees |
| server → room | `room:players`, `game:question`, `game:answerCount`, `game:reveal`, `game:leaderboard`, `game:podium`, `game:closed`, `game:hostAway`, `game:hostBack` | Broadcast authoritative state |
| server → duel | `duel:state`, `duel:reveal`, `duel:end` | Broadcast duel question, round results, and final outcome |

The server validates quiz payloads (1–50 questions, exactly 4 non-empty answers, one correct index, timer clamped to 10–60s), sanitizes nicknames/text, and enforces a 200-player room cap.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3001` | Socket.IO/Express server port |
| `VITE_SERVER_URL` | dev: `http://<current-host>:3001`, prod: same origin | Override the client's server URL if the API is hosted elsewhere |
| `OPENAI_API_KEY` | — | Optional; only used by the server's `/api/ai/quiz` endpoint. The in-app QuizBlitz Bot never needs it |
| `OPENAI_MODEL` | `gpt-4o-mini` | OpenAI model used by the optional `/api/ai/quiz` endpoint |

## Notes

- Rooms are in memory; restarting the server clears all games.
- A host refresh is recoverable (host token is kept per PIN in `localStorage`); if the host does not return within 25 seconds, the room closes and players are notified.
- Players keep their session in `sessionStorage` and are automatically re-seated after a refresh or network blip.
