import { useState, useRef, useCallback } from "react";
import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import ChatInterface from "@/components/ChatInterface";
import SettingsModal from "@/components/SettingsModal";

interface Settings {
  apiKey: string;
  systemPrompt: string;
  temperature: number;
  model: string;
}

const DEFAULT_SETTINGS: Settings = {
  apiKey: "",
  systemPrompt:
    "You are a helpful, friendly AI assistant. Answer questions accurately and concisely. Format your responses using Markdown when appropriate.",
  temperature: 0.7,
  model: "meta/llama-3.3-70b-instruct",
};

function getStoredSettings(): Settings {
  try {
    const stored = localStorage.getItem("nim-chat-settings");
    if (stored) {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_SETTINGS;
}

export default function Home() {
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<Settings>(getStoredSettings);
  const chatRef = useRef<HTMLDivElement>(null);

  const scrollToChat = useCallback(() => {
    chatRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const handleSaveSettings = useCallback((newSettings: Settings) => {
    setSettings(newSettings);
    try {
      localStorage.setItem("nim-chat-settings", JSON.stringify(newSettings));
    } catch {
      // ignore
    }
  }, []);

  const handleModelChange = useCallback((model: string) => {
    setSettings((current) => {
      const nextSettings = { ...current, model };
      try {
        localStorage.setItem("nim-chat-settings", JSON.stringify(nextSettings));
      } catch {
        // ignore
      }
      return nextSettings;
    });
  }, []);

  return (
    <div className="min-h-screen bg-black text-white">
      <Header onSettingsClick={() => setShowSettings(true)} />

      {/* Hero Section */}
      <HeroSection onScrollDown={scrollToChat} />

      {/* Chat Interface */}
      <div ref={chatRef} className="relative z-10 bg-black">
        <ChatInterface settings={settings} onModelChange={handleModelChange} />
      </div>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />
    </div>
  );
}
