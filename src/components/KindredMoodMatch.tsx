import { FormEvent, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Heart, Send, Sparkles } from 'lucide-react';
import { KINDRED_MOODS, KindredEmotionId, SEEDED_KINDRED_NOTES } from '../data/content';
import { db } from '../firebase';
import {
  MoodMatchNote,
  heartMoodMatchNote,
  postMoodMatchNote,
} from '../services/sunbeamStore';
import { assertCleanContent } from '../utils/moderation';
import { normalizeArray, safeReadStorageJson, safeWriteStorageJson } from '../utils/storage';

interface KindredMoodMatchProps {
  user: User | null;
  displayName: string;
  onSignIn: () => Promise<void>;
  onShared?: () => void;
}

const GUEST_MOOD_NOTES_KEY = 'sunbeam_guest_mood_notes_v1';

export function KindredMoodMatch({
  user,
  displayName,
  onSignIn,
  onShared,
}: KindredMoodMatchProps) {
  const [selectedMood, setSelectedMood] = useState<KindredEmotionId>('stressed');
  const [liveNotes, setLiveNotes] = useState<MoodMatchNote[]>([]);
  const [guestNotes, setGuestNotes] = useState<MoodMatchNote[]>(() =>
    safeReadStorageJson<MoodMatchNote[]>(GUEST_MOOD_NOTES_KEY, [], (raw) =>
      normalizeArray<MoodMatchNote>(raw, 20),
    ),
  );
  const [heartedIds, setHeartedIds] = useState<Set<string>>(new Set());
  const [localHearts, setLocalHearts] = useState<Record<string, number>>({});
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentNotice, setSentNotice] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'moodNotes'),
      where('status', '==', 'active'),
      limit(60),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setLiveNotes(snap.docs.map((d) => d.data() as MoodMatchNote));
      },
      (err) => console.warn('MoodMatch read notice:', err.message),
    );
    return () => unsub();
  }, []);

  const currentMoodMeta =
    KINDRED_MOODS.find((m) => m.id === selectedMood) ?? KINDRED_MOODS[0];

  const matchingNotes = useMemo(() => {
    const map = new Map<string, MoodMatchNote>();
    SEEDED_KINDRED_NOTES.forEach((s, idx) => {
      map.set(s.id, {
        id: s.id,
        authorId: 'seed_peer',
        authorName: s.authorName,
        emotion: s.emotion,
        message: s.message,
        heartsCount: s.heartsCount,
        status: 'active',
        createdAtMs: 1730000000000 - idx * 3000,
      });
    });
    guestNotes.forEach((g) => map.set(g.id, g));
    liveNotes.forEach((n) => map.set(n.id, n));

    return Array.from(map.values())
      .filter((n) => n.emotion === selectedMood)
      .sort((a, b) => b.createdAtMs - a.createdAtMs)
      .slice(0, 6);
  }, [guestNotes, liveNotes, selectedMood]);

  const handleHeart = async (note: MoodMatchNote) => {
    if (heartedIds.has(note.id)) return;
    setHeartedIds((prev) => new Set(prev).add(note.id));
    setLocalHearts((prev) => ({
      ...prev,
      [note.id]: (prev[note.id] ?? note.heartsCount) + 1,
    }));
    if (!note.id.startsWith('seed_') && !note.id.startsWith('guest_')) {
      try {
        await heartMoodMatchNote(note.id);
      } catch {
        // Optimistic update preserved
      }
    }
  };

  const handleSubmitNote = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);
    setSubmitting(true);

    try {
      assertCleanContent(noteInput, 'encouraging note');
      const cleanAuthor = (displayName || user?.displayName || 'Cozy Neighbor').trim().slice(0, 40);
      assertCleanContent(cleanAuthor, 'author name');
      const trimmed = noteInput.trim().slice(0, 200);
      if (trimmed.length < 2) {
        throw new Error('Please write a gentle note for someone feeling the same way.');
      }

      if (user?.uid && user.emailVerified) {
        await postMoodMatchNote({
          authorId: user.uid,
          authorName: cleanAuthor || 'Warm Friend',
          emotion: selectedMood,
          message: trimmed,
        });
      } else {
        const guestEntry: MoodMatchNote = {
          id: `guest_mood_${Date.now()}`,
          authorId: 'guest',
          authorName: cleanAuthor || 'Cozy Neighbor',
          emotion: selectedMood,
          message: trimmed,
          heartsCount: 0,
          status: 'active',
          createdAtMs: Date.now(),
        };
        const updated = [guestEntry, ...guestNotes].slice(0, 15);
        setGuestNotes(updated);
        safeWriteStorageJson(GUEST_MOOD_NOTES_KEY, updated);
      }

      setNoteInput('');
      setSentNotice(`Added your note to “${currentMoodMeta.label}”!`);
      onShared?.();
      window.setTimeout(() => setSentNotice(null), 3500);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to post note.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-6 rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 sm:p-7 space-y-5">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#3A543D] mb-1">
            Peer Kindred Support · Real Human Warmth
          </p>
          <h3 className="font-display text-2xl font-semibold text-[#2D2622]">
            Kindred Mood Match — How are you feeling right now?
          </h3>
        </div>

        {!user && (
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="text-xs font-semibold text-[#AC5338] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Sign in to share globally
          </button>
        )}
      </div>

      {/* Emotion Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {KINDRED_MOODS.map((mood) => {
          const isSelected = mood.id === selectedMood;
          return (
            <button
              key={mood.id}
              type="button"
              onClick={() => setSelectedMood(mood.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'bg-[#2D2622] border-[#2D2622] text-[#FFFDF9]'
                  : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622] hover:bg-[#F2ECE1]'
              }`}
            >
              <span>{mood.emoji}</span>
              <span>{mood.label}</span>
            </button>
          );
        })}
      </div>

      {/* Grounding Prompt Banner */}
      <div
        className="rounded-xl p-4 border text-sm text-[#2D2622] flex items-start gap-2.5"
        style={{ backgroundColor: currentMoodMeta.cardBg, borderColor: currentMoodMeta.borderHex }}
      >
        <Sparkles className="w-4 h-4 text-[#3A543D] mt-0.5 shrink-0" aria-hidden="true" />
        <p className="leading-relaxed">{currentMoodMeta.gentlePrompt}</p>
      </div>

      {/* Matched Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {matchingNotes.map((note) => {
          const hearted = heartedIds.has(note.id);
          const count = localHearts[note.id] ?? note.heartsCount;
          return (
            <div
              key={note.id}
              className="rounded-2xl bg-[#FAF7F2] border border-[#E4DACE] p-4 flex flex-col justify-between gap-3"
            >
              <p className="text-xs sm:text-sm text-[#2D2622] leading-relaxed break-words">
                “{note.message}”
              </p>
              <div className="pt-2 border-t border-[#EAE2D7] flex items-center justify-between gap-2 text-xs">
                <span className="text-[#6B5E55] truncate">— {note.authorName}</span>
                <button
                  type="button"
                  onClick={() => void handleHeart(note)}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium cursor-pointer tabular-nums shrink-0 ${
                    hearted
                      ? 'bg-[#F7E8E2] border-[#D9A797] text-[#AC5338]'
                      : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55] hover:text-[#AC5338]'
                  }`}
                >
                  <Heart className="w-3 h-3" aria-hidden="true" />
                  <span>{count}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Share Note Form */}
      <form onSubmit={handleSubmitNote} className="pt-2 flex flex-col sm:flex-row gap-2.5">
        <input
          type="text"
          maxLength={200}
          value={noteInput}
          onChange={(e) => {
            setNoteInput(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          placeholder={`Leave an uplifting note for anyone feeling ${currentMoodMeta.label.toLowerCase()}...`}
          className="flex-1 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-4 py-2.5 text-sm text-[#2D2622] placeholder:text-[#8E8177]"
        />
        <button
          type="submit"
          disabled={submitting || !noteInput.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap shrink-0"
        >
          <Send className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{submitting ? 'Sharing...' : 'Send Encouragement'}</span>
        </button>
      </form>

      {errorMsg && (
        <p className="text-xs font-medium text-[#AC5338]" role="alert">
          {errorMsg}
        </p>
      )}
      {sentNotice && (
        <p className="text-xs font-medium text-[#3A543D]" aria-live="polite">
          {sentNotice}
        </p>
      )}
    </div>
  );
}
