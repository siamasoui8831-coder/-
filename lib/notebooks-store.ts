import type { Notebook, NotebookSource } from './types';

export const NOTEBOOKS_STORAGE_KEY = 'live_notebook_fa_v1';

export const SEED_NOTEBOOKS: Notebook[] = [
  {
    id: 'nb-ai-future',
    title: 'انقلاب هوش مصنوعی و آینده کار در ایران',
    emoji: '🎙️',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-04T14:20:00.000Z',
    sources: [
      {
        id: 'src-ai-1',
        title: 'گزارش تحول مشاغل دانش‌بنیان ۱۴۰۵',
        type: 'text',
        selected: true,
        createdAt: '2026-12-01T09:05:00.000Z',
        content: `بر اساس یافته‌های پژوهش جدید درباره بازار کار دیجیتال در ایران، بیش از ۶۴ درصد تیم‌های نرم‌افزاری، تولید محتوا و طراحی محصول از دستیارهای هوش مصنوعی در چرخه روزمره خود استفاده می‌کنند. با این حال، برخلاف تصور رایج مبنی بر حذف کامل مشاغل، بیشترین رشد تقاضا در نقش‌های «معمار محصول»، «ویراستار هوشمند» و «مهندسان ارزیابی و کیفیت سیستم‌های هوشمند» دیده شده است.
چالش اصلی شرکت‌های ایرانی در سال پیش رو نه دسترسی به ابزار، بلکه بازطراحی جریان کار و آموزش مهارت‌های پرسش‌گری، نقد خروجی مدل‌ها و حفظ اصالت بومی در محتوای فارسی است. سازمان‌هایی که به جای جایگزینی شتاب‌زده نیروها، تیم‌های کوچک‌تر اما چندمهارته را به ابزارهای صوتی و متنی مجهز کرده‌اند، بهره‌وری ۲.۴ برابری را ثبت کرده‌اند.`,
      },
      {
        id: 'src-ai-2',
        title: 'یادداشت تحلیلی: اقتصاد پادکست و رسانه‌های تعاملی',
        type: 'note',
        selected: true,
        createdAt: '2026-12-02T11:30:00.000Z',
        content: `نسل جدید یادگیری صوتی از حالت یک‌طرفه خارج شده است. مخاطبان دیگر نمی‌خواهند صرفاً یک فایل ۴۰ دقیقه‌ای را گوش دهند؛ آن‌ها می‌خواهند هنگام رانندگی یا مطالعه، وسط بحث بپرند، سوال بپرسند، ابهام خود را برطرف کنند و مسیر گفتگو را به سمت نیاز واقعی خودشان ببرند.
در محتوای فارسی، طبیعی بودن لحن، پرهیز از ترجمه‌زدگی و درک ظرافت‌های فرهنگی رمز موفقیت سیستم‌های گفتگومحور زنده است.`,
      },
    ],
    messages: [
      {
        id: 'msg-seed-1',
        role: 'assistant',
        createdAt: '2026-12-04T14:20:00.000Z',
        content:
          'این دفترچه آماده است. می‌توانید از منابع بالا سوال بپرسید یا مستقیماً وارد استودیوی سمت چپ شوید، پادکست زنده دونفره سارا و آرش را پخش کنید و هر لحظه وسط حرفشان بپرید.',
      },
    ],
    guide: {
      summary:
        'این دفترچه به بررسی تاثیر هوش مصنوعی مولد بر ساختار مشاغل دانش‌بنیان در ایران و ظهور رسانه‌های صوتی تعاملی می‌پردازد. داده‌ها نشان می‌دهند به جای حذف کامل نیروها، بهره‌وری ۲.۴ برابری از طریق تیم‌های چابک و چندمهارته محقق می‌شود و آینده آموزش صوتی در تعامل دوطرفه با شنونده نهفته است.',
      keyTopics: [
        'تغییر نقش‌های شغلی از اجرا به معماری و نقد',
        'بهره‌وری ۲.۴ برابری با بازطراحی جریان کار',
        'گذار از پادکست یک‌طرفه به گفتگوی تعاملی زنده',
      ],
      suggestedQuestions: [
        'مهم‌ترین مهارت‌هایی که نیروهای ایرانی باید یاد بگیرند چیست؟',
        'چرا رسانه‌های صوتی تعاملی از پادکست‌های سنتی موثرترند؟',
        'بزرگ‌ترین اشتباه شرکت‌ها در استفاده از هوش مصنوعی چیست؟',
      ],
      generatedAt: '2026-12-04T14:20:00.000Z',
    },
  },
  {
    id: 'nb-deep-work',
    title: 'روانشناسی عادت‌ها و تمرکز عمیق',
    emoji: '🧠',
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-12-03T18:10:00.000Z',
    sources: [
      {
        id: 'src-dw-1',
        title: 'خلاصه اصول کار عمیق و توجه جزئی',
        type: 'text',
        selected: true,
        createdAt: '2026-11-28T10:15:00.000Z',
        content: `پژوهش‌های علوم شناختی نشان می‌دهد هر بار که هنگام انجام یک کار فکری پیام‌رسان یا ایمیل را چک می‌کنیم، پدیده‌ای به نام «باقی‌مانده توجه» (Attention Residue) رخ می‌دهد و تا ۲۳ دقیقه طول می‌کشد تا مغز دوباره به عمق تمرکز قبلی برگردد.
کلید ساختن عادت کار عمیق، اتکا به اراده لحظه‌ای نیست؛ بلکه طراحی محیط بدون اصطکاک، تعیین بلوک‌های زمانی ۹۰ دقیقه‌ای در صبح و داشتن یک آیین مشخص برای شروع و پایان کار است. همچنین استفاده از گفتگوی صوتی برای مرور آموخته‌ها بعد از هر جلسه مطالعه، یادسپاری را تا ۴۰ درصد افزایش می‌دهد.`,
      },
    ],
    messages: [],
    guide: {
      summary:
        'مروری بر مکانیزم «باقی‌مانده توجه»، هزینه ۲۳ دقیقه‌ای حواس‌پرتی‌های دیجیتال و راهکارهای عملی برای ایجاد بلوک‌های ۹۰ دقیقه‌ای تمرکز عمیق.',
      keyTopics: [
        'پدیده باقی‌مانده توجه (Attention Residue)',
        'طراحی محیط به جای تکیه بر اراده',
        'بلوک‌های زمانی ۹۰ دقیقه‌ای و مرور صوتی',
      ],
      suggestedQuestions: [
        'چطور هزینه ۲۳ دقیقه‌ای حواس‌پرتی را در روز کاری کم کنیم؟',
        'تفاوت آیین شروع کار با برنامه‌ریزی سنتی چیست؟',
      ],
      generatedAt: '2026-12-03T18:10:00.000Z',
    },
  },
  {
    id: 'nb-web-arch',
    title: 'معماری سیستم‌های بلادرنگ و وب مدرن',
    emoji: '⚡',
    createdAt: '2026-11-25T16:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    sources: [
      {
        id: 'src-web-1',
        title: 'اصول طراحی جریان صوتی کم‌تاخیر با WebSocket',
        type: 'text',
        selected: true,
        createdAt: '2026-11-25T16:10:00.000Z',
        content: `در اپلیکیشن‌های صوتی تعاملی لحظه‌ای، تاخیر زیر ۳۰۰ تا ۵۰۰ میلی‌ثانیه برای حس مکالمه طبیعی حیاتی است. ارسال بسته‌های صوتی PCM خام با نرخ نمونه‌برداری ۱۶ کیلوهرتز برای ورودی میکروفون و ۲۴ کیلوهرتز برای پخش خروجی، تعادل مناسبی میان کیفیت صدا و پهنای باند ایجاد می‌کند.
علاوه بر این، زمان‌بندی دقیق AudioBufferSourceNode با ثبت nextStartTime جلوی بریدگی یا هم‌پوشانی صدا را می‌گیرد و قابلیت Barge-in باید با خالی کردن فوری صف پخش در لحظه شروع صحبت کاربر پیاده‌سازی شود.`,
      },
    ],
    messages: [],
  },
];

export function createNewNotebook(title: string, emoji = '📓'): Notebook {
  const now = new Date().toISOString();
  return {
    id: `nb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'دفترچه بدون عنوان',
    emoji,
    createdAt: now,
    updatedAt: now,
    sources: [],
    messages: [],
  };
}

export function createSourceItem(params: {
  title: string;
  content: string;
  type: NotebookSource['type'];
  url?: string;
}): NotebookSource {
  return {
    id: `src-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: params.title.trim() || 'منبع جدید',
    content: params.content.trim(),
    type: params.type,
    url: params.url,
    selected: true,
    createdAt: new Date().toISOString(),
  };
}

export function toggleNotebookSource(
  notebook: Notebook,
  sourceId: string
): Notebook {
  return {
    ...notebook,
    updatedAt: new Date().toISOString(),
    sources: notebook.sources.map((src) =>
      src.id === sourceId ? { ...src, selected: !src.selected } : src
    ),
  };
}

export function toggleAllNotebookSources(
  notebook: Notebook,
  selected: boolean
): Notebook {
  return {
    ...notebook,
    updatedAt: new Date().toISOString(),
    sources: notebook.sources.map((src) => ({ ...src, selected })),
  };
}

export function addSourceToNotebook(
  notebook: Notebook,
  source: NotebookSource
): Notebook {
  return {
    ...notebook,
    updatedAt: new Date().toISOString(),
    sources: [source, ...notebook.sources],
  };
}

export function removeSourceFromNotebook(
  notebook: Notebook,
  sourceId: string
): Notebook {
  return {
    ...notebook,
    updatedAt: new Date().toISOString(),
    sources: notebook.sources.filter((src) => src.id !== sourceId),
  };
}

export function filterAndSortNotebooks(
  notebooks: Notebook[],
  query: string,
  sortBy: 'recent' | 'title' | 'sources'
): Notebook[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? notebooks.filter(
        (nb) =>
          nb.title.toLowerCase().includes(q) ||
          nb.sources.some((s) => s.title.toLowerCase().includes(q))
      )
    : [...notebooks];

  return filtered.sort((a, b) => {
    if (sortBy === 'title') {
      return a.title.localeCompare(b.title, 'fa');
    }
    if (sortBy === 'sources') {
      return b.sources.length - a.sources.length;
    }
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
}

export function formatRelativePersianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'امروز';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
    }).format(date);
  } catch {
    return isoDate.slice(0, 10);
  }
}
