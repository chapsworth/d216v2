import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/api/supabaseClient";
import { useAuth } from "@/lib/AuthContext";
import { hasRole } from "@/lib/roles";
import { createPageUrl } from "@/utils";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, Share2, Check, Maximize2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import QRCode from "qrcode";

/**
 * Full-screen QR slider for an event's Eventbrite URLs.
 *
 * Route: /EventQRCodes?id=<event.id>[&start=full|discount]
 *
 * Two slides:
 *   1. Discount (member / tonight discount URL)   — eventbrite_discount_url
 *   2. Full price (public Eventbrite URL)          — eventbrite_url
 *
 * Falls back gracefully when only one URL is configured. QR data is generated
 * locally with `qrcode` so each event's slides ALWAYS encode that event's
 * exact URLs — there is no shared/global URL anywhere.
 */
export default function EventQRCodes() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const eventId = params.get("id");
  const startSlide = params.get("start") === "full" ? 1 : 0;
  const { user } = useAuth();

  const [index, setIndex] = useState(startSlide);
  const [qrDataUrls, setQrDataUrls] = useState({}); // { discount: dataUrl, full: dataUrl }
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef(null);

  // Staff-only.
  useEffect(() => {
    if (user && !hasRole(user, "volunteer")) {
      navigate(createPageUrl("StaffDashboard"));
    }
  }, [user, navigate]);

  const { data: event, isLoading } = useQuery({
    queryKey: ["event-qr-codes", eventId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("id, title, date, eventbrite_url, eventbrite_discount_url, humanitix_url")
        .eq("id", eventId)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!eventId,
  });

  // Build an ordered list of slides based on what's actually configured.
  const slides = useMemo(() => {
    if (!event) return [];
    const out = [];
    if (event.eventbrite_discount_url) {
      out.push({
        key: "discount",
        label: "50% Off — Members",
        sublabel: "District 216 member discount",
        url: event.eventbrite_discount_url,
        accent: "#10b981", // emerald
      });
    }
    if (event.eventbrite_url) {
      out.push({
        key: "full",
        label: "Buy Tickets",
        sublabel: "Regular price · Eventbrite",
        url: event.eventbrite_url,
        accent: "#3210FC",
      });
    }
    if (event.humanitix_url && !event.eventbrite_url && !event.eventbrite_discount_url) {
      out.push({
        key: "humanitix",
        label: "Humanitix",
        sublabel: "Marquee ticket link",
        url: event.humanitix_url,
        accent: "#727CFF",
      });
    }
    return out;
  }, [event]);

  // Generate a QR for each configured URL. Re-runs whenever `slides` changes —
  // i.e. whenever you navigate to a different event — so codes are always
  // bound to the current event's URLs and never leak between events.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next = {};
      for (const s of slides) {
        try {
          next[s.key] = await QRCode.toDataURL(s.url, {
            errorCorrectionLevel: "M",
            margin: 2,
            width: 1024,
            color: { dark: "#000000", light: "#FFFFFF" },
          });
        } catch (e) {
          console.error("QR generation failed for", s.key, e);
        }
      }
      if (!cancelled) setQrDataUrls(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [slides]);

  // Clamp the active index when slides shrink.
  useEffect(() => {
    if (index >= slides.length) setIndex(0);
  }, [slides.length, index]);

  // Keyboard nav.
  useEffect(() => {
    const handler = (e) => {
      if (slides.length < 2) return;
      if (e.key === "ArrowRight") setIndex((i) => (i + 1) % slides.length);
      else if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + slides.length) % slides.length);
      else if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [slides.length]);

  // Touch swipe.
  const touchStart = useRef(null);
  const onTouchStart = (e) => {
    touchStart.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e) => {
    if (touchStart.current == null || slides.length < 2) return;
    const dx = e.changedTouches[0].clientX - touchStart.current;
    if (Math.abs(dx) > 50) {
      if (dx < 0) setIndex((i) => (i + 1) % slides.length);
      else setIndex((i) => (i - 1 + slides.length) % slides.length);
    }
    touchStart.current = null;
  };

  const current = slides[index];

  const handleCopy = () => {
    if (!current?.url) return;
    navigator.clipboard.writeText(current.url);
    setCopied(true);
    toast.success("URL copied");
    setTimeout(() => setCopied(false), 1500);
  };

  const handleShare = async () => {
    if (!current?.url || !event) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${event.title} — ${current.label}`,
          text: `${event.title} (${current.label})`,
          url: current.url,
        });
      } catch {
        /* user cancelled */
      }
    } else {
      handleCopy();
    }
  };

  const enterFullscreen = async () => {
    try {
      if (containerRef.current?.requestFullscreen) {
        await containerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else {
        setIsFullscreen(true);
      }
    } catch (e) {
      console.warn("Fullscreen denied", e);
      setIsFullscreen(true);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  if (!eventId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#08051a] text-white p-6">
        <div className="text-center">
          <p className="mb-4">No event id provided.</p>
          <Button onClick={() => navigate(createPageUrl("StaffEvents"))}>Back to events</Button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#08051a] text-white">
        Loading…
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#08051a] text-white p-6">
        <div className="text-center">
          <p className="mb-4">Event not found.</p>
          <Button onClick={() => navigate(createPageUrl("StaffEvents"))}>Back to events</Button>
        </div>
      </div>
    );
  }

  if (slides.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#08051a] text-white p-6 text-center">
        <h2 className="text-xl font-semibold mb-2">No ticket URLs configured</h2>
        <p className="text-white/60 mb-6 max-w-md">
          {event.title} doesn't have an Eventbrite or Humanitix URL set yet. Add one in
          the event editor and the QR codes will appear here automatically.
        </p>
        <div className="flex gap-2">
          <Link to={createPageUrl(`EventDetail?id=${event.id}`)}>
            <Button variant="ghost" className="text-white/80">
              <ArrowLeft className="w-4 h-4 mr-2" /> Event detail
            </Button>
          </Link>
          <Link to={createPageUrl("StaffEvents")}>
            <Button>Manage events</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="min-h-screen w-full bg-[#08051a] text-white flex flex-col"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <Link to={createPageUrl(`EventDetail?id=${event.id}`)}>
          <Button variant="ghost" className="text-white/80 hover:text-white">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
        <div className="text-center min-w-0 px-2">
          <p className="text-sm font-semibold truncate">{event.title}</p>
          {event.date && (
            <p className="text-[11px] text-white/50">
              {format(new Date(event.date), "EEE, MMM d · h:mm a")}
            </p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="text-white/80 hover:text-white"
          onClick={enterFullscreen}
          aria-label="Fullscreen"
        >
          <Maximize2 className="w-5 h-5" />
        </Button>
      </div>

      {/* Slide */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
        {/* Prev/next arrows (desktop) */}
        {slides.length > 1 && (
          <>
            <button
              onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
              className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/5 hover:bg-white/10 items-center justify-center"
              aria-label="Previous"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <button
              onClick={() => setIndex((i) => (i + 1) % slides.length)}
              className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/5 hover:bg-white/10 items-center justify-center"
              aria-label="Next"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </>
        )}

        {current && (
          <div className="flex flex-col items-center gap-4 max-w-full">
            {/* Big label so it reads from across the room */}
            <div className="text-center">
              <p
                className="text-3xl md:text-5xl font-bold tracking-tight"
                style={{ color: current.accent }}
              >
                {current.label}
              </p>
              <p className="text-white/60 text-sm md:text-base mt-1">{current.sublabel}</p>
            </div>

            {/* QR */}
            <div
              className="bg-white p-4 md:p-6 rounded-2xl shadow-2xl"
              style={{ boxShadow: `0 0 80px ${current.accent}40` }}
            >
              {qrDataUrls[current.key] ? (
                <img
                  src={qrDataUrls[current.key]}
                  alt={`${event.title} ${current.label} QR code`}
                  className="block w-[min(72vmin,560px)] h-[min(72vmin,560px)]"
                />
              ) : (
                <div className="w-[min(72vmin,560px)] h-[min(72vmin,560px)] flex items-center justify-center text-black/60">
                  Generating…
                </div>
              )}
            </div>

            {/* URL + actions */}
            <div className="flex flex-col items-center gap-2 max-w-full w-full">
              <p className="text-[11px] md:text-xs text-white/40 truncate max-w-[90vw]">
                {current.url}
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                <Button onClick={handleCopy} variant="ghost" className="text-white/80">
                  {copied ? <Check className="w-4 h-4 mr-2" /> : <Copy className="w-4 h-4 mr-2" />}
                  Copy URL
                </Button>
                <Button onClick={handleShare} variant="ghost" className="text-white/80">
                  <Share2 className="w-4 h-4 mr-2" /> Share
                </Button>
                <a href={current.url} target="_blank" rel="noopener noreferrer">
                  <Button variant="ghost" className="text-white/80">Open in browser</Button>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slide indicator + tabs */}
      {slides.length > 1 && (
        <div className="flex items-center justify-center gap-2 pb-6">
          {slides.map((s, i) => (
            <button
              key={s.key}
              onClick={() => setIndex(i)}
              className={`px-4 py-2 rounded-full text-xs font-medium transition ${
                i === index
                  ? "bg-white text-black"
                  : "bg-white/5 text-white/60 hover:bg-white/10"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {!isFullscreen && slides.length > 1 && (
        <p className="text-center text-[11px] text-white/30 pb-3">
          Swipe / arrow keys to switch · {index + 1} of {slides.length}
        </p>
      )}
    </div>
  );
}
