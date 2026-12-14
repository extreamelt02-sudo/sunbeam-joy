import { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Copy, Download, Droplets, ExternalLink, Flame, ShieldCheck, X } from 'lucide-react';
import { buildSunbeamShareUrl, getSunbeamHostLabel } from '../data/content';
import {
  SanctuaryStudioState,
  fetchStudyFuelTargetFromFirestore,
  readLocalStudyFuelTarget,
  saveStudyFuelTargetToFirestore,
  writeLocalStudyFuelTarget,
} from '../services/sunbeamStore';
import { PetGrowthStage } from '../services/sunbeamStore';
import {
  STUDY_FUEL_ACTIVITY_OPTIONS,
  STUDY_FUEL_PACE_OPTIONS,
  StudyFuelActivityLevel,
  StudyFuelGoalPace,
  StudyFuelProfile,
  StudyFuelSavedRecord,
  StudyFuelSex,
  StudyFuelUnitSystem,
  clampStudyFuelProfile,
  cmToFeetInches,
  computeStudyFuelEstimate,
  createDefaultStudyFuelProfile,
  feetInchesToCm,
  kgToLbs,
  lbsToKg,
  renderStudyFuelCardCanvas,
} from '../utils/studyFuelEstimator';
import { getDateKey } from '../services/sunbeamStore';
import { playSfx } from '../utils/sfx';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  revokeAllTrackedBlobUrls,
} from '../utils/studyAndLyricCards';

interface StudyFuelEstimatorCardProps {
  user: User | null;
  studio: SanctuaryStudioState;
  petGrowthStage: PetGrowthStage;
  studyGoal: string;
  checkInsCount: number;
}

export function StudyFuelEstimatorCard({
  user,
  studio,
  petGrowthStage,
  studyGoal,
  checkInsCount,
}: StudyFuelEstimatorCardProps) {
  const [profile, setProfile] = useState<StudyFuelProfile>(() => {
    const local = readLocalStudyFuelTarget();
    return local ? clampStudyFuelProfile(local) : createDefaultStudyFuelProfile();
  });
  const [savedRecord, setSavedRecord] = useState<StudyFuelSavedRecord | null>(() =>
    readLocalStudyFuelTarget(),
  );
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showCardModal, setShowCardModal] = useState(false);
  const [copiedShareText, setCopiedShareText] = useState(false);
  const [copyImgState, setCopyImgState] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgCopyTimerRef = useRef<number | null>(null);
  const textCopyTimerRef = useRef<number | null>(null);

  // Sync saved target from Firestore on sign-in
  useEffect(() => {
    if (!user?.uid) return undefined;
    let cancelled = false;
    fetchStudyFuelTargetFromFirestore(user.uid)
      .then((remote) => {
        if (cancelled || !remote) return;
        const clamped = clampStudyFuelProfile(remote);
        setProfile(clamped);
        setSavedRecord(remote);
        writeLocalStudyFuelTarget(remote);
      })
      .catch(() => {
        // Keep localStorage copy silently if offline
      });
    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const estimate = useMemo(() => computeStudyFuelEstimate(profile), [profile]);
  const isUnder18 = profile.age < 18;
  const isAdultUnlocked = profile.adultConfirmed && profile.age >= 18;

  const { feet, inches } = useMemo(() => cmToFeetInches(profile.heightCm), [profile.heightCm]);
  const weightLbs = useMemo(() => kgToLbs(profile.weightKg), [profile.weightKg]);

  const activePaceMeta =
    STUDY_FUEL_PACE_OPTIONS.find((p) => p.id === profile.goalPace) ?? STUDY_FUEL_PACE_OPTIONS[0];
  const activeActivityMeta =
    STUDY_FUEL_ACTIVITY_OPTIONS.find((a) => a.id === profile.activityLevel) ??
    STUDY_FUEL_ACTIVITY_OPTIONS[1];

  const studyScheduleLabel = `${activeActivityMeta.label} · ${checkInsCount} study check-ins`;

  useEffect(() => {
    return () => {
      if (imgCopyTimerRef.current !== null) {
        window.clearTimeout(imgCopyTimerRef.current);
        imgCopyTimerRef.current = null;
      }
      if (textCopyTimerRef.current !== null) {
        window.clearTimeout(textCopyTimerRef.current);
        textCopyTimerRef.current = null;
      }
      revokeAllTrackedBlobUrls();
    };
  }, []);

  // Render Share My Study Fuel Card PNG whenever preview modal is open & release on close/unmount
  useEffect(() => {
    if (!showCardModal || !estimate || !cardCanvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = cardCanvasRef.current;
    setCopyImgState('idle');
    renderStudyFuelCardCanvas(canvas, {
      petName: studio.petName,
      species: studio.species,
      primaryColor: studio.primaryColor,
      secondaryColor: studio.secondaryColor,
      pattern: studio.pattern,
      accessory: studio.accessory,
      growthStage: petGrowthStage,
      studyGoal,
      studyScheduleLabel,
      paceLabel: activePaceMeta.label,
      estimate,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [
    showCardModal,
    estimate,
    studio.petName,
    studio.species,
    studio.primaryColor,
    studio.secondaryColor,
    studio.pattern,
    studio.accessory,
    petGrowthStage,
    studyGoal,
    studyScheduleLabel,
    activePaceMeta.label,
  ]);

  const updateProfile = (patch: Partial<StudyFuelProfile>) => {
    setSaveFeedback(null);
    setSaveError(null);
    setProfile((prev) => {
      const next = { ...prev, ...patch };
      if (typeof patch.age === 'number' && patch.age < 18) {
        next.adultConfirmed = false;
      }
      return next;
    });
  };

  const handleSaveTarget = async () => {
    if (!estimate || !isAdultUnlocked || saving) return;
    setSaving(true);
    setSaveFeedback(null);
    setSaveError(null);

    const record: StudyFuelSavedRecord = {
      ...clampStudyFuelProfile(profile),
      tdeeKcal: estimate.tdeeKcal,
      targetKcal: estimate.targetKcal,
      proteinGrams: estimate.proteinGrams,
      carbsGrams: estimate.carbsGrams,
      fatsGrams: estimate.fatsGrams,
      waterMl: estimate.waterMl,
      savedAtMs: Date.now(),
    };

    writeLocalStudyFuelTarget(record);
    setSavedRecord(record);

    try {
      if (user?.uid) {
        await saveStudyFuelTargetToFirestore(user.uid, record);
        setSaveFeedback('Saved to My Space & synced across your account.');
      } else {
        setSaveFeedback('Saved to My Space on this browser (sign in anytime to cloud sync).');
      }
      playSfx('chime');
    } catch {
      setSaveError('Saved locally on this browser, though cloud sync is paused right now.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadFuelCard = async () => {
    if (!estimate) return;
    const offscreen = cardCanvasRef.current ? null : document.createElement('canvas');
    const targetCanvas = cardCanvasRef.current ?? offscreen;
    if (!targetCanvas) return;
    try {
      renderStudyFuelCardCanvas(targetCanvas, {
        petName: studio.petName,
        species: studio.species,
        primaryColor: studio.primaryColor,
        secondaryColor: studio.secondaryColor,
        pattern: studio.pattern,
        accessory: studio.accessory,
        growthStage: petGrowthStage,
        studyGoal,
        studyScheduleLabel,
        paceLabel: activePaceMeta.label,
        estimate,
      });
      const ok = await downloadCanvasAsPng(
        targetCanvas,
        `sunbeam-study-fuel-${getDateKey()}.png`,
      );
      if (ok) playSfx('chime');
    } finally {
      if (offscreen) releaseCanvasMemory(offscreen);
    }
  };

  const handleCopyFuelImage = async () => {
    if (!cardCanvasRef.current) return;
    const result = await copyCanvasPngToClipboard(cardCanvasRef.current);
    setCopyImgState(result);
    if (result === 'copied') playSfx('chime');
    if (imgCopyTimerRef.current !== null) {
      window.clearTimeout(imgCopyTimerRef.current);
    }
    imgCopyTimerRef.current = window.setTimeout(() => {
      setCopyImgState('idle');
      imgCopyTimerRef.current = null;
    }, 3200);
  };

  const fuelShareUrl = buildSunbeamShareUrl('/?tab=myspace&tool=fuel');
  const fuelShareText = estimate
    ? `Planned my study-day fuel beside ${studio.petName || 'Pippa'} on Sunbeam: ${estimate.targetKcal.toLocaleString()} kcal · ${estimate.waterLitersLabel} water (${estimate.proteinGrams}g protein) ☕☀️ #studytwt #vibecheck ${fuelShareUrl}`
    : `Planning my calm study-day energy & hydration on Sunbeam ☕☀️ #studytwt #vibecheck ${fuelShareUrl}`;
  const fuelTweetHref = buildTwitterIntentUrl(fuelShareText);

  const handleCopyShareText = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(fuelShareText);
      }
      setCopiedShareText(true);
      playSfx('chime');
      if (textCopyTimerRef.current !== null) {
        window.clearTimeout(textCopyTimerRef.current);
      }
      textCopyTimerRef.current = window.setTimeout(() => {
        setCopiedShareText(false);
        textCopyTimerRef.current = null;
      }, 2400);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <section
      id="daily-energy-fuel-card"
      aria-labelledby="daily-energy-fuel-heading"
      className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-5 sm:p-6 space-y-4 shadow-xs scroll-mt-24"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[#3A543D] mb-0.5">
            Adults 18+ · Mifflin-St Jeor &amp; Hydration Planner
          </p>
          <h3
            id="daily-energy-fuel-heading"
            className="font-display text-lg sm:text-xl font-semibold text-[#2D2622] text-balance"
          >
            Daily Energy &amp; Hydration
          </h3>
        </div>

        {savedRecord && isAdultUnlocked && (
          <span className="text-[11px] font-medium text-[#3A543D] tabular-nums">
            Saved · {savedRecord.targetKcal.toLocaleString()} kcal · {(savedRecord.waterMl / 1000).toFixed(1)} L
          </span>
        )}
      </div>

      {/* 18+ Adult Guard */}
      <div className="rounded-xl bg-[#FAF7F2] border border-[#E4DACE] p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-[#3A543D] shrink-0" aria-hidden="true" />
            <label htmlFor="fuel-age-input" className="text-xs font-semibold text-[#2D2622]">
              Age (18+ required):
            </label>
            <input
              id="fuel-age-input"
              type="number"
              min={13}
              max={99}
              value={profile.age}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  updateProfile({ age: Math.max(13, Math.min(99, Math.round(val))) });
                }
              }}
              className="w-16 min-h-[40px] rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-2.5 py-1.5 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-[#2D2622] cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={profile.adultConfirmed}
              disabled={isUnder18}
              onChange={(e) => updateProfile({ adultConfirmed: e.target.checked })}
              className="w-4 h-4 rounded border-[#C6B9A8] accent-[#3A543D] cursor-pointer"
            />
            <span className="font-medium">I confirm I am 18 or older</span>
          </label>
        </div>

        {isUnder18 ? (
          <p className="text-xs text-[#AC5338] leading-relaxed">
            This estimator uses adult Mifflin-St Jeor equations and is locked under age 18. If you are under 18, please focus on balanced meals and hydration with a parent, guardian, or clinician rather than calorie targets.
          </p>
        ) : !profile.adultConfirmed ? (
          <p className="text-xs text-[#6B5E55] leading-relaxed">
            Confirm you are 18+ above to estimate your steady study-day energy, macro balance, and daily water target.
          </p>
        ) : null}
      </div>

      {/* Estimator Inputs & Results (strictly gated behind 18+ confirmation) */}
      {isAdultUnlocked && estimate && (
        <div className="space-y-4">
          {/* Reference Equation + Unit Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F2ECE1] border border-[#DFD5C6]">
              {(
                [
                  { id: 'female', label: 'Female' },
                  { id: 'male', label: 'Male' },
                ] as { id: StudyFuelSex; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateProfile({ sex: opt.id })}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    profile.sex === opt.id
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F2ECE1] border border-[#DFD5C6]">
              {(
                [
                  { id: 'metric', label: 'cm · kg' },
                  { id: 'imperial', label: 'ft/in · lbs' },
                ] as { id: StudyFuelUnitSystem; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateProfile({ unitSystem: opt.id })}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    profile.unitSystem === opt.id
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Height, Weight & Activity Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {profile.unitSystem === 'metric' ? (
              <>
                <label className="block space-y-1 text-xs text-[#6B5E55]">
                  <span className="font-medium text-[#2D2622]">Height (cm)</span>
                  <input
                    type="number"
                    min={120}
                    max={235}
                    value={Math.round(profile.heightCm)}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        updateProfile({ heightCm: Math.max(120, Math.min(235, val)) });
                      }
                    }}
                    className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                  />
                </label>

                <label className="block space-y-1 text-xs text-[#6B5E55]">
                  <span className="font-medium text-[#2D2622]">Weight (kg)</span>
                  <input
                    type="number"
                    min={35}
                    max={250}
                    step={0.5}
                    value={profile.weightKg}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        updateProfile({ weightKg: Math.max(35, Math.min(250, val)) });
                      }
                    }}
                    className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                  />
                </label>
              </>
            ) : (
              <>
                <div className="space-y-1 text-xs text-[#6B5E55]">
                  <span className="block font-medium text-[#2D2622]">Height (ft / in)</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="number"
                      aria-label="Height feet"
                      min={4}
                      max={7}
                      value={feet}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          updateProfile({ heightCm: feetInchesToCm(val, inches) });
                        }
                      }}
                      className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-2.5 py-2 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                    />
                    <input
                      type="number"
                      aria-label="Height inches"
                      min={0}
                      max={11}
                      value={inches}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          updateProfile({ heightCm: feetInchesToCm(feet, val) });
                        }
                      }}
                      className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-2.5 py-2 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                    />
                  </div>
                </div>

                <label className="block space-y-1 text-xs text-[#6B5E55]">
                  <span className="font-medium text-[#2D2622]">Weight (lbs)</span>
                  <input
                    type="number"
                    min={77}
                    max={550}
                    value={weightLbs}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isNaN(val)) {
                        updateProfile({ weightKg: lbsToKg(val) });
                      }
                    }}
                    className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-3 py-2 text-xs font-semibold text-[#2D2622] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
                  />
                </label>
              </>
            )}

            <label className="block space-y-1 text-xs text-[#6B5E55]">
              <span className="font-medium text-[#2D2622]">Activity Level</span>
              <select
                value={profile.activityLevel}
                onChange={(e) =>
                  updateProfile({ activityLevel: e.target.value as StudyFuelActivityLevel })
                }
                className="w-full rounded-lg border border-[#DFD5C6] bg-[#FFFDF9] px-2.5 py-2 text-xs font-medium text-[#2D2622] focus:outline-none focus:ring-2 focus:ring-[#7D9B82]"
              >
                {STUDY_FUEL_ACTIVITY_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Gentle Pace Selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#2D2622]">Gentle Energy Pace</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {STUDY_FUEL_PACE_OPTIONS.map((pace) => {
                const active = profile.goalPace === pace.id;
                return (
                  <button
                    key={pace.id}
                    type="button"
                    onClick={() => updateProfile({ goalPace: pace.id as StudyFuelGoalPace })}
                    className={`text-left px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E3ECE4] border-[#3A543D] text-[#2D2622]'
                        : 'bg-[#FAF7F2] border-[#E4DACE] text-[#6B5E55] hover:bg-[#F2ECE1]'
                    }`}
                  >
                    <div className="font-semibold text-[#2D2622]">{pace.label}</div>
                    <div className="text-[11px] tabular-nums text-[#3A543D]">{pace.deltaLabel}</div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6B5E55]">{activePaceMeta.hint}</p>
          </div>

          {/* Computed Outputs: Energy + Hydration + Balanced Macros */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="rounded-xl bg-[#FAF7F2] border border-[#DFD5C6] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#AC5338]">
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Estimated Daily Energy</span>
              </div>
              <p className="font-display text-2xl font-semibold text-[#2D2622] tabular-nums">
                {estimate.targetKcal.toLocaleString()} kcal
              </p>
              <p className="text-[11px] text-[#6B5E55] tabular-nums">
                Maintenance TDEE: {estimate.tdeeKcal.toLocaleString()} kcal · Min floor:{' '}
                {estimate.safeMinimumKcal.toLocaleString()} kcal
              </p>
              {estimate.floorApplied && (
                <p className="text-[11px] font-medium text-[#3A543D]">
                  Safety floor active: kept at {estimate.safeMinimumKcal.toLocaleString()} kcal minimum.
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#F2F7F4] border border-[#C6D8C8] p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3A543D]">
                <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Daily Water Target</span>
              </div>
              <p className="font-display text-2xl font-semibold text-[#2D2622] tabular-nums">
                {estimate.waterLitersLabel}
              </p>
              <p className="text-[11px] text-[#536A56] tabular-nums">
                ~{estimate.waterCups} cups · {estimate.waterOz} oz across desk breaks
              </p>
            </div>
          </div>

          {/* Balanced Macro Split (Clean unboxed 3-column metrics with hairline divider) */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EAE2D7] text-center">
            <div>
              <p className="text-[11px] text-[#6B5E55]">Protein</p>
              <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
                {estimate.proteinGrams}g
              </p>
            </div>
            <div className="border-x border-[#EAE2D7]">
              <p className="text-[11px] text-[#6B5E55]">Carbs</p>
              <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
                {estimate.carbsGrams}g
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#6B5E55]">Fats</p>
              <p className="font-display text-lg font-semibold text-[#2D2622] tabular-nums">
                {estimate.fatsGrams}g
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleSaveTarget()}
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{saving ? 'Saving...' : 'Save Target to My Space'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCardModal(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
              <span>Share My Study Fuel Card PNG</span>
            </button>

            <a
              href={fuelTweetHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
              <span>Post to X</span>
            </a>

            <button
              type="button"
              onClick={() => void handleCopyShareText()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedShareText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                  <span>Copied Share Text!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-[#6B5E55]" aria-hidden="true" />
                  <span>Share Text</span>
                </>
              )}
            </button>
          </div>

          {saveFeedback && (
            <p className="text-xs font-medium text-[#3A543D] break-words" aria-live="polite">
              {saveFeedback}
            </p>
          )}
          {saveError && (
            <p className="text-xs font-medium text-[#AC5338] break-words" role="status">
              {saveError}
            </p>
          )}

          {/* Non-medical disclaimer */}
          <p className="text-[11px] text-[#7A6C61] leading-relaxed">
            General adult wellness guidance (Mifflin-St Jeor estimate) for calm study-day fuel and hydration planning — not medical advice.
          </p>
        </div>
      )}

      {/* Share My Study Fuel Card PNG Modal */}
      {showCardModal && estimate && (
        <div
          className="fixed inset-0 z-50 bg-[#2D2622]/55 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="study-fuel-png-title"
          onClick={() => setShowCardModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FFFDF9] border border-[#DFD5C6] p-4 sm:p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h4
                  id="study-fuel-png-title"
                  className="font-display text-lg font-semibold text-[#2D2622] break-words"
                >
                  Study Fuel Card · {studio.petName}
                </h4>
                <p className="text-xs text-[#6B5E55]">
                  Pairs your companion, study goal, daily fuel, and {getSunbeamHostLabel()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCardModal(false)}
                aria-label="Close Study Fuel Card preview"
                className="w-10 h-10 rounded-full border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] flex items-center justify-center text-[#2D2622] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E4DACE] bg-[#FAF7F2] max-w-[320px] mx-auto">
              <canvas
                ref={cardCanvasRef}
                className="w-full h-auto block"
                aria-label="Generated Study Fuel PNG preview card"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => void handleDownloadFuelCard()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2F4632] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Download PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyFuelImage()}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
                  >
                    {copyImgState === 'copied' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3A543D] shrink-0" aria-hidden="true" />
                        <span>Image Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#AC5338] shrink-0" aria-hidden="true" />
                        <span>Copy Image</span>
                      </>
                    )}
                  </button>
                </div>

                <a
                  href={fuelTweetHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void handleCopyFuelImage()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Copy Image + Open X</span>
                </a>
              </div>

              {copyImgState === 'copied' && (
                <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
                  2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
                </p>
              )}
              {copyImgState === 'unsupported' && (
                <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
                  Image clipboard copy was blocked by this browser—tap Download PNG above to attach your card in X.
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleCopyShareText()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#5C5047] hover:text-[#2D2622] cursor-pointer py-1"
                >
                  {copiedShareText ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3A543D]" aria-hidden="true" />
                      <span>Copied Caption!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Caption Text Only</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
