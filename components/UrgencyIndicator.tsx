'use client';

import { AlertTriangle, Clock, CheckCircle, Phone } from 'lucide-react';

interface UrgencyIndicatorProps {
  urgency: 'CRITICAL' | 'URGENT' | 'ROUTINE';
}

export default function UrgencyIndicator({ urgency }: UrgencyIndicatorProps) {
  const config = {
    CRITICAL: {
      bgColor: 'bg-red-50',
      borderColor: 'border-red-500',
      textColor: 'text-red-700',
      iconBg: 'bg-red-100',
      icon: AlertTriangle,
      label: 'CRITICAL',
      message: 'Seek emergency care immediately',
      action: 'Call 911 or go to the nearest ER now',
      showEmergency: true,
    },
    URGENT: {
      bgColor: 'bg-yellow-50',
      borderColor: 'border-yellow-500',
      textColor: 'text-yellow-700',
      iconBg: 'bg-yellow-100',
      icon: Clock,
      label: 'URGENT',
      message: 'Medical attention needed soon',
      action: 'See a doctor within 24 hours',
      showEmergency: false,
    },
    ROUTINE: {
      bgColor: 'bg-green-50',
      borderColor: 'border-green-500',
      textColor: 'text-green-700',
      iconBg: 'bg-green-100',
      icon: CheckCircle,
      label: 'ROUTINE',
      message: 'Monitor your symptoms',
      action: 'Schedule a regular checkup if symptoms persist',
      showEmergency: false,
    },
  };

  const current = config[urgency];
  const Icon = current.icon;

  return (
    <div
      className={`
        ${current.bgColor} border-2 ${current.borderColor} 
        rounded-2xl p-6 shadow-lg transition-all duration-300
      `}
    >
      {/* Header */}
      <div className="flex items-center gap-4 mb-4">
        <div className={`p-3 rounded-full ${current.iconBg}`}>
          <Icon className={`w-8 h-8 ${current.textColor}`} />
        </div>
        <div>
          <h3 className={`text-2xl font-bold ${current.textColor}`}>
            {current.label}
          </h3>
          <p className={`text-sm ${current.textColor} opacity-80`}>
            Urgency Level
          </p>
        </div>
      </div>

      {/* Content */}
      <div className={`${current.textColor} space-y-2`}>
        <p className="font-semibold text-lg">{current.message}</p>
        <p className="text-sm opacity-90">{current.action}</p>
      </div>

      {/* Emergency Call Button for Critical */}
      {current.showEmergency && (
        <div className="mt-4 space-y-3">
          <div className="p-3 bg-red-100 rounded-lg border border-red-200">
            <p className="text-sm font-medium text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              This is a medical emergency. Do not delay seeking care.
            </p>
          </div>
          <a
            href="tel:911"
            className="flex items-center justify-center gap-2 w-full py-3 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 transition-colors"
          >
            <Phone className="w-5 h-5" />
            Call 911
          </a>
        </div>
      )}
    </div>
  );
}