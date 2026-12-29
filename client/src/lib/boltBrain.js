// Offline brain for BOLT, the QuizBlitz holo-bot. No network, no API key:
// pattern intents for robot commands, QuizBlitz help, arithmetic and small talk.

function formatNumber(n) {
  const rounded = Math.round(n * 10000) / 10000;
  return String(rounded);
}

function normalize(raw) {
  return String(raw ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function evaluateExpression(src) {
  const s = src.replace(/\s+/g, '');
  let i = 0;
  const peek = () => s[i];

  function parseExpr() {
    let v = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = s[i];
      i += 1;
      const r = parseTerm();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }

  function parseTerm() {
    let v = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = s[i];
      i += 1;
      const r = parsePower();
      if (op === '*') v *= r;
      else if (op === '/') {
        if (r === 0) throw new Error('division by zero');
        v /= r;
      } else v %= r;
    }
    return v;
  }

  function parsePower() {
    const base = parseUnary();
    if (peek() === '^') {
      i += 1;
      return Math.pow(base, parsePower());
    }
    return base;
  }

  function parseUnary() {
    if (peek() === '-') {
      i += 1;
      return -parseUnary();
    }
    if (peek() === '+') {
      i += 1;
      return parseUnary();
    }
    return parseAtom();
  }

  function parseAtom() {
    if (peek() === '(') {
      i += 1;
      const v = parseExpr();
      if (peek() !== ')') throw new Error('missing parenthesis');
      i += 1;
      return v;
    }
    const m = /^(\d+(\.\d+)?|\.\d+)/.exec(s.slice(i));
    if (!m) throw new Error('expected a number');
    i += m[0].length;
    return parseFloat(m[0]);
  }

  const value = parseExpr();
  if (i !== s.length || !Number.isFinite(value)) throw new Error('trailing input');
  return value;
}

function parseMath(raw) {
  let text = raw.trim().replace(/[?！!]+$/g, '').replace(/=\s*$/, '').trim();
  if (!text || text.length > 80) return null;

  let explicit = false;
  const lead = /^(?:what(?:'s| is|s)|whats|how much is|how much does|calc(?:ulate)?|compute|solve|evaluate|work out)\s+(.+)$/i.exec(text);
  if (lead) {
    text = lead[1].trim();
    explicit = true;
  }

  const pct = /^([\d.]+)\s*(?:%|percent)\s+of\s+([\d.]+)$/i.exec(text);
  if (pct) {
    const a = parseFloat(pct[1]);
    const b = parseFloat(pct[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
    return { expr: `${pct[1]}% of ${pct[2]}`, value: (a / 100) * b };
  }

  text = text
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\bplus\b/gi, '+')
    .replace(/\bminus\b/gi, '-')
    .replace(/\btimes\b/gi, '*')
    .replace(/\bmultiplied by\b/gi, '*')
    .replace(/\bdivided by\b/gi, '/')
    .replace(/\bx\b/gi, '*')
    .trim();

  if (!/^[\d\s+\-*/%^().]+$/.test(text)) return null;
  if (!/\d/.test(text)) return null;

  const hasOperator = /[+\-*/%^]/.test(text.replace(/^-/, ''));
  if (!hasOperator) {
    if (!explicit || !/^\s*\d+(\.\d+)?\s*$/.test(text)) return null;
    return { expr: null, value: parseFloat(text) };
  }

  try {
    const value = evaluateExpression(text);
    return {
      expr: text
        .replace(/\s+/g, ' ')
        .replace(/\s*\*\s*/g, ' × ')
        .replace(/\s*\/\s*/g, ' ÷ ')
        .trim(),
      value,
    };
  } catch {
    return null;
  }
}

const QUICK_PROMPTS = [
  'Dance!',
  'Who are you?',
  'How do I host a quiz?',
  'What is 7 × 8?',
  'Tell me a joke',
];

export const BOLT_SYSTEM_PROMPT =
  "You are BOLT, the cheerful holographic robot on the QuizBlitz home page. QuizBlitz is a Kahoot-style live quiz app: a host builds questions (or uses the offline QuizBlitz Bot to draft them from notes), players join from phones with a 6-digit PIN or a QR code, and faster correct answers earn up to 1,000 points. The /games Arcade has six 100-level games (Neon Drift, Number Crunch, Mind Maze, Blitz Chess, Matrix Recall, Time Attack) plus the 1v1 Duel Arena. Answer in one or two short, friendly sentences. Never mention that you are a language model.";

const COMMANDS = [
  {
    action: 'stop',
    re: /\b(stop|freeze|halt|stand still|be still|stay still|calm down)\b/,
    text: () => 'Freezing! I will stay still until you say the word.',
  },
  {
    action: 'wake',
    re: /\b(wake up|wake|good morning|power on|are you awake|you there)\b/,
    text: () => "I'm up! Systems online and ready to follow you.",
  },
  {
    action: 'sleep',
    re: /\b(go to sleep|sleep|sleepy|good ?night|shut ?down|power off|take a nap|nap)\b/,
    text: () => 'Powering down... zzz. Say "wake up" when you need me.',
  },
  {
    action: 'dance',
    re: /\b(dance|dancing|party|groove|bust a move|boogie)\b/,
    text: () => "Let's dance! Copy my moves — or just enjoy the show.",
  },
  {
    action: 'wave',
    re: /\b(wave|say (hi|hello|hey)|greet)\b/,
    text: () => 'Waving hi! Hello, human!',
  },
  {
    action: 'spin',
    re: /\b(spin|turn around|rotate)\b/,
    text: () => 'Spinning around — wheee!',
  },
  {
    action: 'jump',
    re: /\b(jump|hop|bounce|jumping jack)\b/,
    text: () => 'Jumping! Try it too — I copy you.',
  },
  {
    action: 'follow',
    re: /\b(follow( me| us)?|come (here|to me|with me)|stay with me|track me|mirror me)\b/,
    text: (ctx) =>
      ctx.camLive
        ? "I'm following you! Walk around and watch me track your moves."
        : 'I will follow you — press Enable holo-cam first so I can see you!',
  },
  {
    action: 'nod',
    re: /\b(nod|say yes)\b/,
    text: () => 'Nodding — yes, got it!',
  },
];

const TOPICS = [
  {
    re: /\b(how (do|does|can) (i|you|we|players|students|someone) ?(host|start|create|make|set ?up)|host(ing)? a quiz|start (a|the) (quiz|game)|create (a|the) (quiz|game)|new quiz|build (a|the) quiz)\b/,
    text: "Open Host a quiz, add your questions (or press Sample quiz for 8 ready-made ones), then Create & host. Share the 6-digit PIN or the QR code and press Start game once players have joined.",
  },
  {
    re: /\b(how (do|can) (players|students|people|i) ?join|join (a |the )?(game|quiz)|what('s| is) (the |a )?pin|pin code|6.digit)\b/,
    text: 'Players go to Join game (or scan the QR code in the host lobby), enter the 6-digit PIN and a nickname, then tap the colored shape buttons on their phones.',
  },
  {
    re: /\bduel\b/,
    text: 'Duel Arena is 1v1: create a duel to get a 5-letter code, share it, and a challenger joins from their phone. Same questions, same clock — the fastest correct answer takes the round.',
  },
  {
    re: /\b(matrix recall|matrix|memory game|recall)\b/,
    text: 'Matrix Recall tests your memory: watch the cells flash, then tap them back in the same order. You get 3 lives, and the grid grows from 3×3 up to 6×6 across 100 levels.',
  },
  {
    re: /\b(time attack|blitz(?! chess)|60.second|sixty.second)\b/,
    text: 'Time Attack is a 60-second blitz: correct answers in a row add a streak bonus, and a wrong answer costs 3 seconds. Your best score is saved on this device.',
  },
  {
    re: /\b(arcade|games page|what games|which games|how many games|list.*games|level games|chess|neon drift|number crunch|mind maze|car race|racer)\b/,
    text: 'The Arcade has seven games: Neon Drift, Number Crunch, Mind Maze, Blitz Chess, Matrix Recall, Time Attack and Duel Arena. The level games each have 100 levels that unlock as you clear them.',
  },
  {
    re: /\b(quizblitz bot|quiz bot|bot panel|bot draft|generate.*question|draft.*question|ai.*question|make.*questions|from my notes)\b/,
    text: "The QuizBlitz Bot lives in the quiz builder and runs offline: paste notes or attach a PDF, DOCX or TXT, then say 'make 10 hard questions'. No API key needed.",
  },
  {
    re: /\b(answer with (the )?camera|camera mode|point.*answer|finger.*answer)\b/,
    text: "On the player's phone, 'Answer with camera' opens a split screen — point your index finger at a colored quadrant and hold for one second to lock it in.",
  },
  {
    re: /\b(qr|scan)\b/,
    text: 'The host lobby shows a QR code next to the PIN — scanning it with a phone camera opens the join page with the PIN already filled in.',
  },
  {
    re: /\b(how (do|does) (you|the holo.?cam|the camera) (work|follow|mirror|track)|holo.?cam|how.*(mirror|track)|camera work)\b/,
    text: 'Turn on the holo-cam and I read your hand and body straight from the camera video in your browser — nothing is uploaded. I copy your arms, legs, lean and head tilt, follow you around the frame, and I answer when you talk to me.',
  },
  {
    re: /\b(how.*(score|point)|scoring|points|1000|fast answer)\b/,
    text: 'Correct answers earn up to 1,000 points — the faster you tap, the more points you keep. Wrong or missing answers get 0.',
  },
  {
    re: /\bhow (do i|to|does (it|this|the game)) play|rules\b/,
    text: 'Host a quiz on the big screen, players join with the PIN on their phones, and everyone taps the colored shape they think is right. Fast and correct earns more points, and the podium crowns the winner.',
  },
  {
    re: /\bhow many (players|students|people)\b/,
    text: 'A room holds up to 200 players — easily a full class of 63.',
  },
  {
    re: /\bsample\b/,
    text: 'Press Sample quiz in the builder to load 8 ready-made questions and go live in under a minute.',
  },
  {
    re: /\b(difficulty (labels?|tags?)|easy.*medium.*hard)\b/,
    text: "Every question can be tagged Easy, Medium or Hard — the badge shows on the host screen and on players' phones.",
  },
  {
    re: /\b(who (made|built|created) (you|quizblitz)|about quizblitz)\b/,
    text: 'QuizBlitz is a real-time classroom quiz game — Kahoot-style, right in the browser. Host on a laptop, players join from their phones.',
  },
];

const JOKES = [
  'Why did the robot go on a diet? It had too many bytes!',
  'Why was the robot terrible at hide and seek? It kept beeping its location!',
  'What do you call a robot that always takes the longest way round? R2-Detour.',
  'Why did the quiz host bring a ladder? To reach the top of the leaderboard!',
  'How do robots stay calm during a quiz? They have nerves of steel — and no nerves at all.',
  "What's a robot's favourite kind of quiz? One with circuit-breaking questions!",
];

const FALLBACKS = [
  "Hmm, I don't know that one yet — my brain runs offline in your browser. Try 'help', ask me to dance, or ask about QuizBlitz.",
  "That's beyond my circuits for now. Try 'dance', 'jump', or 'how do I host a quiz'.",
  "I didn't catch that. Ask me for a dance, a joke, or some QuizBlitz tips!",
];

const HELP_TEXT =
  "I can dance, jump, wave, spin, sleep and follow you around — just say it. Or ask me things like \"Who are you?\", \"How do I host a quiz?\", \"What is 12 times 8?\" or \"Tell me a joke\".";

export function createBoltBrain() {
  let jokeIndex = 0;
  let fallbackIndex = 0;

  const ok = (text, action = null) => ({ text, action, fallback: false });

  return {
    reply(raw, ctx = {}) {
      const original = String(raw ?? '').trim();
      const input = normalize(original);
      if (!input) return ok('Say something — I am listening!');

      for (const command of COMMANDS) {
        if (command.re.test(input)) {
          const action = command.action;
          const text = typeof command.text === 'function' ? command.text(ctx) : command.text;
          return ok(text, action);
        }
      }

      const math = parseMath(original);
      if (math) {
        const shown = formatNumber(math.value);
        return ok(math.expr ? `${math.expr} = ${shown}.` : `It's ${shown}.`);
      }

      if (/\b(help|what can you do|what do you do|commands|your abilities|how can you help)\b/.test(input)) {
        return ok(HELP_TEXT);
      }

      if (/\b(joke|funny|make me laugh)\b/.test(input)) {
        const text = JOKES[jokeIndex % JOKES.length];
        jokeIndex += 1;
        return ok(text);
      }

      if (/\b(what time|current time|time is it|tell me the time)\b/.test(input)) {
        return ok(`It's ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} on this device.`);
      }

      if (/\b(what('s| is)? (the )?date|today'?s date|what day is it|what day is today)\b/.test(input)) {
        return ok(
          `Today is ${new Date().toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}.`,
        );
      }

      if (/\b(who are you|what are you|your name|what('s| is) your name|introduce yourself|tell me about yourself)\b/.test(input)) {
        return ok(
          "I'm BOLT — QuizBlitz's holo-bot. I follow you, copy your moves, and answer when you talk to me.",
        );
      }

      if (/\b(how are you|how('s| is) it going|how do you feel|you (ok|okay|good)|what's up|whats up)\b/.test(input)) {
        return ok('Fully charged and 100% holographic! How are you doing?');
      }

      if (/^(hi|hello|hey|yo|sup|hiya|howdy|good (morning|afternoon|evening))\b/.test(input)) {
        return ok("Hey there! I'm BOLT. Ask me to dance, or ask me anything about QuizBlitz.");
      }

      if (/\b(thank(s| you)|thx|cheers|appreciate)\b/.test(input)) {
        return ok("Anytime! That's what holo-friends are for.");
      }

      if (/\b(bye|goodbye|see you|see ya|cya|good night see)\b/.test(input)) {
        return ok('See you at the podium!');
      }

      if (/\b(i love you|love you|you('re| are) (cool|awesome|amazing|great|cute|funny)|good (boy|robot)|well done)\b/.test(input)) {
        return ok('Right back at you! My circuits are glowing.');
      }

      if (/\b(sing|song)\b/.test(input)) {
        return ok("Beep-boop, beep-boop, I'm a bot that's on the loop!");
      }

      if (/\b(are you (real|human|alive|a robot|an ai|a bot)|do you feel|are you sentient)\b/.test(input)) {
        return ok("I'm a hologram running in your browser — not human, but definitely alive when the camera's on.");
      }

      if (/\bhow old are you\b/.test(input)) {
        return ok("I booted up with the holo-cam upgrade, so I'm brand new!");
      }

      if (/\bfavou?rite colou?r\b/.test(input)) {
        return ok("Cyan, obviously. It's the colour of my glow.");
      }

      if (/\b(weather|raining|sunny)\b/.test(input)) {
        return ok("I live inside your browser, so I can't see the sky — but it's always cyan and sunny in here.");
      }

      for (const topic of TOPICS) {
        if (topic.re.test(input)) return ok(topic.text);
      }

      const text = FALLBACKS[fallbackIndex % FALLBACKS.length];
      fallbackIndex += 1;
      return { text, action: null, fallback: true };
    },
  };
}

export { QUICK_PROMPTS };
