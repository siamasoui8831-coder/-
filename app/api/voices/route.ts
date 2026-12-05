import { NextResponse } from 'next/server';
import { liveAi } from '@/lib/gemini';
import type { VoiceOption } from '@/lib/types';

const FALLBACK_VOICES: VoiceOption[] = [
  { id: 'Zephyr', display_name: 'Zephyr (گرم و صمیمی - زنانه)', gender: 'female' },
  { id: 'Kore', display_name: 'Kore (شفاف و خبری - زنانه)', gender: 'female' },
  { id: 'Aoede', display_name: 'Aoede (آرام و تحلیلی - زنانه)', gender: 'female' },
  { id: 'Puck', display_name: 'Puck (پرانرژی و پویا - مردانه)', gender: 'male' },
  { id: 'Charon', display_name: 'Charon (عمیق و مستند - مردانه)', gender: 'male' },
  { id: 'Fenrir', display_name: 'Fenrir (قاطع و راوی - مردانه)', gender: 'male' },
];

export async function GET() {
  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json({ voices: FALLBACK_VOICES });
  }

  try {
    const { voices = [] } = await liveAi.voices.list({
      type: ['prebuilt'],
      page_size: 40,
    });

    if (!voices.length) {
      return NextResponse.json({ voices: FALLBACK_VOICES });
    }

    const mapped: VoiceOption[] = voices.slice(0, 30).map((v) => ({
      id: v.id || 'Zephyr',
      display_name: v.display_name || v.id || 'Voice',
      gender: v.gender,
      description: v.description,
    }));

    return NextResponse.json({ voices: mapped });
  } catch {
    return NextResponse.json({ voices: FALLBACK_VOICES });
  }
}
