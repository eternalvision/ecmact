import { defineUptimeBar } from '@site/widgets/uptimeBar';
import { defineTeamClock } from '@site/widgets/teamClock';
import { defineRepoPulse } from '@site/widgets/repoPulse';
import { defineReadMeter } from '@site/widgets/readMeter';
import { defineLocalPrice } from '@site/widgets/localPrice';
import { definePriceToggle } from '@site/widgets/priceToggle';
import { defineSlotPicker } from '@site/widgets/slotPicker';
import { defineWaitlistCard } from '@site/widgets/waitlistCard';
import { defineOtpInput } from '@site/widgets/otpInput';
import { definePollCard } from '@site/widgets/pollCard';
import { defineConsentCard } from '@site/widgets/consentCard';
import { defineCartChip } from '@site/widgets/cartChip';
import { defineLaunchCountdown } from '@site/widgets/launchCountdown';
import { defineBeforeAfter } from '@site/widgets/beforeAfter';
import { defineAudioClip } from '@site/widgets/audioClip';
import { defineTestimonialCard } from '@site/widgets/testimonialCard';
import { defineQrShare } from '@site/widgets/qrShare';
import { defineCopyCommand } from '@site/widgets/copyCommand';
import { defineWhatsNew } from '@site/widgets/whatsNew';
import { defineContrastCheck } from '@site/widgets/contrastCheck';
import { definePomodoroTimer } from '@site/widgets/pomodoroTimer';
import { defineRecipeScale } from '@site/widgets/recipeScale';
import { defineAskDock } from '@site/widgets/askDock';
import { defineToastStack } from '@site/widgets/toastStack';
import { defineReaderControls } from '@site/widgets/readerControls';
import { defineScrollBadge } from '@site/widgets/scrollBadge';
import { defineBigStat } from '@site/widgets/bigStat';
import { definePhotoStack } from '@site/widgets/photoStack';

/**
 * Registers every widget of the gallery, each once. The script that host pages load calls it; calling it again
 * does nothing.
 */
export const defineAll = () => {
  const widgets: [string, () => unknown][] = [
    ['uptime-bar', defineUptimeBar],
    ['team-clock', defineTeamClock],
    ['repo-pulse', defineRepoPulse],
    ['read-meter', defineReadMeter],
    ['local-price', defineLocalPrice],
    ['price-toggle', definePriceToggle],
    ['slot-picker', defineSlotPicker],
    ['waitlist-card', defineWaitlistCard],
    ['otp-input', defineOtpInput],
    ['poll-card', definePollCard],
    ['consent-card', defineConsentCard],
    ['cart-chip', defineCartChip],
    ['launch-countdown', defineLaunchCountdown],
    ['before-after', defineBeforeAfter],
    ['audio-clip', defineAudioClip],
    ['testimonial-card', defineTestimonialCard],
    ['qr-share', defineQrShare],
    ['copy-command', defineCopyCommand],
    ['whats-new', defineWhatsNew],
    ['contrast-check', defineContrastCheck],
    ['pomodoro-timer', definePomodoroTimer],
    ['recipe-scale', defineRecipeScale],
    ['ask-dock', defineAskDock],
    ['toast-stack', defineToastStack],
    ['reader-controls', defineReaderControls],
    ['scroll-badge', defineScrollBadge],
    ['big-stat', defineBigStat],
    ['photo-stack', definePhotoStack],
  ];
  widgets.forEach(([name, define]) => {
    if (!customElements.get(name)) define();
  });
};
