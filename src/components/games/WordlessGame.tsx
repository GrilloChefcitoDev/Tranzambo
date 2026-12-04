import { useCallback, useEffect, useState } from 'react';
import { Delete, RotateCcw } from 'lucide-react';
import { ambientAudio } from '../../utils/ambientMusic';

const WORDS_5 = [
  'TRAZO', 'RITMO', 'PLUMA', 'PIANO', 'MURAL', 'ARENA', 'FUEGO', 'SELVA',
  'CARTA', 'CORAL', 'BRISA', 'CANTO', 'DANZA', 'GLOBO', 'HORNO', 'JUEGO',
  'LIBRO', 'MAGIA', 'NORTE', 'OPERA', 'PAPEL', 'QUESO', 'RELOJ', 'SILLA',
  'TINTA', 'VERSO', 'VUELO', 'ZORRO', 'CLAVE', 'DISCO', 'FAROL', 'GENIO',
  'LLAVE', 'MARCO', 'NIEVE', 'PERLA', 'ROBLE', 'SALTO', 'TORRE', 'BARCO',
  'MUSEO', 'POEMA', 'MUNDO', 'TECLA', 'PISTA', 'CAMPO', 'FLORA', 'FAUNA',
  'LENTE', 'METAL', 'NOCHE', 'PULSO', 'RADIO', 'SABOR', 'TRAMA', 'VALLE',
  'BRUMA', 'ATLAS', 'LINCE', 'VERDE', 'CRUCE', 'FONDO', 'DRAMA', 'TIMON',
];

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', 'Ñ'],
  ['ENVIAR', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'BORRAR'],
];

type LetterState = 'correct' | 'present' | 'absent' | 'empty';

function evaluateGuess(guess: string, target: string): LetterState[] {
  const result: LetterState[] = Array(5).fill('absent');
  const targetChars = target.split('');
  const used = Array(5).fill(false);

  for (let i = 0; i < 5; i++) {
    if (guess[i] === targetChars[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const foundIdx = targetChars.findIndex((ch, idx) => !used[idx] && ch === guess[i]);
    if (foundIdx !== -1) {
      result[i] = 'present';
      used[foundIdx] = true;
    }
  }

  return result;
}

export function WordlessGame() {
  const [target, setTarget] = useState(() => WORDS_5[Math.floor(Math.random() * WORDS_5.length)]);
  const [guesses, setGuesses] = useState<string[]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing');
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState('');

  const handleKeyInput = useCallback(
    (key: string) => {
      if (status !== 'playing') return;
      setFeedback('');

      if (key === 'BORRAR' || key === 'BACKSPACE') {
        setCurrentGuess((prev) => prev.slice(0, -1));
        return;
      }

      if (key === 'ENVIAR' || key === 'ENTER') {
        if (currentGuess.length !== 5) {
          setFeedback('Completa las 5 letras antes de enviar.');
          return;
        }
        const nextGuesses = [...guesses, currentGuess];
        setGuesses(nextGuesses);
        setCurrentGuess('');
        ambientAudio.playMoveClick();

        if (currentGuess === target) {
          setStatus('won');
          setStreak((s) => s + 1);
          ambientAudio.playVictoryChime();
        } else if (nextGuesses.length >= 6) {
          setStatus('lost');
          setStreak(0);
        }
        return;
      }

      if (/^[A-ZÑ]$/.test(key) && currentGuess.length < 5) {
        setCurrentGuess((prev) => prev + key);
      }
    },
    [currentGuess, guesses, status, target]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      // Ignore if typing inside an input/textarea elsewhere
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key === 'Enter') {
        handleKeyInput('ENTER');
      } else if (e.key === 'Backspace') {
        handleKeyInput('BACKSPACE');
      } else {
        const upper = e.key.toUpperCase();
        if (/^[A-ZÑ]$/.test(upper)) {
          handleKeyInput(upper);
        }
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyInput]);

  function startNewWord() {
    const next = WORDS_5[Math.floor(Math.random() * WORDS_5.length)];
    setTarget(next);
    setGuesses([]);
    setCurrentGuess('');
    setStatus('playing');
    setFeedback('');
  }

  // Track best known state per keyboard letter
  const keyStates = new Map<string, LetterState>();
  const rank: Record<LetterState, number> = { empty: 0, absent: 1, present: 2, correct: 3 };
  guesses.forEach((g) => {
    const states = evaluateGuess(g, target);
    g.split('').forEach((ch, idx) => {
      const prev = keyStates.get(ch) ?? 'empty';
      if (rank[states[idx]] > rank[prev]) {
        keyStates.set(ch, states[idx]);
      }
    });
  });

  return (
    <div className="max-w-lg mx-auto flex flex-col items-center">
      <div className="w-full flex items-center justify-between gap-4 mb-5">
        <div className="text-sm text-slate-600 dark:text-[#A8B3CF]">
          Racha actual: <span className="font-mono-tabular font-bold text-slate-950 dark:text-[#EFF3FB]">{streak}</span>
        </div>
        <button
          type="button"
          onClick={startNewWord}
          className="px-3.5 py-1.5 bg-slate-950 dark:bg-[#2541B2] hover:bg-slate-800 dark:hover:bg-[#3150CC] text-white text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Nueva palabra
        </button>
      </div>

      {/* 6x5 Board */}
      <div className="grid grid-rows-6 gap-2 mb-5">
        {Array.from({ length: 6 }).map((_, rowIdx) => {
          const isSubmitted = rowIdx < guesses.length;
          const isCurrent = rowIdx === guesses.length;
          const word = isSubmitted ? guesses[rowIdx] : isCurrent ? currentGuess : '';
          const states = isSubmitted ? evaluateGuess(word, target) : null;

          return (
            <div key={rowIdx} className="grid grid-cols-5 gap-2">
              {Array.from({ length: 5 }).map((__, colIdx) => {
                const letter = word[colIdx] ?? '';
                const state = states ? states[colIdx] : 'empty';

                let cellStyle = 'bg-white dark:bg-[#0E1424] border-slate-200 dark:border-[#2A3554] text-slate-900 dark:text-[#EFF3FB]';
                if (state === 'correct') {
                  cellStyle = 'bg-emerald-600 border-emerald-600 text-white';
                } else if (state === 'present') {
                  cellStyle = 'bg-amber-400 border-amber-500 text-slate-950';
                } else if (state === 'absent') {
                  cellStyle = 'bg-slate-600 dark:bg-slate-700 border-slate-600 dark:border-slate-700 text-white';
                } else if (letter) {
                  cellStyle = 'bg-white dark:bg-[#13192B] border-slate-900 dark:border-[#849DFF] text-slate-950 dark:text-white';
                }

                return (
                  <div
                    key={colIdx}
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 flex flex-col items-center justify-center font-display text-xl sm:text-2xl font-bold select-none transition-colors ${cellStyle}`}
                  >
                    <span>{letter}</span>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Non-hue legend */}
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-[#A8B3CF] mb-4">
        <span>Verde: letra y sitio exactos</span>
        <span aria-hidden="true">·</span>
        <span>Ámbar: letra en otro sitio</span>
        <span aria-hidden="true">·</span>
        <span>Gris: no está</span>
      </div>

      {feedback && <p className="text-sm font-medium text-[#E84E3C] dark:text-[#FF7868] mb-3">{feedback}</p>}

      {status === 'won' && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
          ¡Adivinaste la palabra {target} en {guesses.length} intentos!
        </div>
      )}

      {status === 'lost' && (
        <div className="mb-4 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-sm font-semibold text-rose-800 dark:text-rose-200">
          Se acabaron los intentos. La palabra era {target}.
        </div>
      )}

      {/* On-screen Keyboard */}
      <div className="w-full space-y-1.5">
        {KEYBOARD_ROWS.map((row, rIdx) => (
          <div key={rIdx} className="flex justify-center gap-1 sm:gap-1.5">
            {row.map((key) => {
              const st = keyStates.get(key) ?? 'empty';
              let bg = 'bg-slate-200 dark:bg-[#242F4D] text-slate-900 dark:text-[#EFF3FB] hover:bg-slate-300 dark:hover:bg-[#314069]';
              if (st === 'correct') bg = 'bg-emerald-600 text-white';
              else if (st === 'present') bg = 'bg-amber-400 text-slate-950';
              else if (st === 'absent') bg = 'bg-slate-600 dark:bg-slate-800 text-white';

              const isWide = key === 'ENVIAR' || key === 'BORRAR';

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeyInput(key)}
                  className={`${
                    isWide ? 'px-2.5 sm:px-3.5 text-xs' : 'flex-1 max-w-[38px] text-sm'
                  } h-11 rounded-lg font-semibold transition-colors flex items-center justify-center cursor-pointer select-none ${bg}`}
                >
                  {key === 'BORRAR' ? <Delete className="w-4 h-4" /> : key}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
