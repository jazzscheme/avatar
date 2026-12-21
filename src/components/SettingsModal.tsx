"use client";

import React, { useState } from "react";
import { AvatarSettings } from "@/lib/avatar-storage";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AvatarSettings;
  onSaveSettings: (settings: AvatarSettings) => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
}: SettingsModalProps) {
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey);
  const [model, setModel] = useState(settings.model);
  const [yodaWsUrl, setYodaWsUrl] = useState(settings.yodaWsUrl);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...settings,
      geminiApiKey: geminiApiKey.trim(),
      model,
      yodaWsUrl: yodaWsUrl.trim(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-card)] border border-[var(--border-line)] p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--border-line)]">
          <h2 className="font-serif text-base text-[var(--cyan-glow)] font-medium">
            Avatar Companion Settings
          </h2>
          <button
            onClick={onClose}
            className="text-lg text-[var(--text-muted)] hover:text-[var(--text-main)] p-1 hover:bg-[var(--bg-input)] rounded-lg transition-colors cursor-pointer leading-none"
          >
            &times;
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Google Gemini API Key
            </label>
            <input
              type="password"
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
              placeholder="AIzaSy... (or GEMINI_API_KEY env)"
              className="w-full p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-line)] focus:border-[var(--cyan-glow)] outline-none text-xs text-[var(--text-main)] placeholder-[var(--text-faint)] font-mono transition-colors"
            />
            <p className="text-[10px] text-[var(--text-faint)] mt-1">
              Stored securely in your local browser storage.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Model
            </label>
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-line)] focus:border-[var(--cyan-glow)] outline-none text-xs text-[var(--text-main)] transition-colors cursor-pointer"
            >
              <option value="gemini-3.8-flash">Gemini 3.8 Flash (Recommended)</option>
              <option value="gemini-2.5-pro">Gemini 2.5 Pro</option>
              <option value="gemini-2.5-flash">Gemini 2.5 Flash</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[var(--text-muted)] mb-1.5">
              Yoda WebSocket Bridge URL
            </label>
            <input
              type="text"
              value={yodaWsUrl}
              onChange={(e) => setYodaWsUrl(e.target.value)}
              placeholder="ws://localhost:55001"
              className="w-full p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-line)] focus:border-[var(--cyan-glow)] outline-none text-xs text-[var(--text-main)] placeholder-[var(--text-faint)] font-mono transition-colors"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border-line)]">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-input)] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[var(--cyan-glow)] hover:bg-[var(--cyan-soft)] text-[#0f172a] transition-all cursor-pointer"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
