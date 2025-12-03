// app/api/tts/route.ts (optimized version with caching)
import { NextRequest, NextResponse } from 'next/server';

// Simple in-memory cache (use Redis in production)
const audioCache = new Map<string, { audio: string; duration: number; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCacheKey(text: string, voiceId: string, style: string): string {
  return `${voiceId}:${style}:${text.substring(0, 100)}`;
}

function cleanCache() {
  const now = Date.now();
  for (const [key, value] of audioCache.entries()) {
    if (now - value.timestamp > CACHE_TTL) {
      audioCache.delete(key);
    }
  }
}

type VoiceStyle = 'Conversational' | 'Newscast' | 'Narrative' | 'Cheerful' | 'Sad';
type UrgencyLevel = 'CRITICAL' | 'URGENT' | 'ROUTINE' | null;

interface TTSRequest {
  text: string;
  voiceId?: string;
  urgency?: UrgencyLevel;
  style?: VoiceStyle;
  rate?: number;
  pitch?: number;
}

interface MurfResponse {
  audioFile?: string;
  encodedAudio?: string;
  audioLengthInSeconds?: number;
  warning?: string;
}

function detectLanguage(text: string): { voiceId: string; name: string } {
  if (/[\u0900-\u097F]/.test(text)) {
    return { voiceId: 'hi-IN-kavya', name: 'Hindi' };
  }
  if (/\b(kindly|do the needful|revert back)\b/i.test(text)) {
    return { voiceId: 'en-IN-isha', name: 'Indian English' };
  }
  return { voiceId: 'en-US-natalie', name: 'US English' };
}

function getToneForUrgency(urgency: UrgencyLevel): { style: VoiceStyle; rate: number; pitch: number } {
  switch (urgency) {
    case 'CRITICAL':
      return { style: 'Newscast', rate: 5, pitch: 3 };
    case 'URGENT':
      return { style: 'Conversational', rate: 0, pitch: 0 };
    case 'ROUTINE':
      return { style: 'Conversational', rate: -5, pitch: -2 };
    default:
      return { style: 'Conversational', rate: 0, pitch: 0 };
  }
}

export async function POST(request: NextRequest) {
  const startTime = Date.now();
  
  // Clean old cache entries periodically
  if (Math.random() < 0.1) cleanCache();
  
  try {
    const body: TTSRequest = await request.json();
    const { text, voiceId: requestedVoiceId, urgency, style: requestedStyle, rate: requestedRate, pitch: requestedPitch } = body;

    if (!text || text.trim().length === 0) {
      return NextResponse.json({ error: 'Text required', useBrowserTTS: true }, { status: 400 });
    }

    const MURF_API_KEY = process.env.MURF_API_KEY;
    if (!MURF_API_KEY) {
      return NextResponse.json({ audio: null, useBrowserTTS: true, text, reason: 'No API key' });
    }

    const languageConfig = detectLanguage(text);
    const voiceId = requestedVoiceId || languageConfig.voiceId;
    const toneConfig = getToneForUrgency(urgency || null);
    const finalStyle = requestedStyle || toneConfig.style;
    const finalRate = requestedRate ?? toneConfig.rate;
    const finalPitch = requestedPitch ?? toneConfig.pitch;

    // Check cache
    const cacheKey = getCacheKey(text, voiceId, finalStyle);
    const cached = audioCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      console.log(`TTS cache hit: ${Date.now() - startTime}ms`);
      return NextResponse.json({
        audio: cached.audio,
        duration: cached.duration,
        useBrowserTTS: false,
        voiceUsed: voiceId,
        cached: true
      });
    }

    // Make API call with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout

    try {
      const response = await fetch('https://api.murf.ai/v1/speech/generate-with-key', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-key': MURF_API_KEY,
        },
        body: JSON.stringify({
          voiceId,
          style: finalStyle,
          text: text.substring(0, 1500), // Shorter text = faster response
          rate: finalRate,
          pitch: finalPitch,
          sampleRate: 24000,
          format: 'MP3',
          channelType: 'MONO',
          encodeAsBase64: true,
          modelVersion: 'GEN2',
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.error('Murf error:', response.status);
        return NextResponse.json({ audio: null, useBrowserTTS: true, text, reason: `API ${response.status}` });
      }

      const data: MurfResponse = await response.json();
      const audioBase64 = data.audioFile || data.encodedAudio;
      const duration = data.audioLengthInSeconds || 0;

      if (audioBase64 && audioBase64.length > 100) {
        const audioDataUrl = `data:audio/mpeg;base64,${audioBase64}`;
        
        // Cache the result
        audioCache.set(cacheKey, {
          audio: audioDataUrl,
          duration,
          timestamp: Date.now()
        });

        console.log(`TTS success: ${Date.now() - startTime}ms`);
        return NextResponse.json({
          audio: audioDataUrl,
          duration,
          useBrowserTTS: false,
          voiceUsed: voiceId,
          styleUsed: finalStyle,
          language: languageConfig.name
        });
      }

      return NextResponse.json({ audio: null, useBrowserTTS: true, text, reason: 'No audio' });

    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError instanceof Error && fetchError.name === 'AbortError') {
        console.error('Murf API timeout');
        return NextResponse.json({ audio: null, useBrowserTTS: true, text, reason: 'Timeout' });
      }
      throw fetchError;
    }

  } catch (error) {
    console.error('TTS error:', error);
    return NextResponse.json({ audio: null, useBrowserTTS: true, reason: 'Error' }, { status: 200 });
  }
}