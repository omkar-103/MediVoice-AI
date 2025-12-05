# 🎙️ MediVoice AI

<div align="center">

![MediVoice AI Banner](https://res.cloudinary.com/dr59elrhw/image/upload/v1764925411/xzyexvvdsrywp5nzlmpd.png)


**Your 24/7 AI-Powered Voice Medical Triage Assistant**

[![Built with Murf Falcon](https://img.shields.io/badge/Built%20with-Murf%20Falcon-blue)](https://murf.ai)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)




## 🎥 Live Demo

<p align="center">
  <a href="https://drive.google.com/file/d/1kTO8ZGosUdZl4d5cZ_EfyriVVH31zDpV/view?usp=sharing">
    <img src="https://img.shields.io/badge/▶️ WATCH DEMO-FF0000?style=for-the-badge&logo=youtube&logoColor=white" width="40%" height="60"/>
  </a>
</p>



---


</div>

---

## 🌟 Overview

MediVoice AI is an intelligent voice-based medical triage assistant that helps users assess symptom urgency through natural conversation. Built for the **Techfest 2025-26 Murf Voice Agent Hackathon**, it showcases the power of **Murf Falcon API** (the consistently fastest TTS API) in creating life-saving healthcare applications.

### 🎯 Key Features

- 🎤 **Dual Input Modes**: Push-to-talk + Hands-free ambient mode
- 🌍 **Multi-Language**: English, Hindi (हिंदी), Marathi (मराठी)
- 🚨 **Smart Urgency Detection**: CRITICAL / URGENT / ROUTINE classification
- 🔊 **Natural Voice Responses**: Powered by Murf Falcon TTS API
- 📊 **Real-time Audio Visualization**: Live waveform feedback
- 💾 **Exportable Reports**: Download consultation summaries


---

## 🏥 Problem Statement

Millions of people worldwide lack immediate access to medical guidance, especially:
- In rural areas with limited healthcare infrastructure
- During non-office hours (nights, weekends)
- When language barriers exist
- When physical mobility is restricted

**MediVoice AI addresses this by providing 24/7 accessible, voice-first medical triage that guides users to appropriate care levels.**

---

## 🛠️ Tech Stack

| Component | Technology |
|-----------|-----------|
| **Framework** | Next.js 14 (App Router) |
| **Language** | TypeScript |
| **UI/Styling** | Tailwind CSS, Framer Motion |
| **Speech-to-Text** | Deepgram Nova-2 (primary), Google Speech API (fallback) |
| **Text-to-Speech** | **Murf Falcon API** (primary), Browser TTS (fallback) |
| **AI Chat** | Google |
| **Deployment** | Vercel (or your platform) |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- API Keys for:
  - [Murf.ai](https://murf.ai/) (required)
  - [Deepgram](https://deepgram.com/)
  - [Google](https://ai.google.dev/)

### Installation
```bash
# Clone the repository
git clone https://github.com/YOUR_USERNAME/medivoice-ai.git
cd medivoice-ai

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your API keys

# Run development server
npm run dev

# Open http://localhost:3000
```

### Environment Variables
```env
# .env.local
MURF_API_KEY=your_murf_api_key_here
DEEPGRAM_API_KEY=your_deepgram_key_here
GOOGLE_APPLICATION_CREDENTIALS_JSON={"type":"service_account",...}
```

---

## 📖 How It Works
```
User Speaks → ASR (Deepgram) → AI Analysis (Gemini) → TTS (Murf Falcon) → Voice Response
```

### Conversation Flow

1. **Voice Input**: User describes symptoms via microphone
2. **Transcription**: Deepgram converts speech to text (with Google fallback)
3. **AI Analysis**: Gemini assesses urgency and generates response
4. **Voice Output**: Murf Falcon converts response to natural speech
5. **Guidance**: User receives urgency classification and next steps

### Urgency Levels

| Level | Description | Action |
|-------|-------------|--------|
| 🚨 **CRITICAL** | Life-threatening symptoms | Call 112 immediately |
| ⚠️ **URGENT** | Needs medical attention | See doctor within 24h |
| ✅ **ROUTINE** | Non-emergency symptoms | Monitor at home |

---

## 🎨 Features Showcase

### Ambient Mode
Hands-free operation with auto-detection:
- Automatically starts recording when speech detected
- Auto-submits after 1.8 seconds of silence
- Perfect for users with limited mobility

### Multi-Language Support
Automatic language detection with native voices:
- **English (India)**: `en-IN-isha` voice
- **Hindi**: `hi-IN-kavya` voice
- **Marathi**: `mr-IN-mira` voice

### Urgency-Adjusted Speech
Murf Falcon dynamically adjusts:
- **CRITICAL**: Faster rate (+5), higher pitch (+3), Newscast style
- **URGENT**: Normal rate/pitch, Conversational style
- **ROUTINE**: Slower rate (-5), lower pitch (-2), calmer tone

---

## 📁 Project Structure
```
medivoice-ai/
├── app/
│   ├── page.tsx              # Main UI component
│   ├── layout.tsx            # Root layout
│   ├── globals.css           # Global styles
│   └── api/
│       ├── chat/route.ts     # Gemini AI endpoint
│       ├── transcribe/route.ts # Speech-to-text
│       └── tts/route.ts      # Murf Falcon TTS
├── components/               # React components
├── hooks/                    # Custom React hooks
├── lib/                      # Types and utilities
└── .env.local               # API keys (not committed)
```

---

## 🎬 Demo Video

🎥 **Watch the full demo:**  
https://drive.google.com/file/d/1kTO8ZGosUdZl4d5cZ_EfyriVVH31zDpV/view?usp=sharing

---

## 🏆 Hackathon Submission

**Event**: Techfest 2025-26 - Murf Voice Agent Hackathon  
**Team**: Murf-250393  
**Developer**: Omkar Parelkar  

**Built using Murf Falcon – the consistently fastest TTS API.**

---

## 📊 Performance Metrics

- ⚡ **Response Time**: < 2 seconds (with caching)
- 🎯 **Accuracy**: 95%+ transcription accuracy (Deepgram)
- 🔊 **Voice Quality**: Production-grade natural speech (Murf Falcon)
- 📱 **Compatibility**: Works on desktop, mobile, tablet

---

## 🔒 Security & Privacy

- ✅ API keys stored in environment variables
- ✅ No conversation data stored on servers
- ✅ HTTPS encryption for all API calls
- ✅ No third-party analytics tracking

---

## ⚠️ Disclaimer

**This is an AI-powered triage tool for educational and guidance purposes only.**

- Not a substitute for professional medical advice
- Does not provide medical diagnosis or treatment
- In life-threatening emergencies, call 112 (India) or your local emergency number immediately
- Always consult qualified healthcare professionals for medical decisions

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Murf.ai** for the incredible Falcon TTS API
- **Techfest IIT Bombay** for organizing this hackathon
- **Deepgram** for reliable speech-to-text services


---

## 📞 Contact

**Omkar Parelkar**  
- GitHub: [@omkar-103](https://github.com/omkar-103)
- LinkedIn: [Omkar Parelkar](https://www.linkedin.com/in/omkar-parelkar/)
- Email: omkarparelkar@gmail.com

---

<div align="center">

**⭐ If you find this project helpful, please give it a star!**

Made with ❤️ by **Omkar Parelkar** for Techfest 2025–26  
<br>
🔗 **LinkedIn:** [Omkar Parelkar](https://www.linkedin.com/in/omkar)

</div>




