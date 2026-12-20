import {useEffect, useState} from 'react';
import {PhoneCall, X, Copy, Check, Send, AlertTriangle} from 'lucide-react';
import type {RiderCoords} from '../types';

interface SosModalProps {
  open: boolean;
  onClose: () => void;
  coords: RiderCoords;
  contactName: string;
  contactPhone: string;
  helmetOn: boolean;
}

export function SosModal({
  open,
  onClose,
  coords,
  contactName,
  contactPhone,
  helmetOn,
}: SosModalProps) {
  const [countdown, setCountdown] = useState(5);
  const [escalated, setEscalated] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setCountdown(5);
      setEscalated(false);
      setCopied(false);
      return;
    }

    if (escalated) return;

    if (countdown <= 0) {
      setEscalated(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setCountdown((prev) => prev - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [open, countdown, escalated]);

  if (!open) return null;

  const mapUrl = `https://www.openstreetmap.org/?mlat=${coords.lat.toFixed(5)}&mlon=${coords.lng.toFixed(5)}#map=17/${coords.lat.toFixed(5)}/${coords.lng.toFixed(5)}`;
  const timeStr = new Date().toLocaleTimeString(undefined, {hour: '2-digit', minute: '2-digit'});
  const smsBody = `SOS Emergency (${timeStr}): Possible two-wheeler crash detected near GPS ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}. Helmet: ${helmetOn ? 'Yes' : 'No'}. Map: ${mapUrl}`;
  const smsHref = `sms:${encodeURIComponent(contactPhone.replace(/\s+/g, ''))}?body=${encodeURIComponent(smsBody)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(smsBody);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111720] border border-red-500/60 shadow-2xl overflow-hidden">
        <div className="px-5 py-4 bg-red-600/15 border-b border-red-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
            <h2 id="sos-title" className="text-base font-bold text-red-200">
              112 Emergency SOS
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SOS modal"
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Countdown readout */}
          <div className="text-center py-2">
            {!escalated ? (
              <>
                <p className="text-xs text-slate-400 mb-1">
                  Simulated crash check — tap Cancel if you are safe
                </p>
                <div className="text-5xl font-mono font-bold text-red-400 tabular-nums leading-none">
                  {countdown}
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  Auto-alerting {contactName || 'emergency contact'} & preparing 112 dialer
                </p>
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-red-300">
                  Emergency alert ready (simulated)
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  No call was placed automatically in this demo. Use the buttons below to dial 112 or send the GPS SMS.
                </p>
              </>
            )}
          </div>

          {/* Primary dialer CTA */}
          <a
            href="tel:112"
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <PhoneCall className="w-4 h-4" />
            Call 112 Emergency Services
          </a>

          {/* Auto-drafted GPS SMS preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-slate-300">
                Auto-drafted GPS SMS · {contactName}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs font-mono text-slate-200 bg-[#0B1117] border border-slate-800 rounded-lg p-3 leading-relaxed break-words">
              {smsBody}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <a
              href={smsHref}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-700 hover:border-slate-600 text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              Send GPS SMS
            </a>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              Cancel — I&apos;m safe
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
