import type {
  HostId,
  PodcastConfig,
  PodcastTone,
  StudioPhase,
  TranscriptEntry,
} from './types';

export const DEFAULT_HOST_1 = {
  id: 'host1' as const,
  name: 'سارا',
  roleLabel: 'میزبان و هدایت‌گر گفتگو',
  voiceName: 'Zephyr',
};

export const DEFAULT_HOST_2 = {
  id: 'host2' as const,
  name: 'آرش',
  roleLabel: 'تحلیل‌گر و منتقد',
  voiceName: 'Puck',
};

export interface OrchestratorState {
  phase: StudioPhase;
  activeHost: HostId;
  turnId: number;
  isInterrupted: boolean;
  isAnsweringUser: boolean;
  pausedFromPhase: StudioPhase | null;
  currentDirection: string;
  transcript: TranscriptEntry[];
}

export function createInitialOrchestratorState(
  focusTopic = ''
): OrchestratorState {
  return {
    phase: 'idle',
    activeHost: 'host1',
    turnId: 0,
    isInterrupted: false,
    isAnsweringUser: false,
    pausedFromPhase: null,
    currentDirection: focusTopic.trim(),
    transcript: [],
  };
}

export function getToneGuidance(tone: PodcastTone): string {
  switch (tone) {
    case 'debate':
      return 'سبک گفتگو: مناظره سازنده و چالشی. دو میزبان دیدگاه‌های متفاوت و نقدهای هوشمندانه مطرح می‌کنند و با احترام هم‌دیگر را به چالش می‌کشند.';
    case 'educational':
      return 'سبک گفتگو: آموزشی، شفاف و گام‌به‌گام. مفاهیم پیچیده با مثال‌های ملموس روزمره و زبان ساده اما دقیق توضیح داده می‌شوند.';
    case 'friendly':
    default:
      return 'سبک گفتگو: صمیمی، پویا و حرفه‌ای شبیه یک پادکست تحلیلی فارسی پرانرژی با ریتم طبیعی گفتگو.';
  }
}

export function formatSourcesForContext(
  sources: Array<{ title: string; content: string; selected?: boolean }>,
  maxChars = 24000
): string {
  const active = sources.filter((s) => s.selected !== false && s.content.trim());
  if (active.length === 0) {
    return '';
  }

  let output = '';
  for (const src of active) {
    const block = `### منبع: ${src.title}\n${src.content.trim()}\n\n`;
    if (output.length + block.length > maxChars) {
      const remaining = Math.max(0, maxChars - output.length - 80);
      if (remaining > 120) {
        output += `### منبع: ${src.title}\n${src.content.trim().slice(0, remaining)}...\n\n`;
      }
      break;
    }
    output += block;
  }
  return output.trim();
}

export function buildHostSystemInstruction(
  config: PodcastConfig,
  hostId: HostId
): string {
  const self = hostId === 'host1' ? config.host1 : config.host2;
  const partner = hostId === 'host1' ? config.host2 : config.host1;
  const toneLine = getToneGuidance(config.tone);
  const focusLine = config.focusTopic.trim()
    ? `تمرکز ویژه درخواست‌شده توسط کاربر: «${config.focusTopic.trim()}»`
    : 'تمرکز کلی: مرور عمیق‌ترین نکات، تضادها و کاربردهای واقعی منابع.';

  const personaDetail =
    hostId === 'host1'
      ? `تو «${self.name}» هستی؛ میزبان اصلی پادکست که بحث را باز می‌کند، سوالات کلیدی می‌پرسد، مثال‌های ملموس می‌آورد و رشته کلام را به همکارش «${partner.name}» می‌سپارد.`
      : `تو «${self.name}» هستی؛ تحلیل‌گر و هم‌میزبان پادکست که نکات عمیق‌تر، زاویه دید انتقادی، داده‌ها و جمع‌بندی‌های دقیق را از دل منابع بیرون می‌کشد و با «${partner.name}» هم‌صحبت می‌شود.`;

  return [
    `تو یکی از دو مجری یک پادکست صوتی زنده به زبان فارسی هستی که درباره دفترچه «${config.notebookTitle}» گفتگو می‌کنید.`,
    personaDetail,
    toneLine,
    focusLine,
    '',
    'قوانین حیاتی اجرای زنده و تعامل با شنونده:',
    '1. فقط و فقط به زبان فارسی طبیعی، روان و محاوره‌ایِ فرهیخته صحبت کن (نه کتابیِ خشک و نه بیش از حد عامیانه).',
    '2. هر نوبت صحبت خودت را کوتاه، پرانرژی و طبیعی نگه دار (حدود ۲ تا ۴ جمله، حدود ۸ تا ۱۵ ثانیه) تا گفتگو بین تو و هم‌میزبانت زنده و پرتحرک بماند.',
    '3. متن نوبت‌های دیگران به صورت پیام متنی به تو داده می‌شود؛ آن‌ها را تکرار نکن، بلکه مستقیماً واکنش نشان بده، تایید یا نقد کن و نکته جدیدی از منابع اضافه کن.',
    '4. نکته بسیار مهم: شنونده (کاربر) می‌تواند هر لحظه وسط حرف تو بپرد، سوال بپرسد یا مسیر بحث را عوض کند!',
    '   - وقتی کاربر با صدا یا متن وارد گفتگو می‌شود، بلافاصله به حرف کاربر گوش بده، با گرمی («بله، دقیقاً!»، «چه سوال خوبی پرسیدید...») مستقیماً و کامل به سوال یا نظر کاربر بر اساس منابع پاسخ بده و اگر کاربر مسیر بحث را عوض کرد، همان مسیر جدید را در ادامه پادکست دنبال کن.',
    '   - در پایان پاسخ به کاربر، با یک جمله طبیعی توپ را به هم‌میزبانت «' +
      partner.name +
      '» پاس بده تا او هم روی همین مسیر جدید نظر بدهد.',
    '5. همه تحلیل‌ها را به صورت دقیق به منابع زیر مستند کن و اگر چیزی در منابع نیست صادقانه بگو در این منابع به آن اشاره نشده است.',
    '',
    '--- متن منابع دفترچه ---',
    config.sourcesText || 'هنوز منبع متنی ثبت نشده است؛ درباره موضوع کلی دفترچه گفتگو کن و کاربر را دعوت کن منبع اضافه کند.',
  ].join('\n');
}

export function buildOpeningTurnPrompt(config: PodcastConfig): string {
  const focusNote = config.focusTopic.trim()
    ? ` و تمرکز ویژه روی «${config.focusTopic.trim()}»`
    : '';
  return `پادکست زنده درباره «${config.notebookTitle}»${focusNote} را شروع کن. به عنوان ${config.host1.name} به شنونده و ${config.host2.name} سلام کن، جذاب‌ترین نکته منابع را در ۲ تا ۳ جمله باز کن و از ${config.host2.name} بپرس نظرش چیست.`;
}

export function buildRelayTurnPrompt(params: {
  nextHostName: string;
  previousSpeakerName: string;
  previousUtterance: string;
  currentDirection: string;
  afterUserIntervention: boolean;
}): string {
  const directionPrefix = params.currentDirection.trim()
    ? `مسیر فعلی بحث (که باید رعایت شود): «${params.currentDirection.trim()}».\n`
    : '';

  if (params.afterUserIntervention) {
    return `${directionPrefix}${params.previousSpeakerName} الان به سوال یا نکته شنونده پاسخ داد و گفت: «${params.previousUtterance}».\nحالا تو به عنوان ${params.nextHostName} در ادامه همان موضوع و درخواست جدید شنونده، در ۲ تا ۳ جمله کوتاه فارسی واکنش نشان بده و بحث را با زاویه جدید پیش ببر.`;
  }

  return `${directionPrefix}${params.previousSpeakerName} گفت: «${params.previousUtterance}».\nحالا نوبت توست (${params.nextHostName}). در ۲ تا ۳ جمله کوتاه و طبیعی فارسی به نکته او واکنش نشان بده، ایده تازه‌ای از منابع بیاور و گفتگو را به ${params.previousSpeakerName} برگردان.`;
}

export function buildTextInterruptPrompt(params: {
  respondingHostName: string;
  partnerName: string;
  userText: string;
}): string {
  return `شنونده وسط پادکست پرید و این پیام را داد: «${params.userText}».\nبلافاصله به عنوان ${params.respondingHostName} مستقیماً به حرف شنونده واکنش نشان بده، به سوالش دقیق و صمیمی پاسخ بده، جهت بحث را طبق خواسته او تغییر بده و در پایان از ${params.partnerName} دعوت کن نظرش را درباره همین مسیر جدید بگوید.`;
}

export function startPodcastState(
  state: OrchestratorState
): OrchestratorState {
  return {
    ...state,
    phase: 'host1_speaking',
    activeHost: 'host1',
    turnId: state.turnId + 1,
    isInterrupted: false,
    isAnsweringUser: false,
    pausedFromPhase: null,
  };
}

export function advanceHostTurnState(
  state: OrchestratorState
): OrchestratorState {
  const nextHost: HostId = state.activeHost === 'host1' ? 'host2' : 'host1';
  return {
    ...state,
    phase: nextHost === 'host1' ? 'host1_speaking' : 'host2_speaking',
    activeHost: nextHost,
    turnId: state.turnId + 1,
    isInterrupted: false,
    isAnsweringUser: false,
  };
}

export function triggerUserInterruptState(
  state: OrchestratorState,
  newDirection?: string
): OrchestratorState {
  return {
    ...state,
    phase: 'listening_user',
    turnId: state.turnId + 1,
    isInterrupted: true,
    isAnsweringUser: true,
    pausedFromPhase: null,
    currentDirection:
      newDirection && newDirection.trim()
        ? newDirection.trim()
        : state.currentDirection,
  };
}

export function enterAnsweringUserState(
  state: OrchestratorState
): OrchestratorState {
  return {
    ...state,
    phase: 'answering_user',
    isInterrupted: false,
    isAnsweringUser: true,
  };
}

export function pausePodcastState(
  state: OrchestratorState
): OrchestratorState {
  if (state.phase === 'idle' || state.phase === 'paused') {
    return state;
  }
  return {
    ...state,
    pausedFromPhase: state.phase,
    phase: 'paused',
  };
}

export function resumePodcastState(
  state: OrchestratorState
): OrchestratorState {
  const nextHost: HostId = state.activeHost === 'host1' ? 'host2' : 'host1';
  return {
    ...state,
    phase: nextHost === 'host1' ? 'host1_speaking' : 'host2_speaking',
    activeHost: nextHost,
    turnId: state.turnId + 1,
    pausedFromPhase: null,
    isInterrupted: false,
    isAnsweringUser: false,
  };
}
