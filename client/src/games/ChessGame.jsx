import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Crown, RotateCcw, Trophy } from 'lucide-react';
import Button from '../components/Button.jsx';
import {
  chessStrength,
  chooseAiMove,
  initialState,
  inCheck,
  legalMoves,
  makeMove,
  statusOf,
} from '../lib/chessEngine.js';

const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const LIGHT = '#dbe4ee';
const DARK = '#54789f';

export default function ChessGame({ level, onClear, onNext, onExit }) {
  const [state, setState] = useState(() => initialState());
  const [selected, setSelected] = useState(null);
  const [targets, setTargets] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [aiThinking, setAiThinking] = useState(false);
  const [result, setResult] = useState(null);
  const clearedRef = useRef(false);
  const aiTimer = useRef(null);

  const reset = () => {
    clearTimeout(aiTimer.current);
    clearedRef.current = false;
    setState(initialState());
    setSelected(null);
    setTargets([]);
    setLastMove(null);
    setAiThinking(false);
    setResult(null);
  };

  useEffect(() => {
    reset();
    return () => clearTimeout(aiTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  useEffect(() => {
    if (result || state.turn !== 'b') return undefined;
    setAiThinking(true);
    aiTimer.current = setTimeout(() => {
      const move = chooseAiMove(state, level);
      setAiThinking(false);
      if (!move) return;
      const next = makeMove(state, move);
      setLastMove(move);
      setState(next);
      const st = statusOf(next);
      if (st === 'checkmate') setResult('lose');
      else if (st === 'stalemate') setResult('draw');
    }, 280);
    return () => {
      clearTimeout(aiTimer.current);
    };
  }, [state, result, level]);

  const targetMap = useMemo(() => new Map(targets.map((move) => [move.to, move])), [targets]);

  function playerMove(move) {
    const next = makeMove(state, move);
    setLastMove(move);
    setSelected(null);
    setTargets([]);
    setState(next);
    const st = statusOf(next);
    if (st === 'checkmate') {
      setResult('win');
      if (!clearedRef.current) {
        clearedRef.current = true;
        onClear?.(level * 100);
      }
    } else if (st === 'stalemate') {
      setResult('draw');
    }
  }

  function onSquare(idx) {
    if (result || aiThinking || state.turn !== 'w') return;
    const piece = state.board[idx];
    const isWhitePiece = piece !== ' ' && piece === piece.toUpperCase();
    if (selected !== null) {
      const move = targetMap.get(idx);
      if (move) {
        playerMove(move);
        return;
      }
      if (isWhitePiece) {
        setSelected(idx);
        setTargets(legalMoves(state, 'w').filter((m) => m.from === idx));
      } else {
        setSelected(null);
        setTargets([]);
      }
      return;
    }
    if (isWhitePiece) {
      setSelected(idx);
      setTargets(legalMoves(state, 'w').filter((m) => m.from === idx));
    }
  }

  const whiteInCheck = !result && inCheck(state, 'w');
  const statusText = result
    ? result === 'win'
      ? 'Checkmate — you win!'
      : result === 'lose'
        ? 'Checkmate — the AI wins this one.'
        : 'Stalemate — it\u2019s a draw.'
    : aiThinking || state.turn === 'b'
      ? 'AI is thinking…'
      : whiteInCheck
        ? 'Check! Defend your king.'
        : 'Your move — you are White.';

  const cells = [];
  for (let idx = 0; idx < 64; idx += 1) {
    const r = idx >> 3;
    const c = idx & 7;
    const piece = state.board[idx];
    const dark = (r + c) % 2 === 1;
    const isWhite = piece !== ' ' && piece === piece.toUpperCase();
    const isSelected = selected === idx;
    const isTarget = targetMap.has(idx);
    const isLast = lastMove && (lastMove.from === idx || lastMove.to === idx);
    const isKingInCheck = whiteInCheck && piece === 'K';
    cells.push(
      <button
        key={idx}
        type="button"
        onClick={() => onSquare(idx)}
        aria-label={`${'abcdefgh'[c]}${8 - r}${piece !== ' ' ? ` ${piece}` : ''}`}
        className="relative grid aspect-square select-none place-items-center focus:outline-none"
        style={{ backgroundColor: dark ? DARK : LIGHT }}
      >
        {isLast && <span className="absolute inset-0 bg-accent/30" aria-hidden="true" />}
        {isSelected && (
          <span className="absolute inset-0 bg-cyan-300/45 ring-4 ring-inset ring-cyan-200" aria-hidden="true" />
        )}
        {isKingInCheck && (
          <span className="absolute inset-0 bg-red-500/45 ring-4 ring-inset ring-red-400" aria-hidden="true" />
        )}
        {piece !== ' ' && (
          <span
            className="relative z-[1] leading-none"
            style={{
              fontSize: 'clamp(1.55rem, 5.4vw, 2.9rem)',
              color: isWhite ? '#ffffff' : '#0e1424',
              textShadow: isWhite
                ? '0 1px 2px rgba(8,12,28,0.75), 0 0 6px rgba(8,12,28,0.35)'
                : '0 1px 1px rgba(255,255,255,0.25)',
            }}
          >
            {GLYPH[piece.toUpperCase()]}
          </span>
        )}
        {isTarget && targetMap.get(idx).captured === '' && (
          <span className="absolute z-[2] h-[26%] w-[26%] rounded-full bg-black/35" aria-hidden="true" />
        )}
        {isTarget && targetMap.get(idx).captured !== '' && (
          <span
            className="absolute inset-[6%] z-[2] rounded-full ring-[5px] ring-inset ring-black/40"
            aria-hidden="true"
          />
        )}
      </button>,
    );
  }

  return (
    <div className="glass relative overflow-hidden rounded-3xl p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-1.5 text-sm font-semibold text-white/80 ring-1 ring-inset ring-white/10">
          <Crown className="h-4 w-4 text-[#ff8fa3]" />
          AI · {chessStrength(level)}
        </div>
        <p
          role="status"
          className={`rounded-full px-3 py-1.5 text-xs font-bold sm:text-sm ${
            result === 'win'
              ? 'bg-answer-green/20 text-[#9ef0b8]'
              : whiteInCheck
                ? 'bg-answer-red/20 text-[#ffb3c1]'
                : 'bg-white/10 text-white/70'
          }`}
        >
          {statusText}
        </p>
        <div className="flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-1.5 text-sm font-semibold text-white/80 ring-1 ring-inset ring-white/10">
          You · White
        </div>
      </div>

      <div className="relative mx-auto mt-3 w-full max-w-[540px]">
        <div className="grid grid-cols-8 overflow-hidden rounded-2xl shadow-2xl ring-1 ring-inset ring-white/20">
          {cells}
        </div>

        {result && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-brand-night/90 px-6 text-center backdrop-blur-sm">
            <span
              className={`grid h-16 w-16 place-items-center rounded-2xl ${
                result === 'win' ? 'bg-accent/20 text-accent' : 'bg-answer-red/20 text-[#ffb3c1]'
              }`}
            >
              {result === 'win' ? <Trophy className="h-8 w-8" /> : <Crown className="h-8 w-8" />}
            </span>
            <h3 className="font-display text-2xl font-extrabold">
              {result === 'win'
                ? `Level ${level} cleared — checkmate!`
                : result === 'lose'
                  ? 'Checkmate — the AI got you'
                  : 'Stalemate — a draw'}
            </h3>
            <p className="text-sm text-white/60">
              {result === 'win'
                ? `You beat the ${chessStrength(level)} AI for ${level * 100} points.`
                : 'Study the board and take another shot.'}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              {result === 'win' && onNext && (
                <Button onClick={onNext}>
                  Next level <ArrowRight className="h-4 w-4" />
                </Button>
              )}
              <Button variant={result === 'win' ? 'glass' : 'primary'} onClick={reset}>
                <RotateCcw className="h-4 w-4" /> Try again
              </Button>
              <Button variant="outline" onClick={onExit}>
                Levels
              </Button>
            </div>
          </div>
        )}
      </div>

      <p className="mt-3 text-center text-xs text-white/40">
        Tap one of your pieces, then tap a highlighted square to move. Pawns reaching the last rank
        become queens.
      </p>
    </div>
  );
}
