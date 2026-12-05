import { NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai } from '@/lib/gemini';
import { formatSourcesForContext } from '@/lib/podcast-orchestrator';

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        {
          error:
            'کلید API جیمنای تنظیم نشده است. لطفاً Settings > Secrets را بررسی کنید.',
        },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      notebookTitle?: string;
      sources?: Array<{ title: string; content: string; selected?: boolean }>;
    };

    const sourcesContext = formatSourcesForContext(body.sources ?? [], 28000);
    if (!sourcesContext) {
      return NextResponse.json(
        { error: 'برای ساخت خلاصه، حداقل یک منبع فعال لازم است.' },
        { status: 400 }
      );
    }

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `بر اساس منابع دفترچه «${
        body.notebookTitle || 'پژوهش'
      }»، یک خلاصه جامع فارسی، ۳ تا ۵ محور کلیدی و ۳ پرسش پیشنهادی جذاب استخراج کن.\n\n${sourcesContext}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'خلاصه ۲ تا ۳ جمله‌ای روان به زبان فارسی',
            },
            keyTopics: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'فهرست ۳ تا ۵ محور کلیدی کوتاه',
            },
            suggestedQuestions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '۳ پرسش هوشمندانه برای گفتگو درباره منابع',
            },
          },
          required: ['summary', 'keyTopics', 'suggestedQuestions'],
        },
      },
    });

    const raw = (response.text ?? '{}').trim();
    const parsed = JSON.parse(raw) as {
      summary?: string;
      keyTopics?: string[];
      suggestedQuestions?: string[];
    };

    return NextResponse.json({
      summary: parsed.summary || 'خلاصه‌ای تولید نشد.',
      keyTopics: Array.isArray(parsed.keyTopics) ? parsed.keyTopics : [],
      suggestedQuestions: Array.isArray(parsed.suggestedQuestions)
        ? parsed.suggestedQuestions
        : [],
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطا در تولید خلاصه';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
