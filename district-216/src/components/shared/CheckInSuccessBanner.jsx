import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, X } from "lucide-react";

/**
 * CheckInSuccessProvider
 * Provides a global slide-down success banner + sound for check-ins.
 *
 * Usage:
 *   const { showCheckInSuccess } = useCheckInSuccess();
 *   showCheckInSuccess({ name: 'Jane Doe', sublabel: 'TDH member' });
 *
 * Behavior:
 *   • Slides down from top of screen
 *   • Plays a short success chime (Web Audio API — no asset needed)
 *   • Auto-dismisses after 3.5s
 *   • Can be dismissed by tapping X, swiping up, or clicking the banner
 */

const CheckInSuccessContext = createContext(null);

export function useCheckInSuccess() {
  const ctx = useContext(CheckInSuccessContext);
  if (!ctx) throw new Error("useCheckInSuccess must be used inside CheckInSuccessProvider");
  return ctx;
}

/** Plays a short two-note success chime via Web Audio API. */
function playChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const tones = [
      { freq: 880, start: 0, duration: 0.12 },   // A5
      { freq: 1318.5, start: 0.1, duration: 0.18 }, // E6
    ];
    tones.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.25, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.05);
    });
    setTimeout(() => ctx.close(), 800);
  } catch {
    /* no-op — sound is best-effort */
  }
}

export function CheckInSuccessProvider({ children }) {
  const [banner, setBanner] = useState(null);
  const timerRef = useRef(null);
  const dragYRef = useRef(0);

  const dismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setBanner(null);
  }, []);

  const showCheckInSuccess = useCallback((payload) => {
    setBanner({ id: Date.now(), ...payload });
    playChime();
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setBanner(null), 3500);
  }, []);

  useEffect(() => () => timerRef.current && clearTimeout(timerRef.current), []);

  return (
    <CheckInSuccessContext.Provider value={{ showCheckInSuccess, dismiss }}>
      {children}
      <AnimatePresence>
        {banner && (
          <motion.div
            key={banner.id}
            initial={{ y: -120, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -120, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 28 }}
            drag="y"
            dragConstraints={{ top: -120, bottom: 0 }}
            dragElastic={0.2}
            onDragEnd={(_, info) => {
              if (info.offset.y < -40 || info.velocity.y < -300) dismiss();
            }}
            onClick={dismiss}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] cursor-pointer w-[min(92vw,420px)]"
            role="status"
            aria-live="polite"
          >
            <div className="d216-glass rounded-2xl bg-gradient-to-r from-emerald-500/90 to-green-600/90 backdrop-blur-md border border-white/20 shadow-2xl px-4 py-3 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center flex-shrink-0">
                <CheckCircle2 className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold text-sm truncate">
                  {banner.title || "Checked in!"}
                </p>
                <p className="text-white/90 text-xs truncate">
                  {banner.name}{banner.sublabel ? ` · ${banner.sublabel}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); dismiss(); }}
                className="w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center flex-shrink-0"
                aria-label="Dismiss"
              >
                <X className="w-4 h-4 text-white" />
              </button>
            </div>
            <p className="text-center text-white/50 text-[10px] mt-1">Swipe up to dismiss</p>
          </motion.div>
        )}
      </AnimatePresence>
    </CheckInSuccessContext.Provider>
  );
}
