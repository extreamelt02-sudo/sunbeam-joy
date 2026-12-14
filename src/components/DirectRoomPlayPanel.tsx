import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, Lock, RotateCcw, Shuffle, Sparkles, Trophy } from 'lucide-react';
import { getHotTakePromptById } from '../data/tableMatchData';
import {
  DirectRoom,
  DirectRoomParticipant,
  TttMark,
  dealDirectRoomHotTake,
  evaluateTttBoard,
  formatFriendlyDirectRoomError,
  pickDirectRoomHotTake,
  playDirectRoomTttMove,
  resetDirectRoomTtt,
} from '../services/directRoomService';
import { triggerPastelConfetti } from '../utils/confetti';
import { playSfx } from '../utils/sfx';
import { DirectRoomSketchpad } from './DirectRoomSketchpad';

export type PlayTogetherTab = 'ttt' | 'hottake' | 'doodle';

interface DirectRoomPlayPanelProps {
  room: DirectRoom;
  visitorId: string;
  myDisplayLabel: string;
  activeSeats?: DirectRoomParticipant[];
  onFocusChatInput?: () => void;
  onError: (msg: string | null) => void;
}

export function DirectRoomPlayPanel({
  room,
  visitorId,
  myDisplayLabel,
  activeSeats = [],
  onFocusChatInput,
  onError,
}: DirectRoomPlayPanelProps) {
  const [activeGame, setActiveGame] = useState<PlayTogetherTab>('ttt');
  const [busyTtt, setBusyTtt] = useState(false);
  const [busyHotTake, setBusyHotTake] = useState(false);

  const isHost = visitorId === room.creatorVisitorId;
  const myMark: TttMark = isHost ? 'X' : 'O';
  const hostName = room.creatorLabel || room.creatorPet.petName || 'Host';
  const guestName = room.guestLabel || (isHost ? 'Partner' : myDisplayLabel || 'Partner');

  const boardRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const mountedStateCapturedRef = useRef(false);
  const lastSeenWinnerKeyRef = useRef('');
  const lastSeenHotTakeRevealKeyRef = useRef('');

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const boardEval = useMemo(() => evaluateTttBoard(room.tttBoard), [room.tttBoard]);
  const winningLineSet = useMemo(() => new Set(boardEval.line ?? []), [boardEval.line]);

  const matchWinner: '' | TttMark =
    room.tttHostScore >= 2 ? 'X' : room.tttGuestScore >= 2 ? 'O' : '';
  const matchOver = matchWinner !== '';
  const roundOver = room.tttWinner !== '';
  const isMyTttTurn = !matchOver && !roundOver && room.tttTurn === myMark;

  const activeHotTake = useMemo(
    () => getHotTakePromptById(room.hotTakePromptId),
    [room.hotTakePromptId],
  );
  const myHotTakeChoice = isHost ? room.hotTakeHostChoice : room.hotTakeGuestChoice;
  const partnerHotTakeChoice = isHost ? room.hotTakeGuestChoice : room.hotTakeHostChoice;
  const bothHotTakeLocked =
    room.hotTakeHostChoice !== '' && room.hotTakeGuestChoice !== '';
  const hotTakeMatched =
    bothHotTakeLocked && room.hotTakeHostChoice === room.hotTakeGuestChoice;

  // Trigger confetti + chime once on a fresh win transition (skip historical state on mount)
  useEffect(() => {
    const winKey = `${room.tttRound}:${room.tttWinner}:${room.tttHostScore}:${room.tttGuestScore}`;
    const revealKey = `${room.hotTakePromptId}:${room.hotTakeHostChoice}:${room.hotTakeGuestChoice}`;

    if (!mountedStateCapturedRef.current) {
      mountedStateCapturedRef.current = true;
      lastSeenWinnerKeyRef.current = winKey;
      lastSeenHotTakeRevealKeyRef.current = revealKey;
      return;
    }

    if (room.tttWinner && winKey !== lastSeenWinnerKeyRef.current) {
      lastSeenWinnerKeyRef.current = winKey;
      if (room.tttWinner === 'X' || room.tttWinner === 'O') {
        playSfx('stage_clear');
        const rect = boardRef.current?.getBoundingClientRect();
        if (rect) {
          triggerPastelConfetti(rect.left + rect.width * 0.5, rect.top + rect.height * 0.4);
        } else {
          triggerPastelConfetti();
        }
      } else {
        playSfx('hop');
      }
    } else if (!room.tttWinner) {
      lastSeenWinnerKeyRef.current = winKey;
    }

    if (bothHotTakeLocked && revealKey !== lastSeenHotTakeRevealKeyRef.current) {
      lastSeenHotTakeRevealKeyRef.current = revealKey;
      playSfx(hotTakeMatched ? 'stage_clear' : 'chime');
    } else if (!bothHotTakeLocked) {
      lastSeenHotTakeRevealKeyRef.current = revealKey;
    }
  }, [
    room.tttRound,
    room.tttWinner,
    room.tttHostScore,
    room.tttGuestScore,
    room.hotTakePromptId,
    room.hotTakeHostChoice,
    room.hotTakeGuestChoice,
    bothHotTakeLocked,
    hotTakeMatched,
  ]);

  const handleTttCellClick = async (cellIndex: number) => {
    if (busyTtt || !isMyTttTurn || room.tttBoard[cellIndex] !== '') return;
    onError(null);
    setBusyTtt(true);
    playSfx('hop');
    try {
      await playDirectRoomTttMove(room, { visitorId, cellIndex });
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not place your mark right now.'));
      }
    } finally {
      if (mountedRef.current) {
        setBusyTtt(false);
      }
    }
  };

  const handleTttReset = async (mode: 'next_round' | 'new_match') => {
    if (busyTtt) return;
    onError(null);
    setBusyTtt(true);
    playSfx('chime');
    try {
      await resetDirectRoomTtt(room, mode);
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not reset the board right now.'));
      }
    } finally {
      if (mountedRef.current) {
        setBusyTtt(false);
      }
    }
  };

  const handlePickHotTake = async (choice: 'a' | 'b') => {
    if (busyHotTake || bothHotTakeLocked || myHotTakeChoice === choice) return;
    onError(null);
    setBusyHotTake(true);
    playSfx('hop');
    try {
      await pickDirectRoomHotTake(room, { visitorId, choice });
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not lock in your choice right now.'));
      }
    } finally {
      if (mountedRef.current) {
        setBusyHotTake(false);
      }
    }
  };

  const handleDealHotTake = async () => {
    if (busyHotTake) return;
    onError(null);
    setBusyHotTake(true);
    playSfx('chime');
    try {
      await dealDirectRoomHotTake(room, room.hotTakePromptId);
    } catch (err) {
      if (mountedRef.current) {
        onError(formatFriendlyDirectRoomError(err, 'Could not deal a new question card.'));
      }
    } finally {
      if (mountedRef.current) {
        setBusyHotTake(false);
      }
    }
  };

  const winnerDisplayName =
    matchWinner === 'X' || room.tttWinner === 'X'
      ? `${hostName} (X)`
      : matchWinner === 'O' || room.tttWinner === 'O'
        ? `${guestName} (O)`
        : '';

  return (
    <div className="rounded-2xl border border-[#C6D8C8] bg-[#FAF7F2] p-3.5 sm:p-4 space-y-3 min-w-0 max-w-full">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0 max-w-full" role="tablist" aria-label="Room play together activities">
          <button
            type="button"
            role="tab"
            aria-selected={activeGame === 'ttt'}
            onClick={() => setActiveGame('ttt')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer max-w-full text-left ${
              activeGame === 'ttt'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
            }`}
          >
            <span aria-hidden="true">⭕</span>
            <span>Cozy Tic-Tac-Toe (Best of 3)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeGame === 'hottake'}
            onClick={() => setActiveGame('hottake')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer max-w-full text-left ${
              activeGame === 'hottake'
                ? 'bg-[#AC5338] border-[#AC5338] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
            }`}
          >
            <span aria-hidden="true">🃏</span>
            <span>Would You Rather / Hot Take</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeGame === 'doodle'}
            onClick={() => setActiveGame('doodle')}
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer max-w-full text-left ${
              activeGame === 'doodle'
                ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                : 'bg-[#FFFDF9] border-[#DFD5C6] text-[#2D2622] hover:bg-[#F2ECE1]'
            }`}
          >
            <span aria-hidden="true">🎨</span>
            <span>Shared Doodle Canvas 🎨</span>
          </button>
        </div>

        <span className="text-[11px] font-medium text-[#5C5047] min-w-0 max-w-full break-words">
          You play as {isHost ? `${hostName} (Host · X)` : `${guestName} (Guest · O)`}
        </span>
      </div>

      {activeGame === 'doodle' ? (
        <DirectRoomSketchpad
          room={room}
          visitorId={visitorId}
          myDisplayLabel={myDisplayLabel}
          activeSeats={activeSeats}
          onFocusChatInput={onFocusChatInput}
          onError={onError}
        />
      ) : activeGame === 'ttt' ? (
        <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-3.5 sm:p-4 space-y-3 min-w-0">
          {/* Scoreboard & Turn Indicator */}
          <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tabular-nums">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                  isHost
                    ? 'border-[#3A543D] bg-[#E3ECE4] text-[#29422C]'
                    : 'border-[#DFD5C6] bg-[#FAF7F2] text-[#2D2622]'
                }`}
              >
                <span className="text-[#3A543D] font-bold">X</span>
                <span className="truncate max-w-[96px]">{hostName}:</span>
                <span>{room.tttHostScore}</span>
              </span>
              <span className="text-[#6B5E55] text-[11px]">vs</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
                  !isHost
                    ? 'border-[#AC5338] bg-[#F7E8E2] text-[#8F3F28]'
                    : 'border-[#DFD5C6] bg-[#FAF7F2] text-[#2D2622]'
                }`}
              >
                <span className="text-[#AC5338] font-bold">O</span>
                <span className="truncate max-w-[96px]">{guestName}:</span>
                <span>{room.tttGuestScore}</span>
              </span>
              <span className="text-[11px] font-medium text-[#6B5E55]">
                · Round {room.tttRound}
              </span>
            </div>

            <div className="text-xs font-semibold">
              {matchOver ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E3ECE4] text-[#29422C]">
                  <Trophy className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>{winnerDisplayName} wins Best of 3!</span>
                </span>
              ) : room.tttWinner === 'draw' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#DFD5C6] text-[#5C5047]">
                  Draw — nobody loses!
                </span>
              ) : room.tttWinner ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E3ECE4] text-[#29422C]">
                  <Sparkles className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>{winnerDisplayName} wins Round {room.tttRound}!</span>
                </span>
              ) : isMyTttTurn ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E3ECE4] text-[#29422C]">
                  <span className="w-2 h-2 rounded-full bg-[#3A543D] animate-pulse" aria-hidden="true" />
                  <span>Your turn ({myMark})</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#DFD5C6] text-[#5C5047]">
                  Waiting for {room.tttTurn === 'X' ? hostName : guestName} ({room.tttTurn})
                </span>
              )}
            </div>
          </div>

          {/* 3x3 Live Synced Board + Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <div
              ref={boardRef}
              role="grid"
              aria-label="Cozy Tic-Tac-Toe 3 by 3 board"
              className="grid grid-cols-3 gap-2 w-full max-w-[240px] shrink-0"
            >
              {room.tttBoard.map((cell, idx) => {
                const row = Math.floor(idx / 3) + 1;
                const col = (idx % 3) + 1;
                const isWinningCell = winningLineSet.has(idx);
                const canClick = isMyTttTurn && cell === '' && !busyTtt;

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!canClick}
                    onClick={() => void handleTttCellClick(idx)}
                    aria-label={`Row ${row} Column ${col}: ${cell || 'empty'}`}
                    className={`aspect-square min-h-[68px] rounded-xl border-2 text-2xl font-display font-bold flex items-center justify-center transition-colors ${
                      isWinningCell
                        ? 'border-[#3A543D] bg-[#E3ECE4]'
                        : cell !== ''
                          ? 'border-[#DFD5C6] bg-[#FAF7F2]'
                          : canClick
                            ? 'border-[#DFD5C6] bg-[#FFFDF9] hover:border-[#3A543D] hover:bg-[#FAF7F2] cursor-pointer'
                            : 'border-[#EDE5D9] bg-[#FAF7F2]/60 cursor-default'
                    }`}
                  >
                    {cell === 'X' ? (
                      <span className="text-[#3A543D]">X</span>
                    ) : cell === 'O' ? (
                      <span className="text-[#AC5338]">O</span>
                    ) : (
                      <span className="sr-only">Empty</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex-1 min-w-0 space-y-2.5 text-center sm:text-left">
              <p className="text-xs text-[#5C5047] leading-relaxed">
                {matchOver
                  ? `Best of 3 complete (${room.tttHostScore}–${room.tttGuestScore}). Celebrate in chat or start a fresh match!`
                  : roundOver
                    ? 'Round complete! First player to 2 wins takes the Best of 3 crown.'
                    : `Moves sync instantly between players in this ${room.roomMode === 'group' ? '#grouproom' : '#chatroom'} link. First to 2 wins takes the match.`}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                {roundOver && !matchOver && (
                  <button
                    type="button"
                    disabled={busyTtt}
                    onClick={() => void handleTttReset('next_round')}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Play Again (Round {room.tttRound + 1})</span>
                  </button>
                )}

                {matchOver && (
                  <button
                    type="button"
                    disabled={busyTtt}
                    onClick={() => void handleTttReset('new_match')}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Play Again (New Best of 3)</span>
                  </button>
                )}

                {!matchOver && (
                  <button
                    type="button"
                    disabled={busyTtt}
                    onClick={() => void handleTttReset('new_match')}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-60 text-xs font-semibold text-[#5C5047] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset Match</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#E4DACE] bg-[#FFFDF9] p-3.5 sm:p-4 space-y-3 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#AC5338]">
                Simultaneous Secret Pick · Would You Rather / Hot Take
              </p>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#2D2622] mt-0.5 break-words">
                {activeHotTake.prompt}
              </h3>
            </div>

            <button
              type="button"
              disabled={busyHotTake}
              onClick={() => void handleDealHotTake()}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] disabled:opacity-60 text-xs font-semibold text-[#2D2622] cursor-pointer shrink-0"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Deal New Card</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(
              [
                { key: 'a' as const, badge: 'A', text: activeHotTake.optionA },
                { key: 'b' as const, badge: 'B', text: activeHotTake.optionB },
              ] as const
            ).map((opt) => {
              const isMine = myHotTakeChoice === opt.key;
              const isHostPick = bothHotTakeLocked && room.hotTakeHostChoice === opt.key;
              const isGuestPick = bothHotTakeLocked && room.hotTakeGuestChoice === opt.key;

              return (
                <button
                  key={opt.key}
                  type="button"
                  disabled={busyHotTake || bothHotTakeLocked}
                  onClick={() => void handlePickHotTake(opt.key)}
                  aria-pressed={isMine}
                  className={`text-left rounded-xl border-2 p-3 space-y-2 transition-colors min-h-[76px] ${
                    isMine
                      ? 'border-[#3A543D] bg-[#E3ECE4]/70'
                      : bothHotTakeLocked
                        ? 'border-[#E4DACE] bg-[#FAF7F2] cursor-default'
                        : 'border-[#DFD5C6] bg-[#FAF7F2] hover:border-[#AC5338] hover:bg-[#FFFDF9] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#FFFDF9] border border-[#DFD5C6] text-xs font-bold text-[#2D2622] shrink-0">
                      {opt.badge}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {isMine && !bothHotTakeLocked && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#3A543D] text-[#FFFDF9] text-[10px] font-semibold">
                          <Check className="w-3 h-3" aria-hidden="true" />
                          <span>Your pick</span>
                        </span>
                      )}
                      {isHostPick && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#3A543D] text-[#FFFDF9] text-[10px] font-semibold">
                          {hostName}
                        </span>
                      )}
                      {isGuestPick && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#AC5338] text-[#FFFDF9] text-[10px] font-semibold">
                          {guestName}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-[#2D2622] leading-snug break-words">
                    {opt.text}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Lock-in Status & Reveal Banner */}
          <div className="rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            {bothHotTakeLocked ? (
              <div className="flex flex-wrap items-center gap-2 font-semibold text-[#2D2622]">
                <Eye className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
                <span>
                  {hotTakeMatched
                    ? `Same wavelength! You and ${isHost ? guestName : hostName} both picked ${room.hotTakeHostChoice.toUpperCase()}!`
                    : `Hot Take Clash! ${hostName} picked ${room.hotTakeHostChoice.toUpperCase()} vs ${guestName} picked ${room.hotTakeGuestChoice.toUpperCase()} — debate it in chat!`}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-[#5C5047]">
                <Lock className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                <span>
                  {myHotTakeChoice && !partnerHotTakeChoice
                    ? `Locked in (${myHotTakeChoice.toUpperCase()})! Waiting for ${isHost ? guestName : hostName} to reveal both.`
                    : !myHotTakeChoice && partnerHotTakeChoice
                      ? `${isHost ? guestName : hostName} already locked in! Pick A or B to reveal both answers.`
                      : 'Pick A or B secretly — neither choice reveals until both of you lock in.'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
