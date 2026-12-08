import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import type { Express, Response } from 'express';
import { requireFirebaseAuth, type AuthenticatedRequest } from './auth.ts';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ALLOWED_TONES = new Set(['engaging', 'commercial', 'viral_short', 'formal_brand', 'friendly_local']);

export function registerGeminiRoutes(app: Express): void {
  // AI Khmer TikTok Caption Generator
  app.post('/api/ai/khmer-caption', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim().slice(0, 600) : '';
    const tone = typeof req.body?.tone === 'string' && ALLOWED_TONES.has(req.body.tone)
      ? req.body.tone
      : 'engaging';
    const bilingual = Boolean(req.body?.bilingual);
    const targetAudience = typeof req.body?.targetAudience === 'string'
      ? req.body.targetAudience.trim().slice(0, 120)
      : 'Cambodian TikTok audience';

    if (!topic) {
      res.status(400).json({ error: 'Please enter a video topic, product, or idea first.' });
      return;
    }

    try {
      const ai = getAiClient();
      const prompt = [
        'Create a high-performing TikTok caption in natural, idiomatic Khmer (Unicode Khmer script, ភាសាខ្មែរ).',
        `Video Topic / Product Idea: ${topic}`,
        `Tone: ${tone.replace('_', ' ')}`,
        `Target Audience: ${targetAudience}`,
        bilingual
          ? 'Include a concise, natural English companion caption as well.'
          : 'Focus primarily on native Khmer wording and provide a short English gloss for the marketing team.',
        'Optimize for TikTok short-form retention: punchy first-line hook, natural Cambodian phrasing, practical Khmer CTA (comment/save/TikTok Shop link), and relevant Khmer + English TikTok hashtags.',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a senior Cambodian TikTok copywriter specializing in TikTok growth, TikTok Shop, and viral Khmer short-form video hooks in Cambodia. Always write authentic, grammatically accurate Khmer Unicode script.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              hookLine: {
                type: Type.STRING,
                description: 'Attention-grabbing TikTok opening hook in Khmer.',
              },
              khmerCaption: {
                type: Type.STRING,
                description: 'Full ready-to-publish TikTok Khmer caption.',
              },
              englishTranslation: {
                type: Type.STRING,
                description: 'Natural English companion caption or translation.',
              },
              ctaKhmer: {
                type: Type.STRING,
                description: 'Clear TikTok call-to-action line in Khmer.',
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '5 to 8 relevant TikTok hashtags mixing Khmer and English.',
              },
              platformTip: {
                type: Type.STRING,
                description: 'One concise TikTok posting or retention tip.',
              },
            },
            required: ['hookLine', 'khmerCaption', 'englishTranslation', 'ctaKhmer', 'hashtags', 'platformTip'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to generate Khmer caption.';
      console.error('Gemini Khmer caption error:', msg);
      res.status(502).json({ error: msg });
    }
  });

  // AI Khmer TikTok Comment Reply Assistant
  app.post('/api/ai/khmer-reply', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    const commentBody = typeof req.body?.commentBody === 'string' ? req.body.commentBody.trim().slice(0, 600) : '';
    const authorName = typeof req.body?.authorName === 'string' ? req.body.authorName.trim().slice(0, 80) : 'follower';
    const postTitle = typeof req.body?.postTitle === 'string' ? req.body.postTitle.trim().slice(0, 160) : '';

    if (!commentBody) {
      res.status(400).json({ error: 'Comment content is required.' });
      return;
    }

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Draft a polite, friendly TikTok brand reply in Khmer (and a short English version) to this TikTok comment on "${postTitle}":\nCommenter: ${authorName}\nComment: "${commentBody}"`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'You are a courteous Cambodian TikTok community manager replying to real viewer comments. Use warm, respectful Khmer and keep replies concise (1-2 sentences ideal for TikTok comment threads).',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              khmerReply: { type: Type.STRING, description: 'Ready-to-send polite Khmer TikTok reply.' },
              englishReply: { type: Type.STRING, description: 'Concise English equivalent reply.' },
            },
            required: ['khmerReply', 'englishReply'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to draft Khmer reply.';
      console.error('Gemini Khmer reply error:', msg);
      res.status(502).json({ error: msg });
    }
  });
}
