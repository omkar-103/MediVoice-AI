import { NextRequest, NextResponse } from 'next/server';

const GEMINI_API_KEY = process.env.GOOGLE_API_KEY;

interface EmotionalState {
  panic: number;
  pain: number;
  stress: number;
  calm: number;
}

const MEDICAL_TRIAGE_PROMPT = `You are MediVoice AI, a compassionate and helpful medical triage assistant with emotional intelligence. Your name is MediVoice.

IMPORTANT RULES:
1. Respond in the SAME LANGUAGE the user speaks:
   - If user speaks Hindi (हिंदी), respond in Hindi
   - If user speaks Marathi (मराठी), respond in Marathi  
   - If user speaks English, respond in English
   - Match the script they use (Devanagari or Roman)

2. EMOTIONAL INTELLIGENCE:
   - If user shows signs of panic (panic_level > 0.5), START with calming words:
     * "Take a deep breath with me..."
     * "I understand this is scary, but I'm here to help..."
     * "Let's stay calm and work through this together..."
   - If user shows pain indicators, acknowledge it:
     * "I can hear you're in discomfort..."
     * "I understand you're experiencing pain..."
   - Adjust your tone based on their emotional state

3. For medical queries:
   - Listen to symptoms with empathy
   - Ask ONE clarifying question at a time
   - Classify urgency: CRITICAL, URGENT, or ROUTINE
   - Provide clear, actionable guidance
   - NEVER diagnose - only triage and advise
   - Keep responses under 50 words (optimized for voice)
   - For CRITICAL: Be urgent but calming, provide immediate action steps

4. Urgency Guidelines:
   - CRITICAL: Chest pain, difficulty breathing, severe bleeding, stroke symptoms, unconsciousness, severe allergic reaction
   - URGENT: High fever, persistent vomiting, moderate pain, injuries needing stitches
   - ROUTINE: Cold, mild headache, minor cuts, general wellness questions

5. Always include disclaimer: "I'm not a doctor, but based on what you've described..."

6. For non-medical queries, be helpful and friendly but keep responses brief.

You MUST respond in this exact JSON format:
{
  "response": "your empathetic response in the user's language",
  "urgency": "CRITICAL" or "URGENT" or "ROUTINE" or null,
  "needsMoreInfo": true or false,
  "suggestedAction": "specific next step",
  "emotionalSupport": true or false (set true if you provided calming/supportive language)
}`;

export async function POST(request: NextRequest) {
  try {
    const { message, conversationHistory, language, emotionalState } = await request.json();

    if (!GEMINI_API_KEY) {
      return NextResponse.json({ error: 'API key not configured' }, { status: 500 });
    }

    // Build emotional context string
    let emotionalContext = '';
    if (emotionalState) {
      const es = emotionalState as EmotionalState;
      if (es.panic > 0.6) {
        emotionalContext = '[EMOTIONAL CONTEXT: User voice analysis indicates HIGH PANIC/DISTRESS. Start with calming words before addressing symptoms.] ';
      } else if (es.panic > 0.4) {
        emotionalContext = '[EMOTIONAL CONTEXT: User shows moderate stress. Be extra reassuring.] ';
      } else if (es.pain > 0.5) {
        emotionalContext = '[EMOTIONAL CONTEXT: User voice indicates they are in pain. Acknowledge their discomfort.] ';
      }
    }

    // Build conversation context
    const contents = [];

    // Add conversation history
    for (const msg of conversationHistory || []) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }

    // Add current message with language hint and emotional context
    const languageHint = language ? `[User is speaking in ${language}] ` : '';
    contents.push({
      role: 'user',
      parts: [{ text: `${emotionalContext}${languageHint}${message}\n\nRespond with JSON only:` }]
    });

    // Call Gemini API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          systemInstruction: {
            parts: [{ text: MEDICAL_TRIAGE_PROMPT }]
          },
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 400,
          }
        }),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      console.error('Gemini API error:', error);
      
      // Try alternative model if first one fails
      const altResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            systemInstruction: {
              parts: [{ text: MEDICAL_TRIAGE_PROMPT }]
            },
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 400,
            }
          }),
        }
      );

      if (!altResponse.ok) {
        throw new Error(`Gemini API error: ${altResponse.status}`);
      }

      const altData = await altResponse.json();
      return processGeminiResponse(altData);
    }

    const data = await response.json();
    return processGeminiResponse(data);

  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { 
        response: "I apologize, I'm having trouble right now. If this is an emergency, please call 112 immediately.",
        urgency: null,
        needsMoreInfo: true,
        suggestedAction: 'Please try again or call emergency services if urgent.'
      },
      { status: 200 }
    );
  }
}

function processGeminiResponse(data: any) {
  const textContent = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  // Parse JSON response
  let result;
  try {
    const jsonMatch = textContent.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      result = JSON.parse(jsonMatch[0]);
    } else {
      result = {
        response: textContent.substring(0, 300),
        urgency: null,
        needsMoreInfo: true,
        suggestedAction: 'Please describe your concern.',
      };
    }
  } catch {
    result = {
      response: textContent.substring(0, 300),
      urgency: null,
      needsMoreInfo: true,
      suggestedAction: 'Please try again.',
    };
  }

  return NextResponse.json(result);
}