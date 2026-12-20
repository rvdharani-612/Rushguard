import type {AlertMode} from '../types';

export interface AlertDispatchResult {
  spoke: boolean;
  vibrated: boolean;
  reason: string;
}

export function triggerSafetyAlert(params: {
  text: string;
  mode: AlertMode;
  critical: boolean;
  speed: number;
}): AlertDispatchResult {
  const {text, mode, critical, speed} = params;

  let spoke = false;
  let vibrated = false;

  // Vibration / haptic feedback supported across mobile browsers
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    const pattern = critical ? [260, 100, 260, 100, 260] : [140, 80, 140];
    try {
      vibrated = navigator.vibrate(pattern);
    } catch {
      vibrated = false;
    }
  }

  if (mode === 'visual') {
    return {spoke: false, vibrated, reason: 'Visual / vibration only'};
  }

  if (mode === 'conditional') {
    // Stay quiet during low-speed crawling / heavy traffic unless the alert is critical
    const lowTrafficSpeed = speed < 18;
    if (lowTrafficSpeed && !critical) {
      return {
        spoke: false,
        vibrated,
        reason: 'Silent in low-speed traffic (critical only)',
      };
    }
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = critical ? 1.02 : 0.96;
      utterance.pitch = 1.0;
      utterance.volume = 0.9;
      window.speechSynthesis.speak(utterance);
      spoke = true;
    } catch {
      spoke = false;
    }
  }

  return {
    spoke,
    vibrated,
    reason: spoke ? 'Voice alert played' : 'Speech unavailable',
  };
}

export function stopAllVoice(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}

export function playSafetyChime(critical = false): boolean {
  if (typeof window === 'undefined') return false;
  const AudioCtx = window.AudioContext || (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtx) return false;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = critical ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(critical ? 660 : 520, now);
    osc.frequency.exponentialRampToValueAtTime(critical ? 880 : 659, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.16, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 420);
    return true;
  } catch {
    return false;
  }
}

export function testAlertChannel(mode: AlertMode, message: string): AlertDispatchResult {
  if (mode === 'visual') {
    let vibrated = false;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        vibrated = navigator.vibrate([160, 80, 160]);
      } catch {
        vibrated = false;
      }
    }
    return {
      spoke: false,
      vibrated,
      reason: vibrated ? 'Vibration pattern tested (audio muted)' : 'Visual-only mode active (audio muted)',
    };
  }

  playSafetyChime(false);
  const res = triggerSafetyAlert({
    text: message,
    mode,
    critical: mode === 'conditional',
    speed: 35,
  });

  return {
    spoke: res.spoke,
    vibrated: res.vibrated,
    reason: res.spoke ? 'Chime + voice cue played' : 'Chime played (speech unavailable)',
  };
}
