import { NextResponse } from 'next/server';
import { ai } from '@/lib/gemini';
import { formatSourcesForContext } from '@/lib/podcast-orchestrator';

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'کلید API جیمنای روی سرور تنظیم نشده است. لطفاً در بخش Settings > Secrets مقدار GEMINI_API_KEY را بررسی کنید.',
        },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      notebookTitle?: string;
      question?: string;
      sources?: Array<{ title: string; content: string; selected?: boolean }>;
      history?: Array<{ role: 'user' | 'assistant'; content: string }>;
    };

    const question = body.question?.trim();
    if (!question) {
      return NextResponse.json(
        { error: 'لطفاً پرسش خود را وارد کنید.' },
        { status: 400 }
      );
    }

    const sourcesContext = formatSourcesForContext(body.sources ?? [], 28000);
    if (!sourcesContext) {
      return NextResponse.json(
        { error: 'حداقل یک منبع فعال برای پاسخ‌گویی انتخاب کنید.' },
        { status: 400 }
      );
    }

    const recentHistory = (body.history ?? [])
      .slice(-6)
      .map(
        (m) => `${m.role === 'user' ? 'کاربر' : 'دستیار'}: ${m.content}`
      )
      .join('\n');

    const prompt = [
      recentHistory ? `تاریخچه گفتگو:\n${recentHistory}\n` : '',
      `پرسش کاربر: ${question}`,
    ]
      .filter(Boolean)
      .join('\n');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: `تو دستیار پژوهشی فارسی «نوت‌بوک زنده» برای دفترچه «${
          body.notebookTitle || 'دفترچه پژوهش'
        }» هستی.
فقط بر اساس منابع زیر پاسخ دقیق، منظم و شفاف به زبان فارسی بنویس.
در پایان یا داخل جملات، به نام منبع مرتبط اشاره کن. اگر پاسخی در منابع وجود ندارد، صادقانه بگو در منابع انتخاب‌شده به آن اشاره نشده است.

--- منابع فعال ---
${sourcesContext}`,
      },
    });

    const answer = response.text?.trim();
    if (!answer) {
      return NextResponse.json(
        { error: 'پاسخی از مدل دریافت نشد.' },
        { status: 502 }
      );
    }

    const activeTitles = (body.sources ?? [])
      .filter((s) => s.selected !== false)
      .map((s) => s.title)
      .slice(0, 4);

    return NextResponse.json({
      answer,
      citations: activeTitles,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطای غیرمنتظره';
    return NextResponse.json(
      { error: `خطا در پاسخ‌گویی: ${message}` },
      { status: 500 }
    );
  }
}
