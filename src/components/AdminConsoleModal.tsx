import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  Download,
  FileCode2,
  Flame,
  Flower2,
  Heart,
  KeyRound,
  LayoutGrid,
  Lock,
  LogIn,
  MessageSquareHeart,
  Pin,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Users,
  Waves,
  X,
} from 'lucide-react';
import { signOutUser } from '../firebase';
import {
  AdminModerationFeed,
  AdminSecurityConfig,
  AdminUserRow,
  adminApproveBillboardTile,
  adminClearDailyOverride,
  adminDeleteModeratedPost,
  adminDeleteUserAndWipeContent,
  adminFetchModerationFeed,
  adminFetchRegisteredUsers,
  adminRestoreHiddenPost,
  adminToggleFeaturedPost,
  adminUpdateDailyOverride,
  adminUpdateStudyKitDigitalPackUrl,
  DailyOverrideConfig,
  DailyStatModeOverride,
  getAdminSecurityConfig,
  isAdminAccount,
  readCachedDailyOverride,
  readCachedStudyKitDigitalPackUrl,
  setAdminPasscode,
  subscribeDailyOverride,
  subscribeStudyKitDigitalPackUrl,
  verifyAdminPasscode,
} from '../services/sunbeamStore';
import {
  DAILY_COZY_RIDDLES,
  DAILY_GLOBAL_POLLS,
  DAILY_LYRIC_MYSTERIES,
  LANGUAGE_SONGS,
} from '../data/content';
import { getLocalDateKey } from '../utils/dailyRotation';

interface AdminConsoleModalProps {
  isOpen: boolean;
  user: User | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
}

type AdminTab = 'users' | 'moderation' | 'override' | 'export';
type ContentFilter =
  | 'all'
  | 'billboard'
  | 'bottles'
  | 'notes'
  | 'mood'
  | 'ember'
  | 'forest'
  | 'cafe_notes'
  | 'key_rooms';

export default function AdminConsoleModal({
  isOpen,
  user,
  onSignIn,
  onClose,
}: AdminConsoleModalProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');

  // Layer 2: Secondary Passcode state (in-memory only, never persisted to localStorage)
  const [secConfig, setSecConfig] = useState<AdminSecurityConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [passcodeVerified, setPasscodeVerified] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState<string | null>(null);
  const [submittingPasscode, setSubmittingPasscode] = useState(false);

  // Registered Users Manager state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [confirmWipeUid, setConfirmWipeUid] = useState<string | null>(null);
  const [wipingUid, setWipingUid] = useState<string | null>(null);

  // Live Content Moderator state
  const [feed, setFeed] = useState<AdminModerationFeed>({
    bottles: [],
    notes: [],
    plantings: [],
    billboardTiles: [],
    moodNotes: [],
    emberLetters: [],
    cafeTableNotes: [],
    keyRooms: [],
  });
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [contentFilter, setContentFilter] = useState<ContentFilter>('all');
  const [busyPostKey, setBusyPostKey] = useState<string | null>(null);

  // Export, Storefront URL & Rotate Passcode state
  const [exportingHtml, setExportingHtml] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [newPasscode, setNewPasscode] = useState('');
  const [rotatingPasscode, setRotatingPasscode] = useState(false);
  const [digitalPackUrlInput, setDigitalPackUrlInput] = useState<string>(() =>
    readCachedStudyKitDigitalPackUrl(),
  );
  const [savedDigitalPackUrl, setSavedDigitalPackUrl] = useState<string>(() =>
    readCachedStudyKitDigitalPackUrl(),
  );
  const [savingDigitalPackUrl, setSavingDigitalPackUrl] = useState(false);

  // Featured Today Override state (globalState/dailyOverride)
  const [savedDailyOverride, setSavedDailyOverride] = useState<DailyOverrideConfig | null>(() =>
    readCachedDailyOverride(),
  );
  const [overrideDateKey, setOverrideDateKey] = useState<string>(
    () => readCachedDailyOverride()?.dateKey || getLocalDateKey(),
  );
  const [overrideLyricId, setOverrideLyricId] = useState<string>(
    () => readCachedDailyOverride()?.lyricId || '',
  );
  const [overrideRiddleId, setOverrideRiddleId] = useState<string>(
    () => readCachedDailyOverride()?.riddleId || '',
  );
  const [overridePollId, setOverridePollId] = useState<string>(
    () => readCachedDailyOverride()?.pollId || '',
  );
  const [overrideStatMode, setOverrideStatMode] = useState<DailyStatModeOverride>(
    () => readCachedDailyOverride()?.statMode || '',
  );
  const [overrideSongId, setOverrideSongId] = useState<string>(
    () => readCachedDailyOverride()?.songId || '',
  );
  const [overrideNote, setOverrideNote] = useState<string>(
    () => readCachedDailyOverride()?.note || '',
  );
  const [savingDailyOverride, setSavingDailyOverride] = useState(false);

  const isAuthorizedAdmin = isAdminAccount(user);

  // Reset in-memory verification if signed-out or account switches
  useEffect(() => {
    if (!isAuthorizedAdmin) {
      setPasscodeVerified(false);
      setSecConfig(null);
      setUsers([]);
      setFeed({
        bottles: [],
        notes: [],
        plantings: [],
        billboardTiles: [],
        moodNotes: [],
        emberLetters: [],
        cafeTableNotes: [],
        keyRooms: [],
      });
    }
  }, [isAuthorizedAdmin, user?.uid]);

  // Fetch /adminConfig/security when modal opens for authorized admin
  useEffect(() => {
    if (!isOpen || !isAuthorizedAdmin) return;
    let cancelled = false;
    setLoadingConfig(true);
    setPasscodeError(null);
    void getAdminSecurityConfig()
      .then((cfg) => {
        if (!cancelled) setSecConfig(cfg);
      })
      .catch((err) => {
        if (!cancelled) {
          setPasscodeError(err instanceof Error ? err.message : 'Unable to load admin security config.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingConfig(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthorizedAdmin]);

  const loadDashboardData = useCallback(async () => {
    if (!isAuthorizedAdmin || !passcodeVerified) return;
    setLoadingUsers(true);
    setLoadingFeed(true);
    try {
      const [uRows, modFeed] = await Promise.all([
        adminFetchRegisteredUsers(),
        adminFetchModerationFeed(),
      ]);
      setUsers(uRows);
      setFeed(modFeed);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to load admin records.');
    } finally {
      setLoadingUsers(false);
      setLoadingFeed(false);
    }
  }, [isAuthorizedAdmin, passcodeVerified]);

  useEffect(() => {
    if (isOpen && isAuthorizedAdmin && passcodeVerified) {
      void loadDashboardData();
      const unsubStore = subscribeStudyKitDigitalPackUrl((url) => {
        setSavedDigitalPackUrl(url);
        setDigitalPackUrlInput((prev) => (prev === savedDigitalPackUrl ? url : prev || url));
      });
      const unsubOverride = subscribeDailyOverride((cfg) => {
        setSavedDailyOverride(cfg);
        if (cfg) {
          setOverrideDateKey(cfg.dateKey);
          setOverrideLyricId(cfg.lyricId);
          setOverrideRiddleId(cfg.riddleId);
          setOverridePollId(cfg.pollId);
          setOverrideStatMode(cfg.statMode);
          setOverrideSongId(cfg.songId);
          setOverrideNote(cfg.note);
        }
      });
      return () => {
        unsubStore();
        unsubOverride();
      };
    }
    return undefined;
  }, [isOpen, isAuthorizedAdmin, passcodeVerified, loadDashboardData, savedDigitalPackUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (r) =>
        r.profile.displayName.toLowerCase().includes(q) ||
        (r.profile.email || '').toLowerCase().includes(q) ||
        r.profile.uid.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  if (!isOpen) return null;

  const handlePasscodeSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (submittingPasscode) return;
    if (passcodeInput.trim().length < 6) {
      setPasscodeError('Passcode must be at least 6 characters.');
      return;
    }
    if (passcodeInput.trim() !== confirmPasscodeInput.trim()) {
      setPasscodeError('Passcodes do not match.');
      return;
    }
    setSubmittingPasscode(true);
    setPasscodeError(null);
    try {
      const saved = await setAdminPasscode(passcodeInput);
      setSecConfig(saved);
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setPasscodeVerified(true);
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Unable to save passcode.');
    } finally {
      setSubmittingPasscode(false);
    }
  };

  const handlePasscodeVerify = async (e: FormEvent) => {
    e.preventDefault();
    if (!secConfig || submittingPasscode) return;
    setSubmittingPasscode(true);
    setPasscodeError(null);
    try {
      const ok = await verifyAdminPasscode(passcodeInput, secConfig);
      if (!ok) {
        setPasscodeError('Incorrect secondary passcode.');
      } else {
        setPasscodeInput('');
        setPasscodeVerified(true);
      }
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmittingPasscode(false);
    }
  };

  const handleWipeUser = async (targetUid: string) => {
    if (wipingUid || targetUid === user?.uid) return;
    setWipingUid(targetUid);
    setStatusMessage(null);
    try {
      await adminDeleteUserAndWipeContent(targetUid);
      setUsers((prev) => prev.filter((u) => u.profile.uid !== targetUid));
      setFeed((prev) => ({
        bottles: prev.bottles.filter((b) => b.authorId !== targetUid),
        notes: prev.notes.filter((n) => n.authorId !== targetUid),
        plantings: prev.plantings.filter((p) => p.authorId !== targetUid),
        billboardTiles: prev.billboardTiles.filter((t) => t.authorId !== targetUid),
        moodNotes: prev.moodNotes.filter((m) => m.authorId !== targetUid),
        emberLetters: prev.emberLetters,
        cafeTableNotes: prev.cafeTableNotes.filter((cn) => cn.authorId !== targetUid),
        keyRooms: prev.keyRooms,
      }));
      setConfirmWipeUid(null);
      setStatusMessage(`Wiped profile and all community content for ${targetUid}.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to wipe user account.');
    } finally {
      setWipingUid(null);
    }
  };

  const handleToggleFeature = async (
    kind: 'bottle' | 'note' | 'forest',
    id: string,
    currentFeatured: boolean,
  ) => {
    const key = `${kind}:${id}`;
    setBusyPostKey(key);
    try {
      await adminToggleFeaturedPost(kind, id, !currentFeatured);
      setFeed((prev) => ({
        ...prev,
        bottles:
          kind === 'bottle'
            ? prev.bottles.map((b) => (b.id === id ? { ...b, featured: !currentFeatured } : b))
            : prev.bottles,
        notes:
          kind === 'note'
            ? prev.notes.map((n) => (n.id === id ? { ...n, featured: !currentFeatured } : n))
            : prev.notes,
        plantings:
          kind === 'forest'
            ? prev.plantings.map((p) => (p.id === id ? { ...p, featured: !currentFeatured } : p))
            : prev.plantings,
      }));
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not update featured state.');
    } finally {
      setBusyPostKey(null);
    }
  };

  const handleRestorePost = async (kind: 'bottle' | 'note', id: string) => {
    const key = `${kind}:${id}`;
    setBusyPostKey(key);
    try {
      await adminRestoreHiddenPost(kind, id);
      setFeed((prev) => ({
        ...prev,
        bottles:
          kind === 'bottle'
            ? prev.bottles.map((b) => (b.id === id ? { ...b, status: 'active' } : b))
            : prev.bottles,
        notes:
          kind === 'note'
            ? prev.notes.map((n) => (n.id === id ? { ...n, status: 'active' } : n))
            : prev.notes,
      }));
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Could not restore post.');
    } finally {
      setBusyPostKey(null);
    }
  };

  const handleApproveBillboard = async (id: string, approve: boolean) => {
    const key = `billboard:${id}`;
    setBusyPostKey(key);
    try {
      await adminApproveBillboardTile(id, approve);
      setFeed((prev) => ({
        ...prev,
        billboardTiles: prev.billboardTiles.map((t) =>
          t.id === id ? { ...t, pendingApproval: false, status: approve ? 'active' : 'hidden' } : t,
        ),
      }));
      setStatusMessage(approve ? 'Approved Billboard photo publicly.' : 'Hidden Billboard postcard.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to update billboard review.');
    } finally {
      setBusyPostKey(null);
    }
  };

  const handleDeletePost = async (
    kind: 'bottle' | 'note' | 'forest' | 'billboard' | 'mood' | 'ember' | 'cafe_note' | 'key_room',
    id: string,
  ) => {
    const key = `${kind}:${id}`;
    setBusyPostKey(key);
    try {
      await adminDeleteModeratedPost(kind, id);
      setFeed((prev) => ({
        bottles: kind === 'bottle' ? prev.bottles.filter((b) => b.id !== id) : prev.bottles,
        notes: kind === 'note' ? prev.notes.filter((n) => n.id !== id) : prev.notes,
        plantings: kind === 'forest' ? prev.plantings.filter((p) => p.id !== id) : prev.plantings,
        billboardTiles:
          kind === 'billboard'
            ? prev.billboardTiles.filter((t) => t.id !== id)
            : prev.billboardTiles,
        moodNotes: kind === 'mood' ? prev.moodNotes.filter((m) => m.id !== id) : prev.moodNotes,
        emberLetters:
          kind === 'ember' ? prev.emberLetters.filter((e) => e.id !== id) : prev.emberLetters,
        cafeTableNotes:
          kind === 'cafe_note'
            ? prev.cafeTableNotes.filter((cn) => cn.id !== id)
            : prev.cafeTableNotes,
        keyRooms:
          kind === 'key_room' ? prev.keyRooms.filter((kr) => kr.id !== id) : prev.keyRooms,
      }));
      setStatusMessage('Removed post from Firestore.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to delete post.');
    } finally {
      setBusyPostKey(null);
    }
  };

  const handleExportCleanHtml = async () => {
    if (exportingHtml) return;
    setExportingHtml(true);
    setStatusMessage(null);
    try {
      const response = await fetch('/__admin_clean_export.html', { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('Unable to bundle clean production HTML right now.');
      }
      const htmlPayload = await response.text();
      if (!htmlPayload.includes('data-sunbeam-standalone="true"')) {
        throw new Error('Unexpected export bundle response.');
      }
      const blob = new Blob([htmlPayload], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = 'index.html';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
      setStatusMessage(
        'Exported clean production index.html with all admin controls and shortcuts stripped out.',
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExportingHtml(false);
    }
  };

  const handleRotatePasscode = async (e: FormEvent) => {
    e.preventDefault();
    if (rotatingPasscode || newPasscode.trim().length < 6) return;
    setRotatingPasscode(true);
    setStatusMessage(null);
    try {
      const updated = await setAdminPasscode(newPasscode);
      setSecConfig(updated);
      setNewPasscode('');
      setStatusMessage('Secondary admin passcode updated cleanly.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to update passcode.');
    } finally {
      setRotatingPasscode(false);
    }
  };

  const handleSaveDigitalPackUrl = async (e: FormEvent) => {
    e.preventDefault();
    if (savingDigitalPackUrl) return;
    setSavingDigitalPackUrl(true);
    setStatusMessage(null);
    try {
      const updated = await adminUpdateStudyKitDigitalPackUrl(digitalPackUrlInput);
      setSavedDigitalPackUrl(updated);
      setDigitalPackUrlInput(updated);
      setStatusMessage(
        updated
          ? 'Saved live Digital Pack checkout URL for Study Room & My Space.'
          : 'Cleared custom storefront URL — Full Kit now uses Buy Me a Coffee & PayPal.',
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to update Digital Pack URL.');
    } finally {
      setSavingDigitalPackUrl(false);
    }
  };

  const handleSaveDailyOverride = async (e: FormEvent) => {
    e.preventDefault();
    if (savingDailyOverride) return;
    setSavingDailyOverride(true);
    setStatusMessage(null);
    try {
      const saved = await adminUpdateDailyOverride({
        dateKey: overrideDateKey || getLocalDateKey(),
        lyricId: overrideLyricId,
        riddleId: overrideRiddleId,
        pollId: overridePollId,
        statMode: overrideStatMode,
        songId: overrideSongId,
        note: overrideNote,
      });
      setSavedDailyOverride(saved);
      setStatusMessage(
        saved
          ? `Pinned Featured Today Override for ${saved.dateKey} in globalState/dailyOverride.`
          : 'Cleared overrides — all visitors automatically follow the 32-day calendar rotation.',
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to save Daily Override.');
    } finally {
      setSavingDailyOverride(false);
    }
  };

  const handleClearDailyOverride = async () => {
    if (savingDailyOverride) return;
    setSavingDailyOverride(true);
    setStatusMessage(null);
    try {
      await adminClearDailyOverride();
      setSavedDailyOverride(null);
      setOverrideDateKey(getLocalDateKey());
      setOverrideLyricId('');
      setOverrideRiddleId('');
      setOverridePollId('');
      setOverrideStatMode('');
      setOverrideSongId('');
      setOverrideNote('');
      setStatusMessage(
        'Cleared Featured Today Override — reverted to automatic 32-day calendar rotation.',
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to clear Daily Override.');
    } finally {
      setSavingDailyOverride(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#2D2622]/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-console-title"
    >
      <div className="animate-gentle-appear relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#FAF7F2] border border-[#DFD5C6] shadow-2xl p-6 sm:p-8">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E5DDD0]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3A543D] text-[#FFFDF9] flex items-center justify-center shrink-0">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-[#AC5338]">Private Sanctuary Control</p>
              <h2
                id="admin-console-title"
                className="font-display text-2xl font-semibold text-[#2D2622]"
              >
                Sunbeam Admin Console
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Admin Console"
            className="p-2.5 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Gate 1: Firebase Google Account Restriction */}
        {!user ? (
          <div className="py-12 max-w-md mx-auto text-center space-y-5">
            <Lock className="w-10 h-10 text-[#3A543D] mx-auto" aria-hidden="true" />
            <div>
              <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-2">
                Admin Google Sign-In Required
              </h3>
              <p className="text-sm text-[#6B5E55]">
                Sign in with your verified administrator Google account to access user moderation and
                production exports.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-sm font-medium cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Sign in with Admin Google Account</span>
            </button>
          </div>
        ) : !isAuthorizedAdmin ? (
          <div className="py-12 max-w-md mx-auto text-center space-y-5">
            <Lock className="w-10 h-10 text-[#AC5338] mx-auto" aria-hidden="true" />
            <div>
              <h3 className="font-display text-xl font-semibold text-[#2D2622] mb-2">
                Administrator Access Only
              </h3>
              <p className="text-sm text-[#6B5E55]">
                Currently signed in as <strong>{user.email || user.uid}</strong>. This console is
                restricted exclusively to the Sunbeam creator account.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                await onSignIn();
              }}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#C6D8C8] bg-[#E3ECE4] text-[#3A543D] text-xs font-semibold cursor-pointer"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Switch Google Account</span>
            </button>
          </div>
        ) : !passcodeVerified ? (
          /* Gate 2: Secondary Admin Passcode Prompt */
          <div className="py-10 max-w-md mx-auto">
            {loadingConfig ? (
              <p className="text-center text-sm text-[#6B5E55]">
                Checking secondary security configuration...
              </p>
            ) : !secConfig ? (
              <form
                onSubmit={handlePasscodeSetup}
                className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#3A543D]">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                    Create Your Secondary Passcode
                  </h3>
                </div>
                <p className="text-xs text-[#6B5E55] leading-relaxed">
                  Signed in as <strong>{user.email}</strong>. Set a personal admin passcode (hashed
                  with PBKDF2-SHA256 in Firestore) to add a second verification step before
                  moderation actions.
                </p>
                <div>
                  <label
                    htmlFor="admin-passcode-new"
                    className="block text-xs font-semibold text-[#2D2622] mb-1"
                  >
                    New Passcode (min 6 characters)
                  </label>
                  <input
                    id="admin-passcode-new"
                    type="password"
                    autoComplete="new-password"
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="admin-passcode-confirm"
                    className="block text-xs font-semibold text-[#2D2622] mb-1"
                  >
                    Confirm Passcode
                  </label>
                  <input
                    id="admin-passcode-confirm"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPasscodeInput}
                    onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
                  />
                </div>
                {passcodeError && <p className="text-xs font-medium text-[#AC5338]">{passcodeError}</p>}
                <button
                  type="submit"
                  disabled={submittingPasscode}
                  className="w-full py-3 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-60 text-[#FFFDF9] text-sm font-medium cursor-pointer"
                >
                  {submittingPasscode ? 'Securing...' : 'Save Passcode & Unlock'}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handlePasscodeVerify}
                className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4"
              >
                <div className="flex items-center gap-2 text-[#3A543D]">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                  <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                    Enter Secondary Passcode
                  </h3>
                </div>
                <p className="text-xs text-[#6B5E55]">
                  Verified Google account: <strong>{user.email}</strong>
                </p>
                <div>
                  <label
                    htmlFor="admin-passcode-verify"
                    className="block text-xs font-semibold text-[#2D2622] mb-1"
                  >
                    Admin Passcode
                  </label>
                  <input
                    id="admin-passcode-verify"
                    type="password"
                    autoFocus
                    autoComplete="current-password"
                    value={passcodeInput}
                    onChange={(e) => {
                      setPasscodeInput(e.target.value);
                      if (passcodeError) setPasscodeError(null);
                    }}
                    placeholder="Enter your secondary passcode..."
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
                  />
                </div>
                {passcodeError && <p className="text-xs font-medium text-[#AC5338]">{passcodeError}</p>}
                <button
                  type="submit"
                  disabled={submittingPasscode || !passcodeInput.trim()}
                  className="w-full py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-sm font-medium cursor-pointer"
                >
                  {submittingPasscode ? 'Verifying...' : 'Unlock Control Center'}
                </button>
              </form>
            )}
          </div>
        ) : (
          /* Unlocked Admin Control Center */
          <div className="pt-5 space-y-6">
            {/* Navigation Tabs + Refresh */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EAE2D7]"
                role="tablist"
                aria-label="Admin sections"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'users'}
                  onClick={() => setActiveTab('users')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    activeTab === 'users'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Users ({users.length})</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'moderation'}
                  onClick={() => setActiveTab('moderation')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    activeTab === 'moderation'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Moderation (
                    {feed.billboardTiles.length +
                      feed.bottles.length +
                      feed.notes.length +
                      feed.moodNotes.length +
                      feed.emberLetters.length +
                      feed.plantings.length +
                      feed.cafeTableNotes.length +
                      feed.keyRooms.length}
                    )
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'override'}
                  onClick={() => setActiveTab('override')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    activeTab === 'override'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#AC5338]" aria-hidden="true" />
                  <span>Featured Today{savedDailyOverride ? ' ●' : ''}</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'export'}
                  onClick={() => setActiveTab('export')}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                    activeTab === 'export'
                      ? 'bg-[#FFFDF9] text-[#2D2622] shadow-xs'
                      : 'text-[#6B5E55] hover:text-[#2D2622]'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clean HTML Export</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => void loadDashboardData()}
                disabled={loadingUsers || loadingFeed}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4DACE] bg-[#FFFDF9] hover:bg-[#F2ECE1] text-xs font-medium text-[#2D2622] cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loadingUsers || loadingFeed ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Refresh</span>
              </button>
            </div>

            {statusMessage && (
              <div className="rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] px-4 py-2.5 text-xs font-medium text-[#3A543D] flex items-center justify-between gap-2">
                <span>{statusMessage}</span>
                <button
                  type="button"
                  onClick={() => setStatusMessage(null)}
                  className="text-[#3A543D] hover:text-[#2D2622] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* TAB 1: REGISTERED USERS MANAGER */}
            {activeTab === 'users' && (
              <div className="space-y-4">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#6B5E55] absolute left-3.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter by display name, email, or UID..."
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FFFDF9] pl-10 pr-4 py-2.5 text-sm text-[#2D2622]"
                  />
                </div>

                {loadingUsers ? (
                  <p className="text-sm text-[#6B5E55] py-8 text-center">Loading registered users...</p>
                ) : filteredUsers.length === 0 ? (
                  <p className="text-sm text-[#6B5E55] py-8 text-center">
                    No matching registered users found.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {filteredUsers.map((row) => {
                      const p = row.profile;
                      const isSelf = p.uid === user.uid;
                      const joined = p.createdAt
                        ? p.createdAt.toDate().toLocaleDateString()
                        : 'Recent';
                      const confirming = confirmWipeUid === p.uid;

                      return (
                        <div
                          key={p.uid}
                          className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-[#2D2622]">
                                {p.displayName}
                              </span>
                              {isSelf && (
                                <span className="px-2 py-0.5 rounded-md bg-[#E3ECE4] text-[#3A543D] text-[11px] font-semibold">
                                  Admin (You)
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#6B5E55] truncate">
                              {p.email ? `${p.email} · ` : ''}UID: {p.uid}
                            </p>
                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B5E55] tabular-nums pt-0.5">
                              <span>Joined {joined}</span>
                              <span className="inline-flex items-center gap-1 text-[#AC5338] font-medium">
                                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                {p.streakCount}d streak
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#3A543D] font-medium">
                                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                                {row.sunDrops} Sun Drops ({row.companionName})
                              </span>
                            </div>
                          </div>

                          <div className="shrink-0">
                            {isSelf ? (
                              <span className="text-xs text-[#6B5E55]">Protected account</span>
                            ) : confirming ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={wipingUid === p.uid}
                                  onClick={() => void handleWipeUser(p.uid)}
                                  className="px-3 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                                >
                                  {wipingUid === p.uid ? 'Wiping...' : 'Confirm Wipe'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmWipeUid(null)}
                                  className="px-3 py-2 rounded-xl border border-[#E4DACE] bg-[#FAF7F2] text-xs font-medium text-[#6B5E55] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmWipeUid(p.uid)}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E4C2B7] bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Delete User Profile &amp; Wipe Content</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: LIVE CONTENT MODERATOR */}
            {activeTab === 'moderation' && (
              <div className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: 'all', label: 'All Community Posts' },
                      {
                        id: 'billboard',
                        label: `Billboard (${feed.billboardTiles.length})`,
                      },
                      { id: 'bottles', label: `Bottles (${feed.bottles.length})` },
                      { id: 'notes', label: `Gratitude (${feed.notes.length})` },
                      { id: 'mood', label: `Mood Match (${feed.moodNotes.length})` },
                      { id: 'ember', label: `Ember Archive (${feed.emberLetters.length})` },
                      { id: 'forest', label: `Forest (${feed.plantings.length})` },
                      { id: 'cafe_notes', label: `Café Notes (${feed.cafeTableNotes.length})` },
                      { id: 'key_rooms', label: `Key Rooms (${feed.keyRooms.length})` },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setContentFilter(f.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                        contentFilter === f.id
                          ? 'bg-[#3A543D] border-[#3A543D] text-[#FFFDF9]'
                          : 'bg-[#FFFDF9] border-[#E4DACE] text-[#6B5E55]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {loadingFeed ? (
                  <p className="text-sm text-[#6B5E55] py-8 text-center">
                    Loading community submissions...
                  </p>
                ) : (
                  <div className="space-y-3">
                    {(contentFilter === 'all' || contentFilter === 'billboard') &&
                      feed.billboardTiles.map((tile) => {
                        const busy = busyPostKey === `billboard:${tile.id}`;
                        return (
                          <div
                            key={`bb_${tile.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex items-start gap-3">
                              {tile.imageDataUrl && (
                                <img
                                  src={tile.imageDataUrl}
                                  alt="Billboard upload preview"
                                  className="w-16 h-16 rounded-xl object-cover border border-[#E4DACE] shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                    <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                                    Billboard P.{tile.pageNumber} (${tile.tipTier}+)
                                  </span>
                                  <span className="text-[#6B5E55]">by {tile.authorName}</span>
                                  {tile.pendingApproval && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#8F6518] font-semibold">
                                      Pending Photo Review
                                    </span>
                                  )}
                                  {tile.status === 'hidden' && (
                                    <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] font-semibold">
                                      Hidden
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-[#2D2622] break-words">“{tile.message}”</p>
                                {tile.shoutoutUrl && (
                                  <p className="text-[11px] text-[#3A543D] truncate mt-0.5">
                                    Link: {tile.shoutoutUrl}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {(tile.pendingApproval || tile.status === 'hidden') && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApproveBillboard(tile.id, true)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] text-xs font-semibold text-[#3A543D] cursor-pointer"
                                >
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span>Approve Photo</span>
                                </button>
                              )}
                              {tile.status === 'active' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleApproveBillboard(tile.id, false)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E4DACE] bg-[#FAF7F2] text-xs font-medium text-[#6B5E55] cursor-pointer"
                                >
                                  <span>Hide</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeletePost('billboard', tile.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'mood') &&
                      feed.moodNotes.map((m) => {
                        const busy = busyPostKey === `mood:${m.id}`;
                        return (
                          <div
                            key={`md_${m.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                  <Heart className="w-3.5 h-3.5" aria-hidden="true" />
                                  Mood Match ({m.emotion})
                                </span>
                                <span className="text-[#6B5E55]">by {m.authorName}</span>
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">“{m.message}”</p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePost('mood', m.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete Post</span>
                            </button>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'ember') &&
                      feed.emberLetters.map((em) => {
                        const busy = busyPostKey === `ember:${em.id}`;
                        return (
                          <div
                            key={`em_${em.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#AC5338]">
                                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                                  Anonymous Ember Archive ({em.candlesCount} candles)
                                </span>
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">“{em.message}”</p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePost('ember', em.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete Post</span>
                            </button>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'bottles') &&
                      feed.bottles.map((b) => {
                        const busy = busyPostKey === `bottle:${b.id}`;
                        return (
                          <div
                            key={`b_${b.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                  <Waves className="w-3.5 h-3.5" aria-hidden="true" />
                                  Kindness Bottle
                                </span>
                                <span className="text-[#6B5E55]">by {b.authorName}</span>
                                {b.featured && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#8F6518] font-semibold">
                                    Featured / Pinned
                                  </span>
                                )}
                                {b.status === 'hidden' && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] font-semibold">
                                    Hidden ({b.reportedCount} reports)
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">“{b.message}”</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {b.status === 'hidden' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRestorePost('bottle', b.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] text-xs font-medium text-[#3A543D] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                  <span>Restore</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleToggleFeature('bottle', b.id, Boolean(b.featured))
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                  b.featured
                                    ? 'bg-[#FBF2DC] border-[#E5B869] text-[#8F6518]'
                                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                                }`}
                              >
                                <Pin className="w-3 h-3" aria-hidden="true" />
                                <span>{b.featured ? 'Pinned' : 'Feature / Pin'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeletePost('bottle', b.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>Delete Post</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'notes') &&
                      feed.notes.map((n) => {
                        const busy = busyPostKey === `note:${n.id}`;
                        return (
                          <div
                            key={`n_${n.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#AC5338]">
                                  <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                                  Gratitude Note
                                </span>
                                <span className="text-[#6B5E55]">
                                  by {n.authorName} · {n.dateKey}
                                </span>
                                {n.featured && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#8F6518] font-semibold">
                                    Featured / Pinned
                                  </span>
                                )}
                                {n.status === 'hidden' && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] font-semibold">
                                    Hidden ({n.reportedCount} reports)
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">“{n.message}”</p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              {n.status === 'hidden' && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleRestorePost('note', n.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#C6D8C8] bg-[#E3ECE4] text-xs font-medium text-[#3A543D] cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                  <span>Restore</span>
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleToggleFeature('note', n.id, Boolean(n.featured))
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                  n.featured
                                    ? 'bg-[#FBF2DC] border-[#E5B869] text-[#8F6518]'
                                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                                }`}
                              >
                                <Pin className="w-3 h-3" aria-hidden="true" />
                                <span>{n.featured ? 'Pinned' : 'Feature / Pin'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeletePost('note', n.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>Delete Post</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'forest') &&
                      feed.plantings.map((p) => {
                        const busy = busyPostKey === `forest:${p.id}`;
                        return (
                          <div
                            key={`f_${p.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                  <Flower2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Forest {p.kind}
                                </span>
                                <span className="text-[#6B5E55]">planted by {p.planterName}</span>
                                {p.featured && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#FBF2DC] text-[#8F6518] font-semibold">
                                    Featured / Pinned
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">
                                “{p.wish || '(No wish text)'}”
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleToggleFeature('forest', p.id, Boolean(p.featured))
                                }
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                                  p.featured
                                    ? 'bg-[#FBF2DC] border-[#E5B869] text-[#8F6518]'
                                    : 'bg-[#FAF7F2] border-[#E4DACE] text-[#2D2622]'
                                }`}
                              >
                                <Pin className="w-3 h-3" aria-hidden="true" />
                                <span>{p.featured ? 'Pinned' : 'Feature / Pin'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDeletePost('forest', p.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" aria-hidden="true" />
                                <span>Delete Post</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'cafe_notes') &&
                      feed.cafeTableNotes.map((cn) => {
                        const busy = busyPostKey === `cafe_note:${cn.id}`;
                        return (
                          <div
                            key={`cn_${cn.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                  <MessageSquareHeart className="w-3.5 h-3.5" aria-hidden="true" />
                                  Café Table #{cn.tableNumber} Note
                                </span>
                                <span className="text-[#6B5E55]">by {cn.authorName}</span>
                                {cn.status === 'hidden' && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] font-semibold">
                                    Hidden ({cn.reportedCount} reports)
                                  </span>
                                )}
                              </div>
                              <p className="text-sm text-[#2D2622] break-words">“{cn.message}”</p>
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePost('cafe_note', cn.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete Post</span>
                            </button>
                          </div>
                        );
                      })}

                    {(contentFilter === 'all' || contentFilter === 'key_rooms') &&
                      feed.keyRooms.map((kr) => {
                        const busy = busyPostKey === `key_room:${kr.id}`;
                        return (
                          <div
                            key={`kr_${kr.id}`}
                            className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2 text-xs mb-1">
                                <span className="inline-flex items-center gap-1 font-semibold text-[#3A543D]">
                                  <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                  Table Key Room ({kr.score}/5 · req {kr.threshold}/5)
                                </span>
                                <span className="text-[#6B5E55]">
                                  {kr.creatorLabel || kr.creatorCountryName} ↔{' '}
                                  {kr.challengerLabel || kr.challengerCountryName}
                                </span>
                                {(kr.reported || kr.status === 'hidden') && (
                                  <span className="px-2 py-0.5 rounded-md bg-[#F7E8E2] text-[#AC5338] font-semibold">
                                    Reported / Hidden ({kr.reportedCount} reports)
                                  </span>
                                )}
                              </div>
                              {kr.appealLine && (
                                <p className="text-sm text-[#2D2622] break-words">
                                  Appeal: “{kr.appealLine}”
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDeletePost('key_room', kr.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F7E8E2] hover:bg-[#EFD8D0] text-[#AC5338] text-xs font-semibold cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Delete Room</span>
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: FEATURED DAILY CHALLENGE & SONG OVERRIDE */}
            {activeTab === 'override' && (
              <form
                onSubmit={handleSaveDailyOverride}
                className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[#AC5338] mb-1">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span className="text-xs font-semibold">
                        Firestore: globalState/dailyOverride
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-semibold text-[#2D2622]">
                      Featured Daily Challenge &amp; Song Override
                    </h3>
                    <p className="text-xs text-[#6B5E55] mt-1">
                      Optionally pin a specific Lyric Mystery, Cozy Riddle, World Poll, Real-World
                      Benchmark, or Sing &amp; Learn Song for any calendar date. Leaving any slot
                      on Auto-Rotate (or clearing the override) falls back automatically to the
                      32-entry deterministic calendar rotation.
                    </p>
                  </div>

                  {savedDailyOverride && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E3ECE4] border border-[#C6D8C8] text-xs font-semibold text-[#3A543D] shrink-0">
                      <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Active for {savedDailyOverride.dateKey}</span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="admin-override-date"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Target Calendar Date (YYYY-MM-DD)
                    </label>
                    <input
                      id="admin-override-date"
                      type="date"
                      value={overrideDateKey}
                      onChange={(e) => setOverrideDateKey(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-override-stat"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Featured Benchmark Stat Mode
                    </label>
                    <select
                      id="admin-override-stat"
                      value={overrideStatMode}
                      onChange={(e) => setOverrideStatMode(e.target.value as DailyStatModeOverride)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    >
                      <option value="">Auto-Rotate (32-Day Calendar)</option>
                      <option value="wpm">Typing Sprint (50 WPM Global Benchmark)</option>
                      <option value="reaction">Reflex Tap (250 ms Human Average)</option>
                      <option value="memory">7-Digit Working Memory Test</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-override-song"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Featured Sing &amp; Learn Song ({LANGUAGE_SONGS.length} songs)
                    </label>
                    <select
                      id="admin-override-song"
                      value={overrideSongId}
                      onChange={(e) => setOverrideSongId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    >
                      <option value="">Auto-Rotate (32-Day Calendar)</option>
                      {LANGUAGE_SONGS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.language} — {s.title} ({s.artist})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-override-lyric"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Featured Lyric Mystery ({DAILY_LYRIC_MYSTERIES.length} puzzles)
                    </label>
                    <select
                      id="admin-override-lyric"
                      value={overrideLyricId}
                      onChange={(e) => setOverrideLyricId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    >
                      <option value="">Auto-Rotate (32-Day Calendar)</option>
                      {DAILY_LYRIC_MYSTERIES.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.language} — {m.songTitle} ({m.missingWord})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-override-riddle"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Featured Cozy Riddle ({DAILY_COZY_RIDDLES.length} riddles)
                    </label>
                    <select
                      id="admin-override-riddle"
                      value={overrideRiddleId}
                      onChange={(e) => setOverrideRiddleId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    >
                      <option value="">Auto-Rotate (32-Day Calendar)</option>
                      {DAILY_COZY_RIDDLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.category} — {r.answer}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="admin-override-poll"
                      className="block text-xs font-semibold text-[#2D2622] mb-1"
                    >
                      Featured World Poll ({DAILY_GLOBAL_POLLS.length} polls)
                    </label>
                    <select
                      id="admin-override-poll"
                      value={overridePollId}
                      onChange={(e) => setOverridePollId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                    >
                      <option value="">Auto-Rotate (32-Day Calendar)</option>
                      {DAILY_GLOBAL_POLLS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.question.slice(0, 68)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-override-note"
                    className="block text-xs font-semibold text-[#2D2622] mb-1"
                  >
                    Optional Featured Today Note (max 160 chars)
                  </label>
                  <input
                    id="admin-override-note"
                    type="text"
                    maxLength={160}
                    value={overrideNote}
                    onChange={(e) => setOverrideNote(e.target.value)}
                    placeholder="e.g. Weekend Viral Spotlight: City Pop Lyric + 250ms Reflex Showdown!"
                    className="w-full min-h-[42px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2 text-sm text-[#2D2622]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={savingDailyOverride}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingDailyOverride ? 'Saving Override...' : 'Save Featured Override'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={savingDailyOverride}
                    onClick={() => void handleClearDailyOverride()}
                    className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] text-xs font-semibold cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear &amp; Revert to Auto-Rotation</span>
                  </button>
                </div>
              </form>
            )}

            {/* TAB 4: CLEAN PRODUCTION HTML EXPORTER & SECURITY */}
            {activeTab === 'export' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4">
                  <div className="flex items-center gap-2 text-[#3A543D]">
                    <Download className="w-5 h-5" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                      Clean Production HTML Export
                    </h3>
                  </div>
                  <p className="text-sm text-[#6B5E55] leading-relaxed">
                    Generates a self-contained single-file <code className="font-mono text-xs">index.html</code>{' '}
                    for static hosting. All Admin Control Center UI, keyboard shortcuts, and moderation
                    modules are tree-shaken out of the exported bundle.
                  </p>
                  <button
                    type="button"
                    disabled={exportingHtml}
                    onClick={() => void handleExportCleanHtml()}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#AC5338] hover:bg-[#96442B] disabled:opacity-60 text-[#FFFDF9] text-sm font-medium cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {exportingHtml
                        ? 'Bundling Clean index.html...'
                        : 'Export Clean Production index.html'}
                    </span>
                  </button>
                </div>

                <form
                  onSubmit={handleRotatePasscode}
                  className="rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2 text-[#3A543D]">
                    <KeyRound className="w-5 h-5" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                      Rotate Secondary Passcode
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B5E55] leading-relaxed">
                    Update your salted PBKDF2 passcode hash stored in{' '}
                    <code className="font-mono">adminConfig/security</code>.
                  </p>
                  <input
                    type="password"
                    minLength={6}
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder="New passcode (6+ characters)..."
                    className="w-full rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
                  />
                  <button
                    type="submit"
                    disabled={rotatingPasscode || newPasscode.trim().length < 6}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-medium cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{rotatingPasscode ? 'Updating...' : 'Save New Passcode'}</span>
                  </button>
                </form>

                <form
                  onSubmit={handleSaveDigitalPackUrl}
                  className="md:col-span-2 rounded-2xl bg-[#FFFDF9] border border-[#E4DACE] p-6 space-y-4"
                >
                  <div className="flex items-center gap-2 text-[#3A543D]">
                    <Sparkles className="w-5 h-5" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#2D2622]">
                      Digital Pack Storefront URL (Language Lyric &amp; Study Kit)
                    </h3>
                  </div>
                  <p className="text-xs text-[#6B5E55] leading-relaxed">
                    Optional external <code className="font-mono">https://</code> checkout link
                    (Gumroad, Ko-fi, Payhip) synced to{' '}
                    <code className="font-mono">globalState/studyKitStorefront</code>. Leave blank
                    to route supporters through the live Buy Me a Coffee &amp; PayPal checkout modal.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="url"
                      maxLength={300}
                      value={digitalPackUrlInput}
                      onChange={(e) => setDigitalPackUrlInput(e.target.value)}
                      placeholder="https://ko-fi.com/s/your-pack (optional)"
                      aria-label="Digital Pack Storefront URL"
                      className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-[#E4DACE] bg-[#FAF7F2] px-3.5 py-2.5 text-sm text-[#2D2622]"
                    />
                    <button
                      type="submit"
                      disabled={savingDigitalPackUrl}
                      className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{savingDigitalPackUrl ? 'Saving...' : 'Save Digital Pack URL'}</span>
                    </button>
                    {digitalPackUrlInput && (
                      <button
                        type="button"
                        disabled={savingDigitalPackUrl}
                        onClick={async () => {
                          setDigitalPackUrlInput('');
                          setSavingDigitalPackUrl(true);
                          setStatusMessage(null);
                          try {
                            await adminUpdateStudyKitDigitalPackUrl('');
                            setSavedDigitalPackUrl('');
                            setStatusMessage(
                              'Cleared custom storefront URL — Full Kit now uses Buy Me a Coffee & PayPal.',
                            );
                          } catch (err) {
                            setStatusMessage(
                              err instanceof Error ? err.message : 'Unable to clear URL.',
                            );
                          } finally {
                            setSavingDigitalPackUrl(false);
                          }
                        }}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer whitespace-nowrap"
                      >
                        Reset to Default
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6B5E55]">
                    Active storefront:{' '}
                    <span className="font-mono text-[#2D2622]">
                      {savedDigitalPackUrl || 'Buy Me a Coffee & PayPal Supporter Checkout Modal'}
                    </span>
                  </p>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
