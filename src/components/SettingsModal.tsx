import { useState, useEffect } from "react";
import { X, Eye, EyeOff } from "lucide-react";
import { MODEL_OPTIONS } from "@/lib/models";

interface Settings {
  apiKey: string;
  systemPrompt: string;
  temperature: number;
  model: string;
}

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: Settings;
  onSave: (settings: Settings) => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  settings,
  onSave,
}: SettingsModalProps) {
  const [localSettings, setLocalSettings] = useState<Settings>(settings);
  const [showKey, setShowKey] = useState(false);

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-[#111] border border-white/10 rounded-2xl w-full max-w-lg p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2
            className="text-xl font-semibold text-white"
            style={{ fontFamily: "'Inter', sans-serif", letterSpacing: "-0.5px" }}
          >
            Settings
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* API Key */}
        <div className="mb-5">
          <label className="block text-sm text-gray-400 mb-2">
            NVIDIA API Key
          </label>
          <div className="relative">
            <input
              type={showKey ? "text" : "password"}
              value={localSettings.apiKey}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, apiKey: e.target.value })
              }
              placeholder="nvapi-xxxxxxxxxxxxxxxx"
              className="w-full bg-[#1a1a1a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#76b900]/50 focus:ring-1 focus:ring-[#76b900]/30 transition-all pr-10"
            />
            <button
              onClick={() => setShowKey(!showKey)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300 cursor-pointer"
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-600">
            Get your key from{" "}
            <a
              href="https://build.nvidia.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#76b900] hover:underline"
            >
              build.nvidia.com
            </a>
          </p>
        </div>

        {/* Model Selection */}
        <div className="mb-5">
          <label className="block text-sm text-gray-400 mb-2">Model</label>
          <select
            value={localSettings.model}
            onChange={(e) =>
              setLocalSettings({ ...localSettings, model: e.target.value })
            }
            className="w-full bg-[#1a1a1a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#76b900]/50 focus:ring-1 focus:ring-[#76b900]/30 transition-all appearance-none cursor-pointer"
          >
            {MODEL_OPTIONS.map((m) => (
              <option key={m.value} value={m.value} className="bg-[#1a1a1a]">
                {m.label}
              </option>
            ))}
          </select>
          <p className="mt-2 text-xs text-gray-600">
            These are NVIDIA-backed model IDs. Availability depends on your NVIDIA endpoint and access tier.
          </p>
        </div>

        {/* System Prompt */}
        <div className="mb-5">
          <label className="block text-sm text-gray-400 mb-2">
            System Prompt
          </label>
          <textarea
            value={localSettings.systemPrompt}
            onChange={(e) =>
              setLocalSettings({ ...localSettings, systemPrompt: e.target.value })
            }
            rows={4}
            className="w-full bg-[#1a1a1a] border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#76b900]/50 focus:ring-1 focus:ring-[#76b900]/30 transition-all resize-none"
          />
        </div>

        {/* Temperature */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm text-gray-400">Temperature</label>
            <span className="text-sm text-[#76b900] font-mono">
              {localSettings.temperature.toFixed(1)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.1}
            value={localSettings.temperature}
            onChange={(e) =>
              setLocalSettings({
                ...localSettings,
                temperature: parseFloat(e.target.value),
              })
            }
            className="w-full h-2 bg-[#222] rounded-lg appearance-none cursor-pointer accent-[#76b900]"
          />
          <div className="flex justify-between mt-1">
            <span className="text-xs text-gray-600">Precise</span>
            <span className="text-xs text-gray-600">Creative</span>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3">
          <button
            onClick={() => {
              onSave(localSettings);
              onClose();
            }}
            className="flex-1 bg-[#76b900] hover:bg-[#8cd600] text-black font-medium py-2.5 rounded-lg transition-colors cursor-pointer text-sm"
          >
            Save Changes
          </button>
          <button
            onClick={onClose}
            className="flex-1 bg-transparent hover:bg-white/5 text-gray-400 font-medium py-2.5 rounded-lg border border-white/10 transition-colors cursor-pointer text-sm"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
