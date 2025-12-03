'use client';

import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface AudioPlayerProps {
  audioUrl: string | null;
  onPlayEnd?: () => void;
}

export default function AudioPlayer({ audioUrl, onPlayEnd }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  useEffect(() => {
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onplay = () => setIsPlaying(true);
      audio.onended = () => {
        setIsPlaying(false);
        onPlayEnd?.();
      };
      audio.onerror = () => {
        setIsPlaying(false);
        console.error('Audio playback error');
      };

      audio.muted = isMuted;
      audio.play().catch((err) => {
        console.error('Failed to play audio:', err);
      });

      return () => {
        audio.pause();
        audio.src = '';
      };
    }
  }, [audioUrl, onPlayEnd, isMuted]);

  const toggleMute = () => {
    setIsMuted(!isMuted);
    if (audioRef.current) {
      audioRef.current.muted = !isMuted;
    }
  };

  return (
    <div className="flex items-center gap-2">
      {isPlaying && (
        <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-100 rounded-full">
          <div className="flex gap-0.5">
            <div className="w-1 h-4 bg-blue-500 rounded-full animate-pulse" />
            <div className="w-1 h-3 bg-blue-500 rounded-full animate-pulse delay-75" />
            <div className="w-1 h-5 bg-blue-500 rounded-full animate-pulse delay-150" />
            <div className="w-1 h-2 bg-blue-500 rounded-full animate-pulse delay-200" />
          </div>
          <span className="text-xs text-blue-700 font-medium">Speaking...</span>
        </div>
      )}
      <button
        onClick={toggleMute}
        className="p-2 rounded-full hover:bg-gray-100 transition-colors"
        aria-label={isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted ? (
          <VolumeX className="w-5 h-5 text-gray-500" />
        ) : (
          <Volume2 className="w-5 h-5 text-gray-500" />
        )}
      </button>
    </div>
  );
}