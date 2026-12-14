import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, Image as ImageIcon, X } from 'lucide-react';
import { getSunbeamOriginUrl } from '../data/content';
import {
  DirectRoom,
  DirectRoomMessage,
  DirectRoomParticipant,
  DirectRoomStroke,
  LIVE_ROOM_STATIONS,
  fetchRecentDirectRoomStrokes,
} from '../services/directRoomService';
import { PetGrowthStage } from '../services/sunbeamStore';
import { drawHangoutPostcardCanvas } from '../utils/hangoutPostcard';
import { playSfx } from '../utils/sfx';
import {
  buildTwitterIntentUrl,
  copyCanvasPngToClipboard,
  downloadCanvasAsPng,
  releaseCanvasMemory,
  revokeAllTrackedBlobUrls,
} from '../utils/studyAndLyricCards';

interface HangoutPostcardModalProps {
  open: boolean;
  onClose: () => void;
  room: DirectRoom;
  seats: DirectRoomParticipant[];
  messages: DirectRoomMessage[];
  growthStage: PetGrowthStage;
  shareUrl: string;
  translatedHighlight?: string;
}

export function HangoutPostcardModal({
  open,
  onClose,
  room,
  seats,
  messages,
  growthStage,
  shareUrl,
  translatedHighlight,
}: HangoutPostcardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mountedRef = useRef(true);
  const downloadedTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);
  const [strokes, setStrokes] = useState<DirectRoomStroke[]>([]);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'unsupported'>('idle');
  const [downloaded, setDownloaded] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    const canvasAtMount = canvasRef.current;
    return () => {
      mountedRef.current = false;
      if (downloadedTimerRef.current !== null) {
        window.clearTimeout(downloadedTimerRef.current);
        downloadedTimerRef.current = null;
      }
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = null;
      }
      releaseCanvasMemory(canvasAtMount);
      revokeAllTrackedBlobUrls();
    };
  }, []);

  const latestPhotoDataUrl = useMemo(
    () => [...messages].reverse().find((m) => m.photoDataUrl)?.photoDataUrl ?? '',
    [messages],
  );

  // Fetch latest doodle strokes once when modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingExtras(true);
    setCopyStatus('idle');
    setDownloaded(false);

    void fetchRecentDirectRoomStrokes(room.id, room.sketchClearedAtMs)
      .then((fetched) => {
        if (!cancelled) {
          setStrokes(fetched);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingExtras(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, room.id, room.sketchClearedAtMs]);

  // Preload latest room snapshot photo cleanly if present
  useEffect(() => {
    if (!open || !latestPhotoDataUrl) {
      setPhotoImg(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setPhotoImg(img);
    };
    img.onerror = () => {
      if (!cancelled) setPhotoImg(null);
    };
    img.src = latestPhotoDataUrl;
    return () => {
      cancelled = true;
      img.onload = null;
      img.onerror = null;
      img.src = '';
    };
  }, [open, latestPhotoDataUrl]);

  // Render postcard canvas on state updates & release bitmap memory on close/unmount
  useEffect(() => {
    if (!open || !canvasRef.current) {
      revokeAllTrackedBlobUrls();
      return undefined;
    }
    const canvas = canvasRef.current;
    drawHangoutPostcardCanvas(canvas, {
      room,
      seats,
      messages,
      strokes,
      growthStage,
      photoImg,
      translatedHighlight,
    });
    return () => {
      releaseCanvasMemory(canvas);
      revokeAllTrackedBlobUrls();
    };
  }, [open, room, seats, messages, strokes, growthStage, photoImg, translatedHighlight]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const tweetHref = useMemo(() => {
    const stationMeta = LIVE_ROOM_STATIONS.find((s) => s.id === room.radioStationId);
    const stationSnippet =
      room.radioPlaying && stationMeta ? ` listening to ${stationMeta.label}` : '';
    const countLabel = seats.length > 1 ? `${seats.length} of us` : 'hanging out';
    const originFallback = getSunbeamOriginUrl();
    const targetLink = shareUrl || originFallback;
    const text = `Our Sunbeam Hangout Postcard (${countLabel}${stationSnippet})! Join a zero-signup cozy table #vibecheck #longdistance ${targetLink}`;
    return buildTwitterIntentUrl(text);
  }, [room.radioPlaying, room.radioStationId, seats.length, shareUrl]);

  if (!open) return null;

  const handleDownload = async () => {
    if (!canvasRef.current) return;
    const ok = await downloadCanvasAsPng(canvasRef.current, 'sunbeam-hangout-postcard.png');
    if (ok && mountedRef.current) {
      setDownloaded(true);
      playSfx('stage_clear');
      if (downloadedTimerRef.current !== null) {
        window.clearTimeout(downloadedTimerRef.current);
      }
      downloadedTimerRef.current = window.setTimeout(() => {
        if (mountedRef.current) setDownloaded(false);
        downloadedTimerRef.current = null;
      }, 2200);
    }
  };

  const handleCopy = async () => {
    if (!canvasRef.current) return;
    const res = await copyCanvasPngToClipboard(canvasRef.current);
    if (!mountedRef.current) return;
    setCopyStatus(res);
    if (res === 'copied') {
      playSfx('chime');
    }
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      if (mountedRef.current) setCopyStatus('idle');
      copyTimerRef.current = null;
    }, 2600);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Group Hangout Postcard preview"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl border border-[#DFD5C6] bg-[#FFFDF9] p-4 sm:p-6 shadow-xl space-y-4 my-auto min-w-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-[#3A543D] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Group Hangout Postcard</span>
            </p>
            <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#2D2622]">
              Save or Share Your Table Memory
            </h3>
            <p className="text-xs text-[#5C5047] mt-0.5">
              Includes seated friends’ pets &amp; flags, your shared music mood, and latest note/doodle.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close postcard modal"
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[#2D2622] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#E4DACE] bg-[#FAF7F2] p-2 sm:p-3 overflow-hidden">
          <canvas
            ref={canvasRef}
            className="w-full h-auto block rounded-xl"
            aria-label="Rendered Group Hangout Postcard"
          />
          {loadingExtras && (
            <p className="text-[11px] text-[#6B5E55] text-center pt-1.5">
              Adding latest shared doodle strokes...
            </p>
          )}
        </div>

        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#3A543D] hover:bg-[#2E4431] text-[#FFFDF9] text-xs font-semibold cursor-pointer"
              >
                {downloaded ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Saved PNG!</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Download PNG</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DFD5C6] bg-[#FAF7F2] hover:bg-[#F2ECE1] text-xs font-semibold text-[#2D2622] cursor-pointer"
              >
                {copyStatus === 'copied' ? (
                  <>
                    <Check className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
                    <span>Image Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#3A543D]" aria-hidden="true" />
                    <span>Copy Image</span>
                  </>
                )}
              </button>
            </div>

            <a
              href={tweetHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => void handleCopy()}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-[#AC5338] hover:bg-[#96442B] text-[#FFFDF9] text-xs font-semibold w-full sm:w-auto"
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Copy Image + Open X</span>
            </a>
          </div>

          {copyStatus === 'copied' && (
            <p className="text-[11px] font-medium text-[#3A543D] bg-[#E3ECE4]/70 border border-[#C6D8C8] rounded-xl px-3 py-2">
              2x Retina PNG copied! Paste (Ctrl/Cmd + V) directly into your X post.
            </p>
          )}
          {copyStatus === 'unsupported' && (
            <p className="text-[11px] font-medium text-[#7A5410] bg-[#FBF2DC] border border-[#E5D39E] rounded-xl px-3 py-2">
              Image clipboard copy was blocked by this browser—click Download PNG above to attach your card in X.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
