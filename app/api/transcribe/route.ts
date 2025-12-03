import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const audioFile = formData.get('audio') as Blob;

    if (!audioFile) {
      return NextResponse.json({ error: 'No audio file provided' }, { status: 400 });
    }

    const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY;
    
    if (!DEEPGRAM_API_KEY) {
      // Fallback to Google if Deepgram key not available
      return await transcribeWithGoogle(audioFile);
    }

    const arrayBuffer = await audioFile.arrayBuffer();

    // Use Deepgram with multilingual support
    const response = await fetch(
      'https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&detect_language=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${DEEPGRAM_API_KEY}`,
          'Content-Type': 'audio/webm',
        },
        body: arrayBuffer,
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Deepgram error:', errorText);
      // Fallback to Google
      return await transcribeWithGoogle(audioFile);
    }

    const data = await response.json();
    const transcript = data.results?.channels[0]?.alternatives[0]?.transcript || '';
    const confidence = data.results?.channels[0]?.alternatives[0]?.confidence || 0;
    const detectedLanguage = data.results?.channels[0]?.detected_language || 'en';

    return NextResponse.json({ 
      transcript, 
      confidence,
      detectedLanguage 
    });
  } catch (error) {
    console.error('Transcription error:', error);
    return NextResponse.json({ error: 'Transcription failed' }, { status: 500 });
  }
}

// Fallback to Google Speech-to-Text
async function transcribeWithGoogle(audioFile: Blob) {
  const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
  
  if (!GOOGLE_API_KEY) {
    return NextResponse.json({ error: 'No API keys configured' }, { status: 500 });
  }

  const arrayBuffer = await audioFile.arrayBuffer();
  const base64Audio = Buffer.from(arrayBuffer).toString('base64');

  const response = await fetch(
    `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        config: {
          encoding: 'WEBM_OPUS',
          sampleRateHertz: 48000,
          languageCode: 'en-IN',
          alternativeLanguageCodes: ['hi-IN', 'mr-IN'],
          enableAutomaticPunctuation: true,
        },
        audio: { content: base64Audio },
      }),
    }
  );

  if (!response.ok) {
    throw new Error('Google Speech API failed');
  }

  const data = await response.json();
  const transcript = data.results?.[0]?.alternatives?.[0]?.transcript || '';
  const detectedLanguage = data.results?.[0]?.languageCode || 'en-IN';

  return NextResponse.json({ transcript, detectedLanguage });
}