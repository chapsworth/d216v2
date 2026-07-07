import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Maximize2, ExternalLink, Copy, Check } from "lucide-react";
import { createPageUrl } from "@/utils";
import { toast } from "sonner";

/**
 * Inline ticket-QR section for an event detail page.
 *
 * Renders one QR per ticket URL the event has configured:
 *   - eventbrite_discount_url -> "50% Off — Members"
 *   - eventbrite_url          -> "Buy Tickets"
 *   - humanitix_url           -> "Humanitix" (only if no Eventbrite urls)
 *
 * Each QR is a tap target that opens the full-screen swipeable slider at
 * /EventQRCodes?id=<event.id>&start=discount|full so staff can show the
 * code on a TV / projector at the door.
 */
export default function EventTicketQRSection({ event }) {
  const [qrs, setQrs] = useState({});
  const [copiedKey, setCopiedKey] = useState(null);

  const slides = useMemo(() => {
    if (!event) return [];
    const out = [];
    if (event.eventbrite_discount_url) {
      out.push({
        key: "discount",
        label: "50% Off — Members",
        sub: "District 216 member discount",
        url: event.eventbrite_discount_url,
        accent: "from-emerald-500/20 to-emerald-500/5",
        ring: "ring-emerald-400/40",
      });
    }
    if (event.eventbrite_url) {
      out.push({
        key: "full",
        label: "Buy Tickets",
        sub: "Regular price · Eventbrite",
        url: event.eventbrite_url,
        accent: "from-[#3210FC]/25 to-[#3210FC]/5",
        ring: "ring-[#727CFF]/40",
      });
    }
    if (
      event.humanitix_url &&
      !event.eventbrite_url &&
      !event.eventbrite_discount_url
    ) {
      out.push({
        key: "humanitix",
        label: "Humanitix",
        sub: "Marquee ticket link",
        url: event.humanitix_url,
        accent: "from-[#727CFF]/25 to-[#727CFF]/5",
        ring: "ring-[#727CFF]/40",
      });
    }
    return out;
  }, [event]);

  // Generate QR data URLs whenever the slide URLs change.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const next = {};
      for (const s of slides) {
        try {
          next[s.key] = await QRCode.toDataURL(s.url, {
            errorCorrectionLevel: "M",
            margin: 2,
            width: 512,
            color: { dark: "#000000", light: "#FFFFFF" },
          });
        } catch (e) {
          console.error("QR gen failed", s.key, e);
        }
      }
      if (!cancelled) setQrs(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [slides]);

  if (!event || slides.length === 0) return null;

  const copy = (key, url) => {
    navigator.clipboard.writeText(url);
    setCopiedKey(key);
    toast.success("Link copied");
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const downloadPng = (key, label) => {
    const dataUrl = qrs[key];
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `${(event.title || "event").replace(/\s+/g, "_")}-${label.replace(/\s+/g, "_")}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white font-semibold">Scan to get tickets</h3>
        <Link
          to={createPageUrl(`EventQRCodes?id=${event.id}`)}
          className="text-xs text-white/60 hover:text-white inline-flex items-center gap-1"
        >
          <Maximize2 className="w-3.5 h-3.5" /> Fullscreen
        </Link>
      </div>

      <div className={`grid gap-3 ${slides.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {slides.map((s) => (
          <Card
            key={s.key}
            className={`d216-glass rounded-xl p-4 bg-gradient-to-br ${s.accent} border-white/10`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="min-w-0">
                <p className="text-white font-semibold text-sm truncate">{s.label}</p>
                <p className="text-[11px] text-white/60 truncate">{s.sub}</p>
              </div>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white/60 hover:text-white"
                aria-label="Open link"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>

            <Link
              to={createPageUrl(`EventQRCodes?id=${event.id}&start=${s.key === "full" ? "full" : "discount"}`)}
              className={`block bg-white rounded-lg p-3 ring-2 ${s.ring} hover:ring-4 transition-all`}
              title="Tap for fullscreen"
            >
              {qrs[s.key] ? (
                <img
                  src={qrs[s.key]}
                  alt={`${s.label} QR code`}
                  className="w-full h-auto block"
                />
              ) : (
                <div className="aspect-square flex items-center justify-center text-black/40 text-xs">
                  Generating…
                </div>
              )}
            </Link>

            <div className="flex gap-2 mt-3">
              <Button
                variant="outline"
                size="sm"
                className="flex-1 bg-white/5 border-white/10 text-white hover:bg-white/10"
                onClick={() => copy(s.key, s.url)}
              >
                {copiedKey === s.key ? (
                  <>
                    <Check className="w-3.5 h-3.5 mr-1" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 mr-1" /> Copy link
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="flex-1 bg-white/5 border-white/10 text-white hover:bg-white/10"
                onClick={() => downloadPng(s.key, s.label)}
                disabled={!qrs[s.key]}
              >
                Download PNG
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
