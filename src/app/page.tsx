"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Session,
  Message,
  ContextProfile,
  AvatarSettings,
  INITIAL_SETTINGS,
  createNewSession,
} from "@/lib/avatar-storage";
import { MarkdownContent } from "@/components/MarkdownContent";
import { SettingsModal } from "@/components/SettingsModal";
import { ContextsPane } from "@/components/ContextsPane";
import { SessionsPane } from "@/components/SessionsPane";
import { AvatarGlobeIcon } from "@/components/AvatarGlobeIcon";

export default function AvatarApp() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [trashSessions, setTrashSessions] = useState<Session[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isSessionsOpen, setIsSessionsOpen] = useState(false);
  const [sessionSearchQuery, setSessionSearchQuery] = useState("");

  // Multiple active contexts support, matching Awake's landscapes
  const [contexts, setContexts] = useState<ContextProfile[]>([]);
  const [activeContextIds, setActiveContextIds] = useState<string[]>(["yoda.md"]);
  const [editingContextId, setEditingContextId] = useState<string>("yoda.md");
  const [isContextsOpen, setIsContextsOpen] = useState(false);

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [effort, setEffort] = useState<"low" | "medium" | "high">("low");
  const [inputPrompt, setInputPrompt] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [settings, setSettings] = useState<AvatarSettings>(INITIAL_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleToggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  const loadContexts = async () => {
    try {
      const res = await fetch("/api/contexts");
      const data = await res.json();
      if (data.contexts && Array.isArray(data.contexts)) {
        setContexts(data.contexts);
        if (data.contexts.length > 0 && !editingContextId) {
          setEditingContextId(data.contexts[0].id);
        }
      }
    } catch (err) {
      console.error("Error loading contexts:", err);
    }
  };

  // Initialize from LocalStorage, server-side ~/.avatar/settings.json, and load contexts
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.geminiApiKey) {
          setSettings((prev) => ({ ...prev, ...data }));
        } else {
          const saved = localStorage.getItem("avatar_settings");
          if (saved) {
            try {
              setSettings({ ...INITIAL_SETTINGS, ...JSON.parse(saved) });
            } catch {
              // ignore
            }
          }
        }
      })
      .catch(() => {
        const saved = localStorage.getItem("avatar_settings");
        if (saved) {
          try {
            setSettings({ ...INITIAL_SETTINGS, ...JSON.parse(saved) });
          } catch {
            // ignore
          }
        }
      });

    // Load Sessions
    const savedSessions = localStorage.getItem("avatar_sessions");
    let loadedSessions: Session[] = [];
    if (savedSessions) {
      try {
        loadedSessions = JSON.parse(savedSessions);
      } catch {
        loadedSessions = [];
      }
    }
    if (loadedSessions.length === 0) {
      const initial = createNewSession("New Discussion");
      loadedSessions = [initial];
    }
    setSessions(loadedSessions);
    setActiveSessionId(loadedSessions[0].id);

    // Load Trash
    const savedTrash = localStorage.getItem("avatar_trash");
    if (savedTrash) {
      try {
        setTrashSessions(JSON.parse(savedTrash));
      } catch {
        setTrashSessions([]);
      }
    }

    // Sync session's contexts
    const active = loadedSessions[0];
    if (active) {
      if (Array.isArray(active.contextIds) && active.contextIds.length > 0) {
        setActiveContextIds(active.contextIds);
        setEditingContextId(active.contextIds[0]);
      } else if (active.contextId) {
        setActiveContextIds([active.contextId]);
        setEditingContextId(active.contextId);
      }
    }

    loadContexts();
  }, []);

  // Sync sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem("avatar_sessions", JSON.stringify(sessions));
    }
  }, [sessions]);

  // Sync trash to localStorage
  useEffect(() => {
    localStorage.setItem("avatar_trash", JSON.stringify(trashSessions));
  }, [trashSessions]);

  // Sync settings
  const handleSaveSettings = async (newSettings: AvatarSettings) => {
    setSettings(newSettings);
    localStorage.setItem("avatar_settings", JSON.stringify(newSettings));
    try {
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSettings),
      });
    } catch (err) {
      console.error("Failed to save settings to disk:", err);
    }
  };

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [sessions, isStreaming]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];

  const handleToggleContext = (id: string) => {
    setActiveContextIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      // update active session
      if (activeSession) {
        setSessions((sList) =>
          sList.map((s) =>
            s.id === activeSession.id
              ? { ...s, contextIds: next, contextId: next[0] || "" }
              : s
          )
        );
      }
      return next;
    });
  };

  const handleUpdateContext = async (id: string, content: string) => {
    try {
      await fetch("/api/contexts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, content }),
      });
      setContexts((prev) =>
        prev.map((c) => (c.id === id ? { ...c, content } : c))
      );
    } catch (err) {
      console.error("Error updating context file:", err);
    }
  };

  const handleSendMessage = async () => {
    if (!inputPrompt.trim() || isStreaming || !activeSession) return;

    const userText = inputPrompt.trim();
    setInputPrompt("");

    const userMessage: Message = {
      id: `msg_${Date.now()}`,
      role: "user",
      content: userText,
      timestamp: Date.now(),
    };

    const assistantPlaceholderId = `msg_${Date.now() + 1}`;
    const initialAssistantMessage: Message = {
      id: assistantPlaceholderId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
    };

    const updatedMessages = [...activeSession.messages, userMessage];

    const newTitle =
      activeSession.messages.length === 0
        ? userText.slice(0, 32) + (userText.length > 32 ? "..." : "")
        : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? {
              ...s,
              title: newTitle,
              contextIds: activeContextIds,
              updatedAt: Date.now(),
              messages: [...updatedMessages, initialAssistantMessage],
            }
          : s
      )
    );

    setIsStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: updatedMessages,
          contextIds: activeContextIds,
          apiKey: settings.geminiApiKey,
          model: settings.model,
          thinkingEffort: effort,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Streaming request failed");
      }

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let streamedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        streamedText += chunk;

        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === assistantPlaceholderId ? { ...m, content: streamedText } : m
                  ),
                }
              : s
          )
        );
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Error receiving reply";
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === assistantPlaceholderId
                    ? { ...m, content: `*(Error: ${errMsg})*` }
                    : m
                ),
              }
            : s
        )
      );
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleNewSession = () => {
    const s = createNewSession();
    s.contextIds = activeContextIds;
    setSessions((prev) => [s, ...prev]);
    setActiveSessionId(s.id);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = sessions.find((s) => s.id === id);
    if (!target) return;

    setSessions((prev) => prev.filter((s) => s.id !== id));
    setTrashSessions((prev) => [target, ...prev]);

    if (activeSessionId === id) {
      const remaining = sessions.filter((s) => s.id !== id);
      if (remaining.length > 0) {
        setActiveSessionId(remaining[0].id);
      } else {
        const fresh = createNewSession();
        fresh.contextIds = activeContextIds;
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
      }
    }
  };

  const handleRestoreSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = trashSessions.find((s) => s.id === id);
    if (!target) return;

    setTrashSessions((prev) => prev.filter((s) => s.id !== id));
    setSessions((prev) => [target, ...prev]);
    setActiveSessionId(target.id);
  };

  const handlePurgeSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTrashSessions((prev) => prev.filter((s) => s.id !== id));
  };

  const handleEmptyTrash = () => {
    setTrashSessions([]);
  };

  const getActiveContextsSummary = () => {
    if (activeContextIds.length === 0) return "No Context";
    const selected = contexts.filter((c) => activeContextIds.includes(c.id));
    if (selected.length === 0) return "Not Found";
    return selected.map((c) => c.name || c.id.replace(/\.md$/, "")).join(", ");
  };

  return (
    <div className="flex h-screen w-full flex-col bg-[var(--bg-avatar)] text-[var(--text-main)] overflow-hidden">
      {/* Top Bar / Header - Awake-style top bar */}
      <header className="flex h-14 items-center justify-between border-b border-[var(--border-line)] px-6 bg-[var(--bg-avatar)]/90 backdrop-blur-md z-40">
        {/* Left: Sessions Drawer Toggle & Effort Control */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (!isSessionsOpen) setIsContextsOpen(false);
              setIsSessionsOpen(!isSessionsOpen);
            }}
            className="flex items-center gap-2 font-serif text-lg tracking-wide text-[var(--text-main)] hover:text-[var(--cyan-soft)] transition-colors cursor-pointer text-left font-normal mr-1"
            title="Toggle Sessions Drawer"
          >
            <span>Avatar</span>
          </button>

          {/* Minimal Effort Segmented Control */}
          <div className="flex items-center rounded-xl bg-[var(--bg-card)] p-0.5 border border-[var(--border-line)] text-[11px]">
            {(["low", "medium", "high"] as const).map((lvl) => (
              <button
                key={lvl}
                onClick={() => setEffort(lvl)}
                className={`px-2.5 py-1 rounded-lg capitalize transition-all cursor-pointer ${
                  effort === lvl
                    ? "bg-[var(--cyan-glow)]/20 text-[var(--cyan-soft)] font-medium"
                    : "text-[var(--text-faint)] hover:text-[var(--text-muted)]"
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Selected Contexts Button, Dark Mode Toggle, and Settings Icon */}
        <div className="flex items-center gap-2.5">
          {/* Selected Contexts Pill (Like Awake Landscapes) */}
          <button
            onClick={() => setIsContextsOpen(!isContextsOpen)}
            className="px-3.5 py-1.5 rounded-xl bg-[var(--cyan-glow)]/[0.08] border border-[var(--cyan-glow)]/25 hover:bg-[var(--cyan-glow)]/[0.14] hover:border-[var(--cyan-glow)]/40 text-xs tracking-wide text-[var(--text-main)] transition-all cursor-pointer flex items-center font-medium"
            title="Toggle Contexts Drawer"
          >
            <span>{getActiveContextsSummary()}</span>
          </button>

          {/* Theme / Dark Mode Toggle */}
          <button
            onClick={handleToggleTheme}
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-line)] hover:border-[var(--border-glow)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer"
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {theme === "dark" ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>

          {/* Settings Icon Button */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-line)] hover:border-[var(--border-glow)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-all cursor-pointer"
            title="Avatar Settings"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>
      </header>

      {/* Main Conversation Stream - Full bleed scrollbar to the complete right */}
      <div
        onClick={() => {
          if (isContextsOpen) setIsContextsOpen(false);
          if (isSessionsOpen) setIsSessionsOpen(false);
        }}
        className="flex-1 w-full overflow-y-auto overscroll-contain"
      >
        <div className="w-full max-w-4xl mx-auto p-4 md:p-8 space-y-8">
          {activeSession?.messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center py-20 text-[var(--text-muted)] space-y-4">
              <AvatarGlobeIcon className="w-16 h-16 drop-shadow-[0_0_24px_rgba(56,189,248,0.35)]" />
              <div className="text-3xl font-serif text-[var(--cyan-glow)]">Welcome to Avatar</div>
              <p className="max-w-md text-base text-[var(--text-faint)] leading-relaxed">
                Your conversational partner and live introspection companion for Yoda and Jedi.
                Contexts attached:{" "}
                <span className="text-[var(--cyan-soft)] font-mono text-sm">
                  {activeContextIds.join(", ") || "None"}
                </span>
              </p>
              {!settings.geminiApiKey && (
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="mt-2 text-sm text-[var(--amber-warm)] hover:underline cursor-pointer"
                >
                  Click here to configure your Gemini API Key in Settings ⚙
                </button>
              )}
            </div>
          ) : (
            activeSession?.messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  msg.role === "user" ? "items-end" : "items-start"
                }`}
              >
                {msg.role === "user" ? (
                  <div className="max-w-[85%] sm:max-w-[75%] flex flex-col items-end">
                    <div className="rounded-2xl px-5 py-3.5 bg-[var(--bg-bubble)] border border-[var(--border-line)] text-[16px] sm:text-[16.5px] text-[var(--text-main)] leading-relaxed shadow-sm">
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                ) : (
                  <div className="w-full max-w-[95%] sm:max-w-[90%] space-y-2">
                    <div className="text-xs tracking-wider uppercase text-[var(--cyan-soft)] font-semibold">
                      AVATAR
                    </div>
                    <div className="text-[17px] sm:text-[18px] text-[var(--text-main)] leading-relaxed">
                      <MarkdownContent content={msg.content} />
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input Composer */}
      <footer
        onClick={() => {
          if (isContextsOpen) setIsContextsOpen(false);
        }}
        className="border-t border-[var(--border-line)] bg-[var(--bg-avatar)]/90 backdrop-blur-md p-4 md:p-5"
      >
        <div className="max-w-4xl mx-auto flex gap-3 items-end">
          <textarea
            ref={textareaRef}
            value={inputPrompt}
            onChange={(e) => setInputPrompt(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Converse with Avatar, ask architectural questions, or explore Yoda... (Shift+Enter for newline)"
            rows={2}
            className="flex-1 resize-none rounded-xl border border-[var(--border-line)] bg-[var(--bg-input)] p-3.5 text-[16px] sm:text-[17px] text-[var(--text-main)] placeholder-[var(--text-faint)] focus:outline-none focus:border-[var(--cyan-glow)] transition-colors leading-relaxed"
          />
          <button
            onClick={handleSendMessage}
            disabled={!inputPrompt.trim() || isStreaming}
            className="self-end rounded-xl bg-[var(--cyan-glow)] hover:bg-[var(--cyan-soft)] disabled:opacity-40 disabled:hover:bg-[var(--cyan-glow)] px-5 py-3.5 text-sm font-semibold text-[#0a1120] transition-all cursor-pointer shadow-md shrink-0"
          >
            {isStreaming ? "Thinking..." : "Send"}
          </button>
        </div>
      </footer>

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* Slide-out Contexts Pane (Mirroring Awake's LandscapePane) */}
      <ContextsPane
        isOpen={isContextsOpen}
        onToggle={() => setIsContextsOpen(!isContextsOpen)}
        contexts={contexts}
        activeContextIds={activeContextIds}
        editingContextId={editingContextId}
        onToggleContext={handleToggleContext}
        onSelectEditingContext={(id) => setEditingContextId(id)}
        onUpdateContext={handleUpdateContext}
      />

      {/* Slide-out Sessions Pane (Mirroring Awake's SessionHistoryPane) */}
      <SessionsPane
        isOpen={isSessionsOpen}
        onToggle={() => setIsSessionsOpen(!isSessionsOpen)}
        sessions={sessions}
        trashSessions={trashSessions}
        activeSessionId={activeSessionId}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setIsSessionsOpen(false);
        }}
        onNewSession={() => {
          handleNewSession();
          setIsSessionsOpen(false);
        }}
        onDeleteSession={handleDeleteSession}
        onRestoreSession={handleRestoreSession}
        onPurgeSession={handlePurgeSession}
        onEmptyTrash={handleEmptyTrash}
        searchQuery={sessionSearchQuery}
        onSearchQueryChange={setSessionSearchQuery}
      />
    </div>
  );
}
