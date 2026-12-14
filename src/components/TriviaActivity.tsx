import { useMemo, useState } from 'react';
import { ArrowRight, Check, RotateCcw, Sparkles } from 'lucide-react';
import { TRIVIA_QUESTIONS, getDailyRotatedIndex } from '../data/content';
import { formatFreshTodayBadge, useLocalDateKey } from '../utils/dailyRotation';

interface TriviaActivityProps {
  onComplete: () => void;
}

const DAILY_TRIVIA_SLICE_SIZE = 3;

export function TriviaActivity({ onComplete }: TriviaActivityProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [setOffset, setSetOffset] = useState(0);

  const todayKey = useLocalDateKey(() => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
    setSetOffset(0);
  });

  const dailyQuestions = useMemo(() => {
    const startIdx =
      (getDailyRotatedIndex(todayKey, TRIVIA_QUESTIONS.length, 'trivia') +
        setOffset * DAILY_TRIVIA_SLICE_SIZE) %
      TRIVIA_QUESTIONS.length;
    return Array.from(
      { length: Math.min(DAILY_TRIVIA_SLICE_SIZE, TRIVIA_QUESTIONS.length) },
      (_, offset) => TRIVIA_QUESTIONS[(startIdx + offset) % TRIVIA_QUESTIONS.length],
    );
  }, [todayKey, setOffset]);

  const currentQuestion = dailyQuestions[currentIndex] ?? dailyQuestions[0];
  const hasAnswered = selectedOption !== null;
  const isCorrect = selectedOption === currentQuestion.correctIndex;

  const handleSelect = (optionIndex: number) => {
    if (hasAnswered) return;
    setSelectedOption(optionIndex);
    if (optionIndex === currentQuestion.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIndex < dailyQuestions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedOption(null);
    } else {
      setFinished(true);
      onComplete();
    }
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setSelectedOption(null);
    setScore(0);
    setFinished(false);
    setSetOffset((prev) => prev + 1);
  };

  if (finished) {
    return (
      <div className="animate-gentle-appear py-4">
        <p className="text-xs font-medium text-[#6B5E55] mb-3 tabular-nums">
          Completed · {score} of {dailyQuestions.length} answered warmly
        </p>
        <h3 className="text-2xl sm:text-3xl font-semibold text-[#2D2622] mb-3 text-balance">
          A gentle little win for your day.
        </h3>
        <p className="text-[#6B5E55] text-base leading-relaxed max-w-xl mb-8">
          Whether you guessed them all or picked up a cozy new nature fact today, your wholesome
          reward is unlocked.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={onComplete}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338] cursor-pointer"
          >
            <span>Open my reward</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Deal 3 fresh questions</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-gentle-appear">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6 text-xs text-[#6B5E55] tabular-nums">
        <span>
          Question {currentIndex + 1} of {dailyQuestions.length}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E3ECE4] border border-[#C6D8C8] text-[11px] font-semibold text-[#3A543D]">
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>{formatFreshTodayBadge(todayKey)}</span>
          </span>
          <span>Feel-Good Trivia</span>
        </span>
      </div>

      <h3 className="text-xl sm:text-2xl font-semibold text-[#2D2622] leading-snug mb-6 text-balance">
        {currentQuestion.question}
      </h3>

      <div className="grid gap-3 mb-6" role="radiogroup" aria-label={currentQuestion.question}>
        {currentQuestion.options.map((option, idx) => {
          const isSelected = selectedOption === idx;
          const isAnswer = idx === currentQuestion.correctIndex;

          let buttonStyle =
            'border-[#E4DACE] bg-[#FFFDF9] hover:border-[#7D9B82] hover:bg-[#F6F9F6] text-[#2D2622]';
          if (hasAnswered) {
            if (isAnswer) {
              buttonStyle = 'border-[#7D9B82] bg-[#E3ECE4] text-[#2D2622]';
            } else if (isSelected) {
              buttonStyle = 'border-[#D9A797] bg-[#F7E8E2] text-[#2D2622]';
            } else {
              buttonStyle = 'border-[#EAE2D7] bg-[#FAF7F2] text-[#6B5E55] opacity-75';
            }
          }

          return (
            <button
              key={option}
              type="button"
              onClick={() => handleSelect(idx)}
              disabled={hasAnswered}
              className={`w-full text-left px-5 py-4 rounded-xl border transition-all duration-150 flex items-center justify-between gap-4 min-h-[48px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A543D] ${
                hasAnswered ? 'cursor-default' : 'cursor-pointer'
              } ${buttonStyle}`}
            >
              <span className="text-sm sm:text-base font-medium leading-snug">{option}</span>
              {hasAnswered && isAnswer && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A543D] whitespace-nowrap shrink-0">
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Correct</span>
                </span>
              )}
              {hasAnswered && isSelected && !isAnswer && (
                <span className="text-xs font-medium text-[#8C3F28] whitespace-nowrap shrink-0">
                  Good guess
                </span>
              )}
            </button>
          );
        })}
      </div>

      {hasAnswered && (
        <div className="animate-gentle-appear rounded-xl bg-[#F2ECE1] border border-[#E4DACE] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <p className="text-xs font-semibold text-[#3A543D] mb-1">
              {isCorrect ? 'Spot on' : 'Sweet little fact'}
            </p>
            <p className="text-sm text-[#2D2622] leading-relaxed">{currentQuestion.funFact}</p>
          </div>
          <button
            type="button"
            onClick={handleNext}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium transition-colors duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#AC5338] cursor-pointer"
          >
            <span>
              {currentIndex < dailyQuestions.length - 1 ? 'Next question' : 'Claim reward'}
            </span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
