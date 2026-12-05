import { GoogleGenAI } from '@google/genai';

const USER_AGENT_HEADER = {
  'User-Agent': 'aistudio-build',
};

// Standard Gemini client for text synthesis, source extraction, and grounded chat
export const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: USER_AGENT_HEADER,
  },
});

// Dedicated v1beta Gemini client for Live API (gemini-4-live) and /voices
export const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: USER_AGENT_HEADER,
  },
});
