'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  urgency?: 'CRITICAL' | 'URGENT' | 'ROUTINE';
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [currentUrgency, setCurrentUrgency] = useState<'CRITICAL' | 'URGENT' | 'ROUTINE' | null>(null);
  const [inputText, setInputText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [selectedLang, setSelectedLang] = useState('en-IN');
  const [showWelcome, setShowWelcome] = useState(true);
  const [windowWidth, setWindowWidth] = useState(0);
  
  // Ambient Mode States
  const [ambientMode, setAmbientMode] = useState(false);
  const [isListeningForWakeWord, setIsListeningForWakeWord] = useState(false);

  // Refs for manual recording
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  
  // Ambient mode specific refs
  const ambientStreamRef = useRef<MediaStream | null>(null);
  const ambientAnalyserRef = useRef<AnalyserNode | null>(null);
  const ambientAudioContextRef = useRef<AudioContext | null>(null);
  const ambientAnimationFrameRef = useRef<number | null>(null);
  
  // State machine for ambient recording
  const ambientStateRef = useRef<'idle' | 'listening' | 'recording' | 'processing'>('idle');
  const ambientRecorderRef = useRef<MediaRecorder | null>(null);
  const ambientChunksRef = useRef<Blob[]>([]);
  const silenceStartRef = useRef<number | null>(null);
  const recordingStartTimeRef = useRef<number | null>(null);

  // Constants for ambient mode
  const SPEECH_THRESHOLD = 0.06; // Audio level threshold for speech detection
  const SILENCE_DURATION = 1800; // 1.8 seconds of silence to stop
  const MIN_RECORDING_DURATION = 800; // Minimum recording duration in ms

  const languages = [
    { code: 'en-IN', name: 'English', flag: '🇮🇳' },
    { code: 'en-US', name: 'English', flag: '🇺🇸' },
    { code: 'hi-IN', name: 'हिंदी', flag: '🇮🇳' },
    { code: 'mr-IN', name: 'मराठी', flag: '🇮🇳' },
  ];

  const urgencyConfig = {
    CRITICAL: {
      gradient: 'from-red-500 via-rose-500 to-pink-500',
      glow: 'shadow-red-500/50',
      bg: 'bg-red-500/10',
      border: 'border-red-500/50',
      text: 'text-red-400',
      icon: '🚨',
      pulse: 'animate-pulse',
    },
    URGENT: {
      gradient: 'from-amber-500 via-orange-500 to-yellow-500',
      glow: 'shadow-amber-500/50',
      bg: 'bg-amber-500/10',
      border: 'border-amber-500/50',
      text: 'text-amber-400',
      icon: '⚠️',
      pulse: '',
    },
    ROUTINE: {
      gradient: 'from-emerald-500 via-green-500 to-teal-500',
      glow: 'shadow-emerald-500/50',
      bg: 'bg-emerald-500/10',
      border: 'border-emerald-500/50',
      text: 'text-emerald-400',
      icon: '✅',
      pulse: '',
    },
  };

  // Handle window width for particles
  useEffect(() => {
    setWindowWidth(window.innerWidth);
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (messages.length > 0) setShowWelcome(false);
  }, [messages]);

  const generateId = () => Math.random().toString(36).substring(2, 15);

  const showStatus = useCallback((message: string, duration = 3000) => {
    setStatusMessage(message);
    if (duration > 0) setTimeout(() => setStatusMessage(''), duration);
  }, []);

  const speakWithBrowserTTS = useCallback((text: string, urgency?: 'CRITICAL' | 'URGENT' | 'ROUTINE' | null) => {
    if ('speechSynthesis' in window && !isMuted) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      
      if (/[\u0900-\u097F]/.test(text)) {
        utterance.lang = 'hi-IN';
      } else {
        utterance.lang = selectedLang;
      }
      
      switch (urgency) {
        case 'CRITICAL':
          utterance.rate = 1.1;
          utterance.pitch = 1.2;
          break;
        case 'URGENT':
          utterance.rate = 1.0;
          utterance.pitch = 1.0;
          break;
        case 'ROUTINE':
          utterance.rate = 0.85;
          utterance.pitch = 0.95;
          break;
        default:
          utterance.rate = 0.9;
          utterance.pitch = 1;
      }
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    }
  }, [isMuted, selectedLang]);

  const playAudio = useCallback(async (
    audioDataUrl: string | null, 
    fallbackText?: string,
    urgency?: 'CRITICAL' | 'URGENT' | 'ROUTINE' | null
  ) => {
    if (isMuted) return;
    
    if (audioDataUrl) {
      setIsSpeaking(true);
      const audio = new Audio(audioDataUrl);
      currentAudioRef.current = audio;
      
      audio.onended = () => { 
        setIsSpeaking(false); 
        currentAudioRef.current = null; 
      };
      
      audio.onerror = () => { 
        setIsSpeaking(false); 
        currentAudioRef.current = null; 
        if (fallbackText) speakWithBrowserTTS(fallbackText, urgency); 
      };
      
      try { 
        await audio.play(); 
      } catch { 
        setIsSpeaking(false); 
        if (fallbackText) speakWithBrowserTTS(fallbackText, urgency); 
      }
    } else if (fallbackText) {
      speakWithBrowserTTS(fallbackText, urgency);
    }
  }, [isMuted, speakWithBrowserTTS]);

  const stopSpeaking = () => {
    if (currentAudioRef.current) { 
      currentAudioRef.current.pause(); 
      currentAudioRef.current = null; 
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
  };

  // Process message
  const processMessage = useCallback(async (userMessage: string) => {
    if (!userMessage.trim()) return;
    
    const userMsg: Message = { 
      id: generateId(), 
      role: 'user', 
      content: userMessage, 
      timestamp: new Date() 
    };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setIsProcessing(true);
    showStatus('Analyzing your symptoms...', 0);

    try {
      const chatResponse = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage,
          conversationHistory: messages.map(m => ({ role: m.role, content: m.content })),
          language: selectedLang,
        }),
      });
      
      const chatData = await chatResponse.json();
      
      const assistantMsg: Message = {
        id: generateId(),
        role: 'assistant',
        content: chatData.response || "I couldn't process that. Please try again.",
        timestamp: new Date(),
        urgency: chatData.urgency,
      };
      
      setMessages(prev => [...prev, assistantMsg]);
      if (chatData.urgency) setCurrentUrgency(chatData.urgency);
      setStatusMessage('');

      showStatus('Generating voice response...', 0);
      const ttsResponse = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: chatData.response,
          urgency: chatData.urgency
        }),
      });
      
      const ttsData = await ttsResponse.json();
      setStatusMessage('');

      if (ttsData.audio && !ttsData.useBrowserTTS) {
        await playAudio(ttsData.audio, chatData.response, chatData.urgency);
      } else {
        await playAudio(null, chatData.response, chatData.urgency);
      }
      
    } catch (error) {
      console.error('Error:', error);
      showStatus('Something went wrong. Please try again.');
      const errorMsg: Message = { 
        id: generateId(), 
        role: 'assistant', 
        content: "I apologize, but I encountered an error. Please try again.", 
        timestamp: new Date() 
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  }, [messages, selectedLang, playAudio, showStatus]);

  // Transcribe audio and process
  const transcribeAndProcess = useCallback(async (audioBlob: Blob) => {
    console.log('transcribeAndProcess called, blob size:', audioBlob.size);
    
    if (audioBlob.size < 1000) {
      console.log('Audio too short, skipping');
      showStatus('Audio too short, please speak longer', 2000);
      return;
    }

    setIsProcessing(true);
    showStatus('Processing your voice...', 0);
    
    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');
      
      console.log('Sending audio for transcription, size:', audioBlob.size, 'type:', audioBlob.type);
      
      const response = await fetch('/api/transcribe', { 
        method: 'POST', 
        body: formData 
      });
      
      const data = await response.json();
      console.log('Transcription result:', data);
      
      if (data.transcript && data.transcript.trim()) {
        setStatusMessage('');
        await processMessage(data.transcript);
      } else {
        showStatus('Could not understand. Please try again.', 3000);
      }
    } catch (error) {
      console.error('Transcription error:', error);
      showStatus('Transcription failed. Please try again.', 3000);
    } finally {
      setIsProcessing(false);
    }
  }, [showStatus, processMessage]);

  // Create a new MediaRecorder for ambient mode
  const createAmbientRecorder = useCallback(() => {
    if (!ambientStreamRef.current) {
      console.error('No ambient stream available');
      return null;
    }

    // Clear previous chunks
    ambientChunksRef.current = [];
    
    try {
      const recorder = new MediaRecorder(ambientStreamRef.current, { 
        mimeType: 'audio/webm;codecs=opus'
      });
      
      recorder.ondataavailable = (event) => {
        console.log('Data available, size:', event.data.size);
        if (event.data.size > 0) {
          ambientChunksRef.current.push(event.data);
        }
      };
      
      recorder.onstop = async () => {
        console.log('Recorder stopped, state:', ambientStateRef.current, 'chunks:', ambientChunksRef.current.length);
        
        // Only process if we were recording (not if manually stopped)
        if (ambientChunksRef.current.length > 0 && ambientStateRef.current === 'processing') {
          const audioBlob = new Blob(ambientChunksRef.current, { type: 'audio/webm' });
          console.log('Created audio blob, size:', audioBlob.size);
          
          // Clear chunks immediately
          ambientChunksRef.current = [];
          
          if (audioBlob.size > 1000) {
            await transcribeAndProcess(audioBlob);
          } else {
            showStatus('Recording too short', 2000);
          }
        }
        
        // Reset to listening state after processing
        if (ambientMode) {
          ambientStateRef.current = 'listening';
          setIsRecording(false);
        }
      };
      
      recorder.onerror = (event) => {
        console.error('Recorder error:', event);
        ambientStateRef.current = 'listening';
        setIsRecording(false);
      };
      
      return recorder;
    } catch (error) {
      console.error('Error creating recorder:', error);
      return null;
    }
  }, [ambientMode, transcribeAndProcess, showStatus]);

  // Stop ambient recording
  const stopAmbientRecording = useCallback(() => {
    console.log('stopAmbientRecording called, current state:', ambientStateRef.current);
    
    if (ambientStateRef.current !== 'recording') {
      return;
    }
    
    // Check minimum recording duration
    if (recordingStartTimeRef.current) {
      const duration = Date.now() - recordingStartTimeRef.current;
      if (duration < MIN_RECORDING_DURATION) {
        console.log('Recording too short, continuing...', duration);
        return;
      }
    }
    
    // Set state to processing before stopping
    ambientStateRef.current = 'processing';
    setIsRecording(false);
    showStatus('Processing...', 0);
    
    if (ambientRecorderRef.current && ambientRecorderRef.current.state === 'recording') {
      console.log('Stopping recorder...');
      ambientRecorderRef.current.stop();
    }
    
    // Reset silence tracking
    silenceStartRef.current = null;
    recordingStartTimeRef.current = null;
  }, [showStatus]);

  // Start ambient recording
  const startAmbientRecording = useCallback(() => {
    console.log('startAmbientRecording called, current state:', ambientStateRef.current);
    
    if (ambientStateRef.current !== 'listening') {
      console.log('Not in listening state, skipping');
      return;
    }
    
    if (isProcessing || isSpeaking) {
      console.log('Processing or speaking, skipping');
      return;
    }

    console.log('Starting ambient recording...');
    
    const recorder = createAmbientRecorder();
    if (!recorder) {
      console.error('Failed to create recorder');
      return;
    }
    
    ambientRecorderRef.current = recorder;
    ambientStateRef.current = 'recording';
    recordingStartTimeRef.current = Date.now();
    silenceStartRef.current = null;
    
    try {
      recorder.start(100); // Collect data every 100ms
      setIsRecording(true);
      showStatus('Listening to you... 🎤', 0);
      console.log('Recording started');
    } catch (error) {
      console.error('Error starting recording:', error);
      ambientStateRef.current = 'listening';
      setIsRecording(false);
    }
  }, [isProcessing, isSpeaking, createAmbientRecorder, showStatus]);

  // Ambient listening loop
  const ambientListeningLoop = useCallback(() => {
    if (!ambientAnalyserRef.current || !ambientMode) {
      return;
    }

    const analyser = ambientAnalyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);
    
    analyser.getByteFrequencyData(dataArray);
    
    // Calculate average audio level
    const average = dataArray.reduce((sum, value) => sum + value, 0) / bufferLength;
    const normalizedLevel = average / 255;
    
    setAudioLevel(normalizedLevel);
    
    const now = Date.now();
    const currentState = ambientStateRef.current;
    
    // State machine logic
    if (currentState === 'listening') {
      // In listening state - wait for speech
      if (!isProcessing && !isSpeaking && normalizedLevel > SPEECH_THRESHOLD) {
        console.log('Speech detected! Level:', normalizedLevel.toFixed(3));
        startAmbientRecording();
      }
    } else if (currentState === 'recording') {
      // In recording state - check for silence
      if (normalizedLevel > SPEECH_THRESHOLD) {
        // Still speaking, reset silence timer
        silenceStartRef.current = null;
      } else {
        // Silence detected
        if (silenceStartRef.current === null) {
          silenceStartRef.current = now;
        } else if (now - silenceStartRef.current > SILENCE_DURATION) {
          console.log('Silence duration exceeded, stopping recording');
          stopAmbientRecording();
        }
      }
    }
    // In 'processing' or 'idle' state, just update audio level visualization
    
    ambientAnimationFrameRef.current = requestAnimationFrame(ambientListeningLoop);
  }, [ambientMode, isProcessing, isSpeaking, startAmbientRecording, stopAmbientRecording]);

  // Start ambient mode
  const startAmbientMode = useCallback(async () => {
    try {
      console.log('Starting ambient mode...');
      showStatus('Initializing ambient listening...', 0);
      
      // Request microphone access
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 16000,
        }
      });
      
      ambientStreamRef.current = stream;
      
      // Create audio context and analyser
      const audioContext = new AudioContext();
      ambientAudioContextRef.current = audioContext;
      
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);
      ambientAnalyserRef.current = analyser;
      
      // Set initial state
      ambientStateRef.current = 'listening';
      setAmbientMode(true);
      setIsListeningForWakeWord(true);
      
      // Start the listening loop after a small delay
      setTimeout(() => {
        console.log('Starting ambient listening loop...');
        ambientAnimationFrameRef.current = requestAnimationFrame(ambientListeningLoop);
      }, 200);
      
      showStatus('🎧 Ambient mode active - Just start speaking!', 3000);
      
    } catch (error) {
      console.error('Error starting ambient mode:', error);
      showStatus('Failed to start ambient mode. Check microphone permissions.', 3000);
      setAmbientMode(false);
    }
  }, [ambientListeningLoop, showStatus]);

  // Stop ambient mode
  const stopAmbientMode = useCallback(() => {
    console.log('Stopping ambient mode...');
    
    // Cancel animation frame
    if (ambientAnimationFrameRef.current) {
      cancelAnimationFrame(ambientAnimationFrameRef.current);
      ambientAnimationFrameRef.current = null;
    }
    
    // Stop any ongoing recording without processing
    if (ambientRecorderRef.current && ambientRecorderRef.current.state === 'recording') {
      ambientStateRef.current = 'idle'; // Set to idle so onstop doesn't process
      ambientRecorderRef.current.stop();
    }
    
    // Close audio context
    if (ambientAudioContextRef.current && ambientAudioContextRef.current.state !== 'closed') {
      ambientAudioContextRef.current.close();
    }
    
    // Stop media stream
    if (ambientStreamRef.current) {
      ambientStreamRef.current.getTracks().forEach(track => track.stop());
    }
    
    // Reset refs
    ambientStreamRef.current = null;
    ambientAnalyserRef.current = null;
    ambientAudioContextRef.current = null;
    ambientRecorderRef.current = null;
    ambientChunksRef.current = [];
    ambientStateRef.current = 'idle';
    silenceStartRef.current = null;
    recordingStartTimeRef.current = null;
    
    // Reset state
    setAmbientMode(false);
    setIsListeningForWakeWord(false);
    setIsRecording(false);
    setAudioLevel(0);
    
    showStatus('Ambient mode disabled', 2000);
  }, [showStatus]);

  // Toggle ambient mode
  const toggleAmbientMode = useCallback(() => {
    if (ambientMode) {
      stopAmbientMode();
    } else {
      startAmbientMode();
    }
  }, [ambientMode, startAmbientMode, stopAmbientMode]);

  // Effect to restart listening loop when processing/speaking ends
  useEffect(() => {
    if (ambientMode && !isProcessing && !isSpeaking && ambientStateRef.current === 'listening') {
      // Ensure the loop is running
      if (!ambientAnimationFrameRef.current) {
        console.log('Restarting ambient listening loop after processing');
        ambientAnimationFrameRef.current = requestAnimationFrame(ambientListeningLoop);
      }
    }
  }, [ambientMode, isProcessing, isSpeaking, ambientListeningLoop]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (ambientAnimationFrameRef.current) {
        cancelAnimationFrame(ambientAnimationFrameRef.current);
      }
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (ambientStreamRef.current) {
        ambientStreamRef.current.getTracks().forEach(track => track.stop());
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
      if (ambientAudioContextRef.current && ambientAudioContextRef.current.state !== 'closed') {
        ambientAudioContextRef.current.close();
      }
    };
  }, []);

  // Manual recording (push-to-talk) - used when ambient mode is off
  const startRecording = async () => {
    // If ambient mode is on, disable it first
    if (ambientMode) {
      stopAmbientMode();
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    try {
      showStatus('Listening...', 0);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: { 
          echoCancellation: true, 
          noiseSuppression: true 
        } 
      });
      streamRef.current = stream;

      const audioContext = new AudioContext();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      analyserRef.current = analyser;

      const updateLevel = () => {
        if (!analyserRef.current) return;
        const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
        analyserRef.current.getByteFrequencyData(dataArray);
        const average = dataArray.reduce((a, b) => a + b) / dataArray.length;
        setAudioLevel(average / 255);
        animationFrameRef.current = requestAnimationFrame(updateLevel);
      };
      updateLevel();

      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => { 
        if (event.data.size > 0) audioChunksRef.current.push(event.data); 
      };
      
      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        // Cleanup
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current);
        }
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
        }
        setAudioLevel(0);
        
        await transcribeAndProcess(audioBlob);
      };

      mediaRecorder.start(100);
      setIsRecording(true);
    } catch (err) {
      console.error('Microphone error:', err);
      showStatus('Unable to access microphone. Please check permissions.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      showStatus('Processing your voice...', 0);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputText.trim() && !isProcessing) processMessage(inputText);
  };

  const downloadChat = () => {
    if (messages.length === 0) return;
    
    const content = `MediVoice AI - Consultation Summary
Date: ${new Date().toLocaleDateString()}
${'='.repeat(50)}

${messages.map(m => `[${m.role === 'user' ? 'Patient' : 'MediVoice'}]${m.urgency ? ` [${m.urgency}]` : ''} ${m.content}`).join('\n\n')}

${'='.repeat(50)}
DISCLAIMER: This is NOT a medical diagnosis.

Powered by Murf Falcon TTS`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medivoice-consultation-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearChat = () => {
    setMessages([]);
    setCurrentUrgency(null);
    setStatusMessage('');
    setShowWelcome(true);
    stopSpeaking();
  };

  // Generate particle positions only on client side
  const particles = windowWidth > 0 ? [...Array(20)].map((_, i) => ({
    id: i,
    initialX: Math.random() * windowWidth,
    initialY: Math.random() * 800,
    targetY: Math.random() * -500,
    duration: Math.random() * 10 + 10,
    delay: Math.random() * 5,
  })) : [];

  return (
    <main className="min-h-screen bg-[#0a0a0f] overflow-hidden relative">
      {/* Animated Background */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-purple-500/20 rounded-full blur-[120px] animate-pulse" />
        <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-blue-500/20 rounded-full blur-[120px] animate-pulse" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-cyan-500/10 rounded-full blur-[150px] animate-pulse" style={{ animationDelay: '2s' }} />
        
        {/* Ambient mode glow effect */}
        {ambientMode && (
          <motion.div
            className="absolute inset-0 bg-gradient-to-r from-green-500/10 via-transparent to-green-500/10"
            animate={{ opacity: [0.3, 0.6, 0.3] }}
            transition={{ duration: 2, repeat: Infinity }}
          />
        )}
        
        {/* Grid Pattern */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px]" />
        
        {/* Floating Particles */}
        {particles.map((particle) => (
          <motion.div
            key={particle.id}
            className="absolute w-1 h-1 bg-white/30 rounded-full"
            initial={{ x: particle.initialX, y: particle.initialY }}
            animate={{
              y: [null, particle.targetY],
              opacity: [0, 1, 0],
            }}
            transition={{
              duration: particle.duration,
              repeat: Infinity,
              delay: particle.delay,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 container mx-auto px-4 py-6 max-w-7xl">
        {/* Header */}
        <motion.header 
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="inline-flex items-center gap-4 mb-4">
            <motion.div 
              className="relative"
              animate={{ rotate: [0, 5, -5, 0] }}
              transition={{ duration: 4, repeat: Infinity }}
            >
              <div className="absolute inset-0 bg-gradient-to-r from-cyan-400 to-purple-400 rounded-2xl blur-2xl opacity-70" />
              <div className="absolute inset-0 bg-white rounded-2xl blur-xl opacity-30" />
              
              <div className="relative p-2 bg-gradient-to-br from-white/30 via-cyan-500/20 to-purple-600/20 rounded-2xl shadow-2xl shadow-cyan-500/30 backdrop-blur-sm border border-white/40">
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/40 via-white/10 to-transparent" />
                
                <img 
                  src="https://res.cloudinary.com/dr59elrhw/image/upload/v1764744262/wbvlbh7nbjaehscfwzwv.jpg"
                  alt="MediVoice AI Logo"
                  className="relative w-16 h-16 object-cover rounded-xl shadow-lg brightness-110 contrast-105"
                />
                
                <div className="absolute inset-0 rounded-2xl bg-gradient-to-tr from-transparent via-white/20 to-white/40 pointer-events-none" />
              </div>
              
              <motion.div
                className="absolute inset-0 rounded-2xl border-2 border-white/30"
                animate={{ 
                  opacity: [0.3, 0.6, 0.3],
                  scale: [1, 1.05, 1]
                }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
              />
            </motion.div>
            
            <div className="text-left">
              <h1 className="text-5xl md:text-6xl font-black">
                <span className="bg-gradient-to-r from-cyan-400 via-blue-400 to-purple-400 bg-clip-text text-transparent drop-shadow-lg">
                  MediVoice
                </span>
                <span className="text-white/90"> AI</span>
              </h1>
              <div className="flex items-center gap-2 mt-1">
                <div className={`h-1.5 w-1.5 rounded-full ${ambientMode ? 'bg-green-400 shadow-green-400/50' : 'bg-emerald-400 shadow-emerald-400/50'} animate-pulse shadow-lg`} />
                <span className="text-sm text-gray-400">
                  {ambientMode 
                    ? `🎧 Ambient Mode - ${ambientStateRef.current === 'recording' ? 'Recording...' : 'Listening...'}` 
                    : 'Powered by Murf Falcon TTS'
                  }
                </span>
              </div>
            </div>
          </div>
          
          <p className="text-gray-400 text-lg">
            Your intelligent 24/7 Medical Triage Assistant
          </p>
        </motion.header>

        {/* Controls */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex flex-wrap items-center justify-center gap-3 mb-8"
        >
          {/* Ambient Mode Toggle */}
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={toggleAmbientMode}
            disabled={isProcessing}
            className={`px-5 py-2 rounded-full text-sm font-medium backdrop-blur-xl border transition-all duration-300 ${
              ambientMode 
                ? 'bg-green-500/20 border-green-500/50 text-green-400 shadow-lg shadow-green-500/20' 
                : 'bg-white/5 border-white/10 text-gray-300 hover:bg-green-500/10 hover:border-green-500/30'
            } ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {ambientMode ? '🎧 Ambient ON' : '🎤 Enable Ambient'}
          </motion.button>

          {/* Language Pills */}
          <div className="flex items-center gap-2 p-1 bg-white/5 backdrop-blur-xl rounded-full border border-white/10">
            {languages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => setSelectedLang(lang.code)}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all duration-300 ${
                  selectedLang === lang.code
                    ? 'bg-gradient-to-r from-cyan-500 to-purple-500 text-white shadow-lg'
                    : 'text-gray-400 hover:text-white hover:bg-white/10'
                }`}
              >
                {lang.flag} {lang.name}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsMuted(!isMuted)}
              className={`px-4 py-2 rounded-full text-sm font-medium backdrop-blur-xl border transition-all duration-300 ${
                isMuted 
                  ? 'bg-red-500/20 border-red-500/50 text-red-400' 
                  : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
              }`}
            >
              {isMuted ? '🔇 Muted' : '🔊 Sound'}
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={downloadChat}
              disabled={messages.length === 0}
              className="px-4 py-2 rounded-full text-sm font-medium bg-white/5 backdrop-blur-xl border border-white/10 text-gray-300 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300"
            >
              📥 Export
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={clearChat}
              disabled={messages.length === 0}
              className="px-4 py-2 rounded-full text-sm font-medium bg-white/5 backdrop-blur-xl border border-white/10 text-gray-300 hover:bg-red-500/20 hover:border-red-500/50 hover:text-red-400 disabled:opacity-30 disabled:cursor-not-allowed transition-all duration-300"
            >
              🗑️ Clear
            </motion.button>
          </div>
        </motion.div>

        {/* Status Message */}
        <AnimatePresence>
          {statusMessage && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className="mb-6 flex justify-center"
            >
              <div className={`px-6 py-3 backdrop-blur-xl rounded-full border ${
                ambientMode && isRecording 
                  ? 'bg-gradient-to-r from-green-500/20 to-emerald-500/20 border-green-500/30' 
                  : 'bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border-cyan-500/30'
              }`}>
                <div className="flex items-center gap-3">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                    className={`w-4 h-4 border-2 ${ambientMode && isRecording ? 'border-green-400' : 'border-cyan-400'} border-t-transparent rounded-full`}
                  />
                  <span className={`font-medium ${ambientMode && isRecording ? 'text-green-300' : 'text-cyan-300'}`}>
                    {statusMessage}
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Left Panel - Voice & Urgency */}
          <motion.div 
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="lg:col-span-4 space-y-6"
          >
            {/* Voice Recorder */}
            <div className="relative group">
              <div className={`absolute inset-0 bg-gradient-to-r ${
                ambientMode ? 'from-green-500/20 to-emerald-500/20' : 'from-cyan-500/20 to-purple-500/20'
              } rounded-3xl blur-xl group-hover:blur-2xl transition-all duration-500`} />
              <div className="relative bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 p-8 overflow-hidden">
                {/* Decorative Elements */}
                <div className="absolute top-0 right-0 w-40 h-40 bg-gradient-to-br from-cyan-500/10 to-transparent rounded-full blur-2xl" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-gradient-to-tr from-purple-500/10 to-transparent rounded-full blur-2xl" />
                
                <h3 className="text-xl font-bold text-white mb-2 relative">
                  {ambientMode ? '🎧 Ambient Listening' : 'Voice Input'}
                </h3>
                <p className="text-gray-400 text-sm mb-8 relative">
                  {ambientMode 
                    ? isRecording 
                      ? 'Recording... pause to submit' 
                      : isProcessing
                        ? 'Processing your message...'
                        : 'Just start speaking naturally!'
                    : 'Speak naturally in your language'
                  }
                </p>
                
                <div className="flex flex-col items-center gap-6 relative">
                  {/* Ambient Mode Visualizer */}
                  {ambientMode && (
                    <div className="relative w-32 h-32 flex items-center justify-center">
                      {/* Ambient rings that respond to audio level */}
                      {[...Array(3)].map((_, i) => (
                        <motion.div
                          key={i}
                          className={`absolute inset-0 rounded-full border-2 ${
                            isRecording ? 'border-green-400/50' : 'border-green-500/30'
                          }`}
                          animate={{ 
                            scale: [1, 1.2 + audioLevel * 0.5 + i * 0.1, 1],
                            opacity: [0.3, 0.1, 0.3]
                          }}
                          transition={{ 
                            duration: 1.5 + i * 0.3, 
                            repeat: Infinity,
                            delay: i * 0.2
                          }}
                        />
                      ))}
                      
                      {/* Center indicator */}
                      <motion.div 
                        className={`w-20 h-20 rounded-full flex items-center justify-center transition-all duration-150 ${
                          isRecording 
                            ? 'bg-gradient-to-br from-green-500/50 to-emerald-600/50' 
                            : isProcessing
                              ? 'bg-gradient-to-br from-purple-500/50 to-pink-600/50'
                              : 'bg-gradient-to-br from-green-500/30 to-emerald-600/30'
                        }`}
                        animate={{ 
                          scale: 1 + audioLevel * 0.5,
                        }}
                        transition={{ duration: 0.1 }}
                      >
                        <span className="text-3xl">
                          {isProcessing ? '⏳' : isRecording ? '🎙️' : '👂'}
                        </span>
                      </motion.div>
                      
                      {/* Audio level indicator ring */}
                      <svg className="absolute inset-0 w-full h-full -rotate-90">
                        <circle
                          cx="64"
                          cy="64"
                          r="58"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                          className="text-green-500/20"
                        />
                        <circle
                          cx="64"
                          cy="64"
                          r="58"
                          stroke="currentColor"
                          strokeWidth="4"
                          fill="none"
                          strokeDasharray={`${audioLevel * 364} 364`}
                          className={`${isRecording ? 'text-green-400' : 'text-green-500/50'} transition-all duration-100`}
                        />
                      </svg>
                    </div>
                  )}
                  
                  {/* Manual Recording Button (when ambient mode is off) */}
                  {!ambientMode && (
                    <motion.button
                      onClick={isRecording ? stopRecording : startRecording}
                      disabled={isProcessing}
                      whileHover={{ scale: isProcessing ? 1 : 1.05 }}
                      whileTap={{ scale: isProcessing ? 1 : 0.95 }}
                      className="relative"
                    >
                      {/* Outer Rings */}
                      {isRecording && (
                        <>
                          <motion.div
                            className="absolute inset-0 rounded-full border-2 border-red-500/50"
                            animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                          />
                          <motion.div
                            className="absolute inset-0 rounded-full border-2 border-red-500/30"
                            animate={{ scale: [1, 2], opacity: [0.3, 0] }}
                            transition={{ duration: 1.5, repeat: Infinity, delay: 0.5 }}
                          />
                        </>
                      )}
                      
                      {/* Button Body */}
                      <div className={`
                        relative w-32 h-32 rounded-full flex items-center justify-center
                        transition-all duration-500 shadow-2xl
                        ${isRecording
                          ? 'bg-gradient-to-br from-red-500 to-rose-600 shadow-red-500/50'
                          : 'bg-gradient-to-br from-cyan-500 via-blue-500 to-purple-600 shadow-cyan-500/30'
                        }
                        ${isProcessing ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                      `}>
                        {/* Audio Level Visualizer */}
                        {isRecording && (
                          <div 
                            className="absolute inset-0 rounded-full bg-white/20 transition-transform duration-75"
                            style={{ transform: `scale(${1 + audioLevel * 0.3})` }}
                          />
                        )}
                        
                        <span className="text-5xl relative z-10">
                          {isProcessing ? '⏳' : isRecording ? '⏹️' : '🎤'}
                        </span>
                      </div>
                    </motion.button>
                  )}

                  {/* Status Text */}
                  <div className="text-center">
                    <p className={`font-medium ${
                      isRecording 
                        ? ambientMode ? 'text-green-400' : 'text-red-400' 
                        : ambientMode ? 'text-green-400' : 'text-gray-300'
                    }`}>
                      {isProcessing 
                        ? 'Processing...' 
                        : isRecording 
                          ? ambientMode 
                            ? 'Recording... pause for 2s to submit' 
                            : 'Recording... Tap to stop'
                          : ambientMode 
                            ? 'Waiting for your voice...' 
                            : 'Tap to speak'
                      }
                    </p>
                    
                    {/* Audio Level Bars */}
                    {(isRecording || (ambientMode && audioLevel > 0.02)) && (
                      <div className="mt-3 flex justify-center gap-1">
                        {[...Array(7)].map((_, i) => (
                          <motion.div
                            key={i}
                            className={`w-1 rounded-full ${
                              isRecording 
                                ? ambientMode ? 'bg-green-400' : 'bg-red-400'
                                : 'bg-green-500/50'
                            }`}
                            animate={{ 
                              height: [
                                8, 
                                8 + Math.random() * audioLevel * 32, 
                                8
                              ] 
                            }}
                            transition={{ 
                              duration: 0.15, 
                              repeat: Infinity, 
                              delay: i * 0.05 
                            }}
                          />
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Speaking Indicator */}
                  <AnimatePresence>
                    {isSpeaking && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.9 }}
                        className="flex items-center gap-3 px-4 py-2 bg-purple-500/20 border border-purple-500/30 rounded-full"
                      >
                        <div className="flex gap-1">
                          {[...Array(4)].map((_, i) => (
                            <motion.div
                              key={i}
                              className="w-1 bg-purple-400 rounded-full"
                              animate={{ height: [8, 16, 8] }}
                              transition={{ duration: 0.4, repeat: Infinity, delay: i * 0.1 }}
                            />
                          ))}
                        </div>
                        <span className="text-purple-300 text-sm font-medium">Speaking</span>
                        <button
                          onClick={stopSpeaking}
                          className="px-2 py-1 bg-purple-500/30 rounded text-xs text-purple-200 hover:bg-purple-500/50 transition-colors"
                        >
                          Stop
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            {/* Urgency Card */}
            <AnimatePresence>
              {currentUrgency && (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 20, scale: 0.95 }}
                  className="relative"
                >
                  <div className={`absolute inset-0 bg-gradient-to-r ${urgencyConfig[currentUrgency].gradient} rounded-3xl blur-xl opacity-30 ${urgencyConfig[currentUrgency].pulse}`} />
                  <div className={`relative ${urgencyConfig[currentUrgency].bg} backdrop-blur-2xl rounded-3xl border ${urgencyConfig[currentUrgency].border} p-6 overflow-hidden`}>
                    <div className="flex items-start gap-4">
                      <div className={`text-4xl ${urgencyConfig[currentUrgency].pulse}`}>
                        {urgencyConfig[currentUrgency].icon}
                      </div>
                      <div className="flex-1">
                        <h3 className={`text-2xl font-bold ${urgencyConfig[currentUrgency].text}`}>
                          {currentUrgency}
                        </h3>
                        <p className="text-gray-300 text-sm mt-1">
                          {currentUrgency === 'CRITICAL' && 'Seek emergency care immediately'}
                          {currentUrgency === 'URGENT' && 'See a doctor within 24 hours'}
                          {currentUrgency === 'ROUTINE' && 'Monitor and schedule if persists'}
                        </p>
                      </div>
                    </div>
                    
                    {currentUrgency === 'CRITICAL' && (
                      <motion.a
                        href="tel:112"
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        className="mt-4 flex items-center justify-center gap-2 w-full py-3 bg-gradient-to-r from-red-500 to-rose-600 text-white rounded-xl font-bold shadow-lg shadow-red-500/30"
                      >
                        📞 Call 112 Now
                      </motion.a>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quick Tips */}
            <div className="bg-white/5 backdrop-blur-xl rounded-2xl border border-white/10 p-5">
              <h4 className="text-white font-semibold mb-3 flex items-center gap-2">
                <span>💡</span> {ambientMode ? 'Ambient Mode Tips' : 'Quick Tips'}
              </h4>
              <ul className="space-y-2 text-sm text-gray-400">
                {ambientMode ? (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400">•</span>
                      Just start speaking - no button needed!
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400">•</span>
                      Pause for 2 seconds to auto-submit
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-green-400">•</span>
                      Speak clearly in a quiet environment
                    </li>
                  </>
                ) : (
                  <>
                    <li className="flex items-start gap-2">
                      <span className="text-cyan-400">•</span>
                      Describe symptoms clearly
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-cyan-400">•</span>
                      Mention duration and severity
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="text-cyan-400">•</span>
                      Include relevant medical history
                    </li>
                  </>
                )}
              </ul>
            </div>
          </motion.div>

          {/* Right Panel - Chat */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="lg:col-span-8"
          >
            <div className="relative h-[650px]">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 rounded-3xl blur-xl" />
              <div className="relative h-full bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 flex flex-col overflow-hidden">
                
                {/* Chat Header */}
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-cyan-500/5 to-purple-500/5">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${ambientMode ? 'bg-green-400' : 'bg-emerald-400'} animate-pulse`} />
                        Conversation
                      </h2>
                      <p className="text-sm text-gray-400 mt-1">
                        {messages.length === 0 
                          ? ambientMode 
                            ? 'Just start speaking to begin!' 
                            : 'Start by describing your symptoms' 
                          : `${messages.length} messages in this session`
                        }
                      </p>
                    </div>
                    {messages.length > 0 && currentUrgency && (
                      <div className={`px-3 py-1 rounded-full text-sm font-medium ${urgencyConfig[currentUrgency].bg} ${urgencyConfig[currentUrgency].text} border ${urgencyConfig[currentUrgency].border}`}>
                        {urgencyConfig[currentUrgency].icon} {currentUrgency}
                      </div>
                    )}
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  <AnimatePresence>
                    {showWelcome && messages.length === 0 && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="flex flex-col items-center justify-center h-full"
                      >
                        <motion.div
                          animate={{ y: [0, -10, 0] }}
                          transition={{ duration: 3, repeat: Infinity }}
                          className="text-8xl mb-6"
                        >
                          🩺
                        </motion.div>
                        <h3 className="text-2xl font-bold text-white mb-2">Welcome to MediVoice AI</h3>
                        <p className="text-gray-400 text-center max-w-md mb-8">
                          {ambientMode 
                            ? "I'm listening! Just start speaking naturally and I'll help assess your symptoms."
                            : "I'm your AI medical triage assistant. Describe your symptoms using voice or text, and I'll help assess their urgency."
                          }
                        </p>
                        <div className="grid grid-cols-3 gap-4 max-w-lg">
                          {[
                            ambientMode ? '🎧 Hands-free' : '🎤 Voice Input', 
                            '🌍 Multi-language', 
                            '⚡ Real-time'
                          ].map((feature, i) => (
                            <motion.div
                              key={feature}
                              initial={{ opacity: 0, y: 20 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.5 + i * 0.1 }}
                              className="text-center p-4 bg-white/5 rounded-2xl border border-white/10"
                            >
                              <span className="text-2xl">{feature.split(' ')[0]}</span>
                              <p className="text-xs text-gray-400 mt-2">{feature.split(' ').slice(1).join(' ')}</p>
                            </motion.div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {messages.map((message, index) => (
                    <motion.div
                      key={message.id}
                      initial={{ opacity: 0, y: 20, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: index * 0.05 }}
                      className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div className={`flex gap-3 max-w-[80%] ${message.role === 'user' ? 'flex-row-reverse' : ''}`}>
                        {/* Avatar */}
                        <div className={`
                          w-10 h-10 rounded-full flex items-center justify-center text-lg flex-shrink-0 shadow-lg
                          ${message.role === 'user'
                            ? 'bg-gradient-to-br from-cyan-500 to-blue-600'
                            : 'bg-gradient-to-br from-purple-500 to-pink-600'
                          }
                        `}>
                          {message.role === 'user' ? '🧑' : '🤖'}
                        </div>
                        
                        {/* Message Bubble */}
                        <div className={`
                          rounded-2xl px-5 py-3 backdrop-blur-xl
                          ${message.role === 'user'
                            ? 'bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/30'
                            : 'bg-white/10 border border-white/10'
                          }
                        `}>
                          {message.urgency && (
                            <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold mb-2 ${urgencyConfig[message.urgency].bg} ${urgencyConfig[message.urgency].text}`}>
                              {urgencyConfig[message.urgency].icon} {message.urgency}
                            </span>
                          )}
                          <p className="text-gray-100 leading-relaxed whitespace-pre-wrap">{message.content}</p>
                          <p className="text-xs text-gray-500 mt-2">
                            {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  ))}

                  {/* Typing Indicator */}
                  <AnimatePresence>
                    {isProcessing && (
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="flex justify-start"
                      >
                        <div className="flex gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-pink-600 flex items-center justify-center text-lg shadow-lg">
                            🤖
                          </div>
                          <div className="bg-white/10 border border-white/10 rounded-2xl px-5 py-4">
                            <div className="flex gap-1.5">
                              {[...Array(3)].map((_, i) => (
                                <motion.div
                                  key={i}
                                  className="w-2 h-2 bg-purple-400 rounded-full"
                                  animate={{ y: [0, -8, 0] }}
                                  transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className="p-4 border-t border-white/10 bg-black/20">
                  <form onSubmit={handleTextSubmit} className="flex gap-3">
                    <input
                      type="text"
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      placeholder={ambientMode ? "Or type here..." : "Type your symptoms here..."}
                      disabled={isProcessing || isRecording}
                      className="flex-1 bg-white/10 border border-white/20 rounded-xl px-5 py-3 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 focus:border-transparent disabled:opacity-50 transition-all"
                    />
                    <motion.button
                      type="submit"
                      disabled={!inputText.trim() || isProcessing || isRecording}
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 disabled:from-gray-600 disabled:to-gray-600 disabled:opacity-50 rounded-xl font-semibold text-white shadow-lg shadow-cyan-500/20 transition-all"
                    >
                      Send
                    </motion.button>
                  </form>
                </div>
              </div>
            </div>

            {/* Disclaimer */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="mt-4 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl"
            >
              <p className="text-sm text-amber-300/80 flex items-center gap-2">
                <span>⚠️</span>
                This is an AI triage tool and not a substitute for professional medical advice. In emergencies, call 112 immediately.
              </p>
            </motion.div>
          </motion.div>
        </div>

        {/* Footer */}
        <motion.footer 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-12 text-center space-y-6"
        >
          <div className="inline-flex items-center gap-4 px-6 py-3 bg-white/5 backdrop-blur-xl rounded-full border border-white/10 hover:bg-white/10 transition-all duration-300">
            <span className="text-gray-400 text-sm font-medium">Built for Techfest 2025-26</span>
            <div className="w-1 h-1 rounded-full bg-purple-500" />
            <span className="text-gray-400 text-sm font-medium">Murf Voice Agent Hackathon</span>
          </div>

          <p className="text-gray-500 text-sm">
            Powered by <span className="text-purple-400 font-semibold">Murf Falcon</span> – the consistently fastest TTS API
          </p>

          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-4 flex-wrap justify-center">
              <a 
                href="https://www.linkedin.com/in/omkar-parelkar/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="group flex items-center gap-2 px-4 py-2 bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 rounded-lg transition-all duration-300 border border-blue-500/20 hover:border-blue-500/40"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
                <span className="text-sm font-medium">Omkar Parelkar</span>
              </a>
              
              <a 
                href="mailto:omkarparelkar@gmail.com"
                className="group flex items-center gap-2 px-4 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 rounded-lg transition-all duration-300 border border-purple-500/20 hover:border-purple-500/40"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span className="text-sm font-medium">Contact</span>
              </a>

              <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="text-sm font-medium">Team ID: Murf-250393</span>
              </div>
            </div>
          </div>

          <p className="text-gray-600 text-xs">
            © 2025 MediVoice AI. All rights reserved.
          </p>
        </motion.footer>
      </div>
    </main>
  );
}