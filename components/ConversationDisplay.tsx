'use client';

import { useEffect, useRef } from 'react';
import { User, Bot, AlertCircle } from 'lucide-react';
import { Message } from '@/lib/types';

interface ConversationDisplayProps {
  messages: Message[];
  isProcessing: boolean;
}

export default function ConversationDisplay({
  messages,
  isProcessing,
}: ConversationDisplayProps) {
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isProcessing]);

  const formatTime = (date: Date) => {
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getUrgencyBadge = (urgency: string) => {
    const styles = {
      CRITICAL: 'bg-red-100 text-red-700 border-red-200',
      URGENT: 'bg-yellow-100 text-yellow-700 border-yellow-200',
      ROUTINE: 'bg-green-100 text-green-700 border-green-200',
    };
    return styles[urgency as keyof typeof styles] || '';
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl h-[600px] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50">
        <h2 className="text-2xl font-bold text-gray-900">Conversation</h2>
        <p className="text-sm text-gray-500 mt-1">
          {messages.length === 0
            ? 'Start by describing your symptoms'
            : `${messages.length} message${messages.length !== 1 ? 's' : ''}`}
        </p>
      </div>

      {/* Messages Container */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Bot className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg font-medium">No messages yet</p>
            <p className="text-sm mt-2">Click the microphone to start</p>
          </div>
        ) : (
          messages.map((message) => (
            <div
              key={message.id}
              className={`flex gap-3 ${
                message.role === 'user' ? 'flex-row-reverse' : 'flex-row'
              }`}
            >
              {/* Avatar */}
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 shadow-md
                  ${message.role === 'user'
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600'
                    : 'bg-gradient-to-br from-purple-500 to-indigo-600'
                  }
                `}
              >
                {message.role === 'user' ? (
                  <User className="w-5 h-5 text-white" />
                ) : (
                  <Bot className="w-5 h-5 text-white" />
                )}
              </div>

              {/* Message Content */}
              <div
                className={`
                  max-w-[75%] rounded-2xl px-4 py-3 shadow-sm
                  ${message.role === 'user'
                    ? 'bg-gradient-to-br from-blue-500 to-blue-600 text-white'
                    : 'bg-gray-100 text-gray-900'
                  }
                `}
              >
                {/* Urgency Badge for Assistant */}
                {message.role === 'assistant' && message.urgency && (
                  <span
                    className={`
                      inline-block px-2 py-0.5 rounded-full text-xs font-semibold mb-2 border
                      ${getUrgencyBadge(message.urgency)}
                    `}
                  >
                    {message.urgency}
                  </span>
                )}

                <p className="text-sm leading-relaxed">{message.content}</p>

                <p
                  className={`
                    text-xs mt-2 opacity-70
                    ${message.role === 'user' ? 'text-blue-100' : 'text-gray-500'}
                  `}
                >
                  {formatTime(message.timestamp)}
                </p>
              </div>
            </div>
          ))
        )}

        {/* Processing Indicator */}
        {isProcessing && (
          <div className="flex gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center shadow-md">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div className="bg-gray-100 rounded-2xl px-4 py-3 shadow-sm">
              <div className="flex gap-1.5">
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Disclaimer Footer */}
      <div className="p-3 bg-amber-50 border-t border-amber-100">
        <div className="flex items-center gap-2 text-amber-700">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <p className="text-xs">
            This is not a substitute for professional medical advice. In emergencies, call 911.
          </p>
        </div>
      </div>
    </div>
  );
}