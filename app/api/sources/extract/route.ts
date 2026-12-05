import { NextResponse } from 'next/server';
import { ai } from '@/lib/gemini';

function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function stripHtmlToText(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  return { title, text: cleaned.slice(0, 22000) };
}

export async function POST(req: Request) {
  try {
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      if (!process.env.GEMINI_API_KEY) {
        return NextResponse.json(
          { error: 'کلید API جیمنای تنظیم نشده است.' },
          { status: 500 }
        );
      }

      const formData = await req.formData();
      const file = formData.get('file');
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: 'فایلی انتخاب نشده است.' },
          { status: 400 }
        );
      }

      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: 'حداکثر حجم مجاز فایل ۱۰ مگابایت است.' },
          { status: 400 }
        );
      }

      const mime = file.type || 'application/octet-stream';
      if (
        mime.startsWith('text/') ||
        file.name.endsWith('.txt') ||
        file.name.endsWith('.md') ||
        file.name.endsWith('.csv')
      ) {
        const text = (await file.text()).trim();
        return NextResponse.json({
          title: file.name.replace(/\.[^.]+$/, ''),
          content: text.slice(0, 30000),
        });
      }

      const bytes = Buffer.from(await file.arrayBuffer());
      const base64 = bytes.toString('base64');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: mime === 'application/octet-stream' ? 'application/pdf' : mime,
                data: base64,
              },
            },
            {
              text: 'کل محتوای متنی و مفاهیم این سند یا تصویر را به صورت دقیق، ساختاریافته و کامل به زبان فارسی استخراج کن تا به عنوان منبع پژوهشی استفاده شود.',
            },
          ],
        },
      });

      const extracted = response.text?.trim();
      if (!extracted) {
        return NextResponse.json(
          { error: 'متنی از این فایل قابل استخراج نبود.' },
          { status: 422 }
        );
      }

      return NextResponse.json({
        title: file.name.replace(/\.[^.]+$/, ''),
        content: extracted,
      });
    }

    const body = (await req.json()) as { url?: string };
    const safeUrl = isSafeExternalUrl(body.url?.trim() || '');
    if (!safeUrl) {
      return NextResponse.json(
        { error: 'نشانی اینترنتی معتبر نیست یا مجاز نمی‌باشد.' },
        { status: 400 }
      );
    }

    const res = await fetch(safeUrl.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; LiveNotebookBot/1.0)',
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `دریافت صفحه ناموفق بود (کد ${res.status}).` },
        { status: 502 }
      );
    }

    const html = await res.text();
    const { title, text } = stripHtmlToText(html);
    if (!text || text.length < 40) {
      return NextResponse.json(
        { error: 'محتوای متنی قابل خواندنی در این نشانی یافت نشد.' },
        { status: 422 }
      );
    }

    return NextResponse.json({
      title: title || safeUrl.hostname,
      content: text,
      url: safeUrl.toString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'خطا در پردازش منبع';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
