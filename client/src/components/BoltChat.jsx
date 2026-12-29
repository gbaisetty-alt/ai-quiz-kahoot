import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react';
import Button from './Button.jsx';
import { BOLT_SYSTEM_PROMPT, QUICK_PROMPTS, createBoltBrain } from '../lib/boltBrain.js';

const SpeechRecognitionCtor =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// Optional on-device boost: browsers with the built-in Prompt API (Chrome/Edge with the
// model already on the device) answer open-ended questions too. No key, no network.
async function createLocalSession() {
  const api = globalThis.LanguageModel ?? globalThis.ai?.languageModel;
  if (!api || typeof api.create !== 'function') return null;
  try {
    if (typeof api.availability === 'function') {
      if ((await api.availability()) !== 'available') return null;
    } else if (typeof api.capabilities === 'function') {
      const caps = await api.capabilities();
      if (!caps || (caps.available !== 'readily' && caps.available !== true)) return null;
    }
    return await api.create({
      initialPrompts: [{ role: 'system', content: BOLT_SYSTEM_PROMPT }],
    });
  } catch {
    return null;
  }
}

export default function BoltChat({ camLive = false, onReply }) {
  const brainRef = useRef(null);
  if (!brainRef.current) brainRef.current = createBoltBrain();
  const sessionRef = useRef(undefined);
  const recogRef = useRef(null);
  const logRef = useRef(null);
  const camLiveRef = useRef(camLive);
  camLiveRef.current = camLive;
  const voiceOutRef = useRef(true);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [voiceOut, setVoiceOut] = useState(true);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState('');

  const push = (who, text) =>
    setMessages((prev) => [
      ...prev.slice(-39),
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, who, text },
    ]);

  const speak = (text) => {
    if (!voiceOutRef.current || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'en-US';
      utterance.rate = 1.05;
      utterance.pitch = 1.15;
      window.speechSynthesis.speak(utterance);
    } catch {
      /* speech not available */
    }
  };

  const getSession = async () => {
    if (sessionRef.current !== undefined) return sessionRef.current;
    sessionRef.current = null;
    const session = await createLocalSession();
    sessionRef.current = session;
    return session;
  };

  const send = async (raw) => {
    const text = String(raw ?? '').trim();
    if (!text) return;
    setNotice('');
    push('you', text);
    setInput('');

    const res = brainRef.current.reply(text, { camLive: camLiveRef.current });
    let replyText = res.text;
    if (res.fallback) {
      const session = await getSession();
      if (session) {
        setThinking(true);
        try {
          const out = await withTimeout(session.prompt(text), 9000);
          const clean = String(out ?? '').trim();
          if (clean) replyText = clean;
        } catch {
          sessionRef.current = null;
          try {
            session.destroy?.();
          } catch {
            /* ignore */
          }
        } finally {
          setThinking(false);
        }
      }
    }
    push('bolt', replyText);
    onReply?.({ text: replyText, action: res.action });
    speak(replyText);
  };

  const toggleVoice = () => {
    setVoiceOut((previous) => {
      const next = !previous;
      voiceOutRef.current = next;
      if (!next) window.speechSynthesis?.cancel();
      return next;
    });
  };

  const toggleMic = () => {
    setNotice('');
    if (!SpeechRecognitionCtor) {
      setNotice('Voice input needs Chrome or Edge — type your message instead.');
      return;
    }
    if (listening) {
      recogRef.current?.stop();
      return;
    }
    try {
      const recog = new SpeechRecognitionCtor();
      recog.lang = 'en-US';
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) send(transcript);
      };
      recog.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setNotice('Microphone access was blocked. Allow it in your browser, then try the mic again.');
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setNotice('Voice input hiccup — try the mic again or type your message.');
        }
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      recog.start();
      setListening(true);
    } catch {
      setListening(false);
      setNotice('Voice input is not available right now — type your message instead.');
    }
  };

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, thinking]);

  useEffect(
    () => () => {
      try {
        recogRef.current?.abort?.();
      } catch {
        /* ignore */
      }
      window.speechSynthesis?.cancel();
      try {
        sessionRef.current?.destroy?.();
      } catch {
        /* ignore */
      }
    },
    [],
  );

  return (
    <div className="glass mt-4 rounded-3xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200/80">
          <MessageCircle className="h-3.5 w-3.5" /> Talk to BOLT
        </p>
        <button
          type="button"
          onClick={toggleVoice}
          aria-pressed={voiceOut}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] ring-1 ring-inset transition ${
            voiceOut
              ? 'bg-cyan-300/15 text-cyan-100 ring-cyan-300/30 hover:bg-cyan-300/25'
              : 'bg-white/5 text-white/45 ring-white/15 hover:bg-white/10 hover:text-white/70'
          }`}
        >
          {voiceOut ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
          Voice {voiceOut ? 'on' : 'off'}
        </button>
      </div>

      {messages.length === 0 ? (
        <div className="mt-3">
          <p className="text-xs leading-relaxed text-white/50">
            No camera needed — BOLT listens right here. Try a command, or ask about QuizBlitz.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => send(prompt)}
                className="rounded-full bg-white/[0.07] px-3 py-1.5 text-xs font-semibold text-white/70 ring-1 ring-inset ring-white/10 transition hover:bg-white/15 hover:text-white"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          ref={logRef}
          aria-live="polite"
          className="mt-3 flex max-h-52 flex-col gap-2 overflow-y-auto pr-1"
        >
          {messages.map((item) => (
            <div key={item.id} className={`flex ${item.who === 'you' ? 'justify-end' : 'justify-start'}`}>
              <span
                className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed sm:text-sm ${
                  item.who === 'you'
                    ? 'bg-accent/20 text-white ring-1 ring-inset ring-accent/30'
                    : 'bg-white/[0.07] text-white/80 ring-1 ring-inset ring-white/10'
                }`}
              >
                {item.text}
              </span>
            </div>
          ))}
          {thinking && <p className="text-xs text-cyan-200/60">BOLT is thinking…</p>}
        </div>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          send(input);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value.slice(0, 240))}
          placeholder="Say hi, ask for a dance, or ask how to host…"
          aria-label="Message BOLT"
          autoComplete="off"
          className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="button"
          onClick={toggleMic}
          aria-label={listening ? 'Stop listening' : 'Talk to BOLT with your voice'}
          aria-pressed={listening}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ring-1 ring-inset transition ${
            listening
              ? 'animate-pulse bg-rose-400/25 text-rose-200 ring-rose-300/40'
              : 'bg-white/10 text-white/70 ring-white/15 hover:bg-white/15 hover:text-white'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <Button type="submit" size="sm" aria-label="Send message" className="h-10 shrink-0 px-3.5">
          <Send className="h-4 w-4" />
        </Button>
      </form>

      {(listening || notice) && (
        <p
          role={notice ? 'alert' : 'status'}
          className={`mt-2 text-xs ${notice ? 'text-[#ffb3c1]' : 'text-cyan-200/70'}`}
        >
          {notice || 'Listening… speak now.'}
        </p>
      )}
      <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">
        Runs in your browser · no account, no API key
      </p>
    </div>
  );
}
