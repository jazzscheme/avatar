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
  const [isDictating, setIsDictating] = useState(false);
  const [settings, setSettings] = useState<AvatarSettings>(INITIAL_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const dictationAbortRef = useRef<AbortController | null>(null);
  const dictationBasePromptRef = useRef<string>("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const handleAttachImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Upload failed");
      }

      const data = await res.json();
      if (data.tag) {
        const separator = inputPrompt && !inputPrompt.endsWith(" ") && !inputPrompt.endsWith("\n") ? " " : "";
        setInputPrompt((prev) => prev + separator + data.tag);
      }
    } catch (err) {
      console.error("Error attaching image:", err);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleStopDictation = () => {
    if (dictationAbortRef.current) {
      dictationAbortRef.current.abort();
      dictationAbortRef.current = null;
    }
    setIsDictating(false);
  };

  const handleToggleDictation = async () => {
    if (isDictating) {
      handleStopDictation();
      return;
    }

    try {
      dictationBasePromptRef.current = inputPrompt;
      const controller = new AbortController();
      dictationAbortRef.current = controller;
      setIsDictating(true);

      const res = await fetch("/api/dictate", { signal: controller.signal });
      if (!res.ok) {
        throw new Error("Failed to start dictation");
      }
      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        const parts = sseBuffer.split(/\r?\n\r?\n/);
        sseBuffer = parts.pop() || "";

        for (const part of parts) {
          const lines = part.split(/\r?\n/);
          let eventType = "message";
          const dataLines: string[] = [];

          for (const line of lines) {
            const trimmedLine = line.trimEnd();
            if (trimmedLine.startsWith("event: ")) eventType = trimmedLine.slice(7).trim();
            else if (trimmedLine.startsWith("data: ")) dataLines.push(trimmedLine.slice(6).trim());
            else if (trimmedLine.startsWith("data:")) dataLines.push(trimmedLine.slice(5).trim());
          }

          if (dataLines.length === 0) continue;
          try {
            const parsed = JSON.parse(dataLines.join("\n"));
            if (eventType === "transcript") {
              const transcript = parsed.text || "";
              const base = dictationBasePromptRef.current;
              const separator = base && !base.endsWith(" ") && !base.endsWith("\n") ? " " : "";
              const newPrompt = base + separator + transcript;
              setInputPrompt(newPrompt);

              if (parsed.isFinal) {
                dictationBasePromptRef.current = newPrompt;
              }
            } else if (eventType === "status" && parsed.status === "stopped") {
              setIsDictating(false);
            }
          } catch {
            // ignore
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        // intentional stop
      } else {
        console.error("Dictation error:", err);
      }
    } finally {
      setIsDictating(false);
      dictationAbortRef.current = null;
    }
  };

  const handleStopQuery = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
  };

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

    // Load Sessions from disk (~/.yoda/sessions) with localStorage fallback
    const loadDiskSessions = async () => {
      try {
        const res = await fetch("/api/sessions");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.sessions) && data.sessions.length > 0) {
            setSessions(data.sessions);
            setActiveSessionId(data.sessions[0].id);
            const active = data.sessions[0];
            if (Array.isArray(active.contextIds) && active.contextIds.length > 0) {
              setActiveContextIds(active.contextIds);
              setEditingContextId(active.contextIds[0]);
            } else if (active.contextId) {
              setActiveContextIds([active.contextId]);
              setEditingContextId(active.contextId);
            }
            return;
          }
        }
      } catch {
        // disk read fallback
      }

      // LocalStorage Fallback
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
        setSessions([]);
        setActiveSessionId(null);
        return;
      }
      setSessions(loadedSessions);
      setActiveSessionId(loadedSessions[0].id);

      // Save initial/migrated sessions to disk immediately
      try {
        fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessions: loadedSessions }),
        }).catch(() => {});
      } catch {
        // ignore
      }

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
    };

    loadDiskSessions();

    // Load Trash
    const savedTrash = localStorage.getItem("avatar_trash");
    if (savedTrash) {
      try {
        setTrashSessions(JSON.parse(savedTrash));
      } catch {
        setTrashSessions([]);
      }
    }

    loadContexts();
  }, []);

  // Sync sessions to localStorage and disk (~/.yoda/sessions)
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem("avatar_sessions", JSON.stringify(sessions));
      try {
        fetch("/api/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sessions }),
        }).catch(() => {});
      } catch {
        // ignore
      }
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

  const handleCompaction = async (guidance: string) => {
    if (!activeSession) return;
    const priorTokens = activeSession.tokenCount || 0;
    const prompt = [
      "Provide a clear, high-density structured summary of our session so far to compact conversation memory.",
      guidance ? `Focus instructions from user: ${guidance}` : "",
      "Structure your response with markdown headings:",
      "### Goals & Context",
      "### Key Findings & Decisions",
      "### Files Inspected or Modified",
      "### Current State & Immediate Next Steps\n",
      "Be concise, technical, and concrete. Do not call any tools.",
    ].filter(Boolean).join("\n");

    const placeholderId = `compact_${Date.now()}`;
    const compactingMessage: Message = {
      id: placeholderId,
      role: "assistant",
      content: "*(Compacting context memory...)*",
      timestamp: Date.now(),
    };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeSession.id
          ? { ...s, messages: [...s.messages, compactingMessage] }
          : s
      )
    );

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      const res = await fetch("/api/compact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          prompt,
          responseId: activeSession.responseId,
          contextIds: activeContextIds,
          model: settings.model,
          thinkingEffort: effort,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json();
        throw new Error(errJson.error || "Compaction failed");
      }

      if (!res.body) throw new Error("No response body");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        const parts = sseBuffer.split(/\r?\n\r?\n/);
        sseBuffer = parts.pop() || "";

        for (const part of parts) {
          const lines = part.split(/\r?\n/);
          let eventType = "message";
          const dataLines: string[] = [];

          for (const line of lines) {
            const trimmedLine = line.trimEnd();
            if (trimmedLine.startsWith("event: ")) eventType = trimmedLine.slice(7).trim();
            else if (trimmedLine.startsWith("data: ")) dataLines.push(trimmedLine.slice(6).trim());
            else if (trimmedLine.startsWith("data:")) dataLines.push(trimmedLine.slice(5).trim());
          }

          if (dataLines.length === 0) continue;
          const parsed = JSON.parse(dataLines.join("\n"));

          if (eventType === "compact-complete") {
            playPopSound();
            const summary = parsed.summary || "";
            const summaryTokens = parsed.summary_tokens || Math.round(summary.length / 3);
            const b = priorTokens >= 1000 ? `${Math.round(priorTokens / 1000)}k` : priorTokens;
            const a = summaryTokens >= 1000 ? `${Math.round(summaryTokens / 1000)}k` : summaryTokens;
            const compactCard = `📦 **Context Compacted** (Reduced from ~${b} to ~${a} tokens)\n\n---\n\n${summary}`;

            setSessions((prev) =>
              prev.map((s) =>
                s.id === activeSession.id
                  ? {
                      ...s,
                      responseId: undefined, // sever uncompacted chain
                      tokenCount: summaryTokens,
                      taskSteps: 1, // Compacted context starts a new step
                      messages: [
                        {
                          id: `compacted_${Date.now()}`,
                          role: "assistant",
                          content: compactCard,
                          timestamp: Date.now(),
                        },
                      ],
                    }
                  : s
              )
            );
          }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      const errMsg = err instanceof Error ? err.message : "Compaction error";
      setSessions((prev) =>
        prev.map((s) =>
          s.id === activeSession.id
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === placeholderId ? { ...m, content: `*(Error during compaction: ${errMsg})*` } : m
                ),
              }
            : s
        )
      );
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = async () => {
    if (!inputPrompt.trim() || isStreaming) return;

    let targetSession = activeSession;
    if (!targetSession) {
      targetSession = createNewSession();
      targetSession.contextIds = activeContextIds;
      setSessions((prev) => [targetSession!, ...prev]);
      setActiveSessionId(targetSession.id);
    }

    const userText = inputPrompt.trim();
    setInputPrompt("");

    // Check slash commands
    const slash = parseSlashCommand(userText);
    if (slash) {
      if (slash.type === "clear") {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSession!.id
              ? { ...s, messages: [], tokenCount: 0, taskSteps: 0, responseId: undefined }
              : s
          )
        );
        return;
      }
      if (slash.type === "done") {
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSession!.id
              ? { ...s, tokenCount: 0, taskSteps: 0, responseId: undefined }
              : s
          )
        );
        if (!slash.rest) {
          return;
        }
        // If there's rest query after /done, start a fresh query with that task
      }
      if (slash.type === "pack") {
        await handleCompaction(slash.rest);
        return;
      }
    }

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

    const updatedMessages = [...targetSession.messages, userMessage];

    const newTitle =
      targetSession.messages.length === 0
        ? userText.slice(0, 32) + (userText.length > 32 ? "..." : "")
        : targetSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSession!.id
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

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: updatedMessages,
          contextIds: activeContextIds,
          apiKey: settings.geminiApiKey,
          model: settings.model,
          thinkingEffort: effort,
          responseId: targetSession.responseId,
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
      let thoughtAccumulator = "";
      let sseBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });

        // Parse SSE events: event: <name>\ndata: <json>\n\n
        const parts = sseBuffer.split(/\r?\n\r?\n/);
        sseBuffer = parts.pop() || "";

        for (const part of parts) {
          const lines = part.split(/\r?\n/);
          let eventType = "message";
          const dataLines: string[] = [];

          for (const line of lines) {
            const trimmedLine = line.trimEnd();
            if (trimmedLine.startsWith("event: ")) {
              eventType = trimmedLine.slice(7).trim();
            } else if (trimmedLine.startsWith("data: ")) {
              dataLines.push(trimmedLine.slice(6).trim());
            } else if (trimmedLine.startsWith("data:")) {
              dataLines.push(trimmedLine.slice(5).trim());
            } else if (dataLines.length > 0 && trimmedLine.length > 0) {
              // Graceful continuation for any raw multi-line payload
              dataLines.push(trimmedLine);
            }
          }

          if (dataLines.length === 0) continue;
          const dataStr = dataLines.join("\n");

          try {
            const parsed = JSON.parse(dataStr);
            if (eventType === "thought") {
              thoughtAccumulator += (thoughtAccumulator ? "\n" : "") + parsed.text;
              const formattedContent = `> **Thinking**\n> ${thoughtAccumulator.split("\n").join("\n> ")}\n\n${streamedText}`;
              setSessions((prev) =>
                prev.map((s) =>
                      s.id === targetSession!.id
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantPlaceholderId ? { ...m, content: formattedContent } : m
                        ),
                      }
                    : s
                )
              );
            } else if (eventType === "action") {
              const actionSummary = formatActionDescription(parsed);
              const actionHeader = `\n\n*Action:* \`${actionSummary}\`\n\n`;
              streamedText += actionHeader;
              const formattedContent = thoughtAccumulator
                ? `> **Thinking**\n> ${thoughtAccumulator.split("\n").join("\n> ")}\n\n${streamedText}`
                : streamedText;
              setSessions((prev) =>
                prev.map((s) =>
                      s.id === targetSession!.id
                    ? {
                        ...s,
                        taskSteps: (s.taskSteps || 0) + 1,
                        messages: s.messages.map((m) =>
                          m.id === assistantPlaceholderId ? { ...m, content: formattedContent } : m
                        ),
                      }
                    : s
                )
              );
            } else if (eventType === "complete") {
              playPopSound();
              const finalAnswer = parsed.answer || "";
              // Append final answer to the accumulated actions rather than overwriting
              if (finalAnswer && !streamedText.endsWith(finalAnswer)) {
                streamedText = streamedText ? `${streamedText}\n\n${finalAnswer}` : finalAnswer;
              }
              const newResponseId = parsed.id;
              const formattedContent = thoughtAccumulator
                ? `> **Thinking**\n> ${thoughtAccumulator.split("\n").join("\n> ")}\n\n${streamedText}`
                : streamedText;
              setSessions((prev) =>
                prev.map((s) =>
                      s.id === targetSession!.id
                    ? {
                        ...s,
                        responseId: newResponseId || s.responseId,
                        messages: s.messages.map((m) =>
                          m.id === assistantPlaceholderId ? { ...m, content: formattedContent } : m
                        ),
                      }
                    : s
                )
              );
            } else if (eventType === "tokens") {
              const tokens = typeof parsed.tokens === "number" ? parsed.tokens : Number(parsed.tokens);
              const cached = typeof parsed.cached_tokens === "number" ? parsed.cached_tokens : Number(parsed.cached_tokens);
              const cost = typeof parsed.cost === "number" ? parsed.cost : Number(parsed.cost);
              if (!isNaN(tokens)) {
                setSessions((prev) =>
                  prev.map((s) =>
                      s.id === targetSession!.id
                      ? {
                          ...s,
                          tokenCount: tokens,
                          cachedTokens: !isNaN(cached) ? cached : s.cachedTokens,
                          taskCost: !isNaN(cost) ? cost : s.taskCost,
                        }
                      : s
                  )
                );
              }
            } else if (eventType === "text") {
              streamedText += parsed.text;
              const formattedContent = thoughtAccumulator
                ? `> **Thinking**\n> ${thoughtAccumulator.split("\n").join("\n> ")}\n\n${streamedText}`
                : streamedText;
              setSessions((prev) =>
                prev.map((s) =>
                      s.id === targetSession!.id
                    ? {
                        ...s,
                        messages: s.messages.map((m) =>
                          m.id === assistantPlaceholderId ? { ...m, content: formattedContent } : m
                        ),
                      }
                    : s
                )
              );
            }
          } catch {
            // Raw text fallback
            streamedText += dataStr;
            setSessions((prev) =>
              prev.map((s) =>
                      s.id === targetSession!.id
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
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") {
        // User aborted intentionally
        return;
      }
      const errMsg = err instanceof Error ? err.message : "Error receiving reply";
      setSessions((prev) =>
        prev.map((s) =>
                      s.id === targetSession!.id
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
      abortControllerRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && isDictating) {
      e.preventDefault();
      handleStopDictation();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (isDictating) {
        handleStopDictation();
      }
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

    // Delete / move to trash on disk
    try {
      fetch(`/api/sessions?id=${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    } catch {
      // ignore
    }

    if (activeSessionId === id) {
      const remaining = sessions.filter((s) => s.id !== id);
      if (remaining.length > 0) {
        setActiveSessionId(remaining[0].id);
      } else {
        setActiveSessionId(null);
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

  const playPopSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // AudioContext not permitted or supported
    }
  };

  const simplifyActionPath = (rawPath: string): string => {
    if (!rawPath) return "";
    let p = rawPath;
    // Extract registered roots from active contexts
    for (const ctx of contexts) {
      if (!ctx.content) continue;
      const lines = ctx.content.split("\n");
      let inRoots = false;
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed.startsWith("## Roots & Repositories")) inRoots = true;
        else if (inRoots && trimmed.startsWith("## ")) inRoots = false;
        else if (inRoots && trimmed.startsWith("- **")) {
          const colonIdx = trimmed.indexOf(":");
          if (colonIdx > 0) {
            const namePart = trimmed.slice(4, colonIdx);
            const nameEnd = namePart.indexOf("**");
            const rootName = (nameEnd > 0 ? namePart.slice(0, nameEnd) : namePart).trim();
            const valPart = trimmed.slice(colonIdx + 1).trim();
            const tick1 = valPart.indexOf("`");
            let dirPath = "";
            if (tick1 >= 0) {
              const tick2 = valPart.indexOf("`", tick1 + 1);
              if (tick2 > 0) dirPath = valPart.slice(tick1 + 1, tick2).trim();
            } else {
              dirPath = valPart.split(/\s+/)[0].trim();
            }
            if (dirPath) {
              const dirSlash = dirPath.endsWith("/") ? dirPath : dirPath + "/";
              if (p.startsWith(dirSlash)) {
                return `${rootName} ${p.slice(dirSlash.length)}`;
              } else if (p === dirPath) {
                return rootName;
              }
            }
          }
        }
      }
    }
    return p;
  };

  const formatActionDescription = (actionTable: Record<string, unknown>): string => {
    const action = String(actionTable.action || "");
    const simplify = (p: unknown) => simplifyActionPath(String(p || ""));

    switch (action) {
      case "grep": {
        const dir = actionTable.dir ? simplify(actionTable.dir) : "";
        const pat = String(actionTable.pattern || "");
        return dir && dir !== "." ? `grep "${pat}" in ${dir}` : `grep "${pat}"`;
      }
      case "locate": {
        const dir = actionTable.dir ? simplify(actionTable.dir) : "";
        const pat = String(actionTable.pattern || "");
        return dir && dir !== "." ? `locate ${pat} in ${dir}` : `locate ${pat}`;
      }
      case "list_directory":
        return `list_directory ${simplify(actionTable.path)}`;
      case "read": {
        const p = simplify(actionTable.path);
        const offset = actionTable.offset;
        const limit = actionTable.limit;
        if (offset && limit) {
          return `read ${p} (lines ${offset}-${Number(offset) + Number(limit) - 1})`;
        } else if (offset) {
          return `read ${p} (lines ${offset}-...)`;
        }
        return `read ${p}`;
      }
      case "replace":
        return `replace in ${simplify(actionTable.path)}`;
      case "write":
        return `write ${simplify(actionTable.path)}`;
      case "run_test":
        return `run_test ${actionTable.target || ""}`.trim();
      case "git":
        return `git ${actionTable.args || ""} in ${simplify(actionTable.dir || "")}`.trim();
      case "search_definitions":
        return `search_definitions "${actionTable.pattern || ""}"`;
      case "search_references":
        return `search_references "${actionTable.pattern || ""}"`;
      case "gsc": {
        const dir = actionTable.dir ? simplify(actionTable.dir) : "";
        const args = String(actionTable.args || "");
        return dir && dir !== "." ? `gsc ${args} in ${dir}` : `gsc ${args}`;
      }
      case "debug_process":
        return actionTable.port
          ? `debug_process ${actionTable.target} (port ${actionTable.port})`
          : `debug_process ${actionTable.target || ""}`.trim();
      case "debug_processes":
        return "debug_processes";
      case "debug_stack": {
        const proc = actionTable.process || "";
        const thrd = actionTable.thread || "";
        const start = Number(actionTable.start_frame || 0);
        const count = Number(actionTable.frame_count || 20);
        return `debug_stack ${proc}:${thrd} (frames ${start}-${start + count - 1})`;
      }
      case "debug_quit":
        return `debug_quit ${actionTable.process || ""}`.trim();
      case "debug_evaluate":
        return `debug_evaluate in ${actionTable.process || ""}`;
      default:
        return action || "?";
    }
  };

  const parseSlashCommand = (input: string) => {
    const trimmed = input.trim();
    if (trimmed === "/done" || trimmed.startsWith("/done ") || trimmed.startsWith("/done:") ||
        trimmed === "/new" || trimmed.startsWith("/new ") || trimmed.startsWith("/new:")) {
      const prefix = trimmed.startsWith("/done") ? 5 : 4;
      let rest = trimmed.slice(prefix).trim();
      if (rest.startsWith(":")) rest = rest.slice(1).trim();
      return { type: "done", rest };
    }
    if (trimmed === "/pack" || trimmed.startsWith("/pack ")) {
      const rest = trimmed.slice(5).trim();
      return { type: "pack", rest };
    }
    if (trimmed === "/clear") {
      return { type: "clear", rest: "" };
    }
    return null;
  };

  const formatTaskCost = (cost?: number) => {
    if (cost === undefined || cost === null) return "$0.00";
    if (cost <= 0) return "$0.00";
    if (cost < 0.0001) return "<$0.0001";
    if (cost < 0.01) return `$${cost.toFixed(4)}`;
    return `$${cost.toFixed(3)}`;
  };

  const formatTaskStatus = (tokens?: number, cached?: number, cost?: number) => {
    if (!tokens || tokens <= 0) return "";
    const tokStr = tokens < 1000 ? `${tokens}` : `${Math.round(tokens / 1000)}k`;
    const costStr = formatTaskCost(cost);
    const cachedPct = cached && cached > 0 && tokens > 0 ? Math.round((cached / tokens) * 100) : 0;

    return `(${tokStr} tok - ${cachedPct}% cached - ${costStr})`;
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

          {/* Token Count / Status (always showing full information whenever tokens are present) */}
          {activeSession?.tokenCount && activeSession.tokenCount > 0 ? (
            <span
              className="text-xs font-mono text-[var(--text-muted)] tracking-tight select-none ml-1"
              title={`${activeSession.tokenCount.toLocaleString()} total tokens${
                activeSession.taskSteps ? ` across ${activeSession.taskSteps} task step${activeSession.taskSteps === 1 ? "" : "s"}` : ""
              }${
                activeSession.cachedTokens ? ` (${activeSession.cachedTokens.toLocaleString()} cached)` : ""
              }${activeSession.taskCost !== undefined ? ` - Cost: $${activeSession.taskCost.toFixed(4)}` : ""}`}
            >
              {formatTaskStatus(activeSession.tokenCount, activeSession.cachedTokens, activeSession.taskCost)}
            </span>
          ) : null}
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
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAttachImage}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="self-end p-3.5 rounded-xl border border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--text-faint)] hover:text-[var(--text-main)] hover:border-[var(--border-bright)] transition-all cursor-pointer shrink-0 flex items-center justify-center"
            title="Attach Image"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <polyline points="21 15 16 10 5 21" />
            </svg>
          </button>
          <button
            type="button"
            onClick={handleToggleDictation}
            className={`self-end p-3.5 rounded-xl border transition-all cursor-pointer shrink-0 flex items-center justify-center ${
              isDictating
                ? "bg-[var(--cyan-glow)]/[0.22] border-[var(--cyan-glow)] text-[var(--cyan-soft)] shadow-[0_0_12px_rgba(56,189,248,0.35)] animate-pulse"
                : "border-[var(--border-line)] bg-[var(--bg-input)] text-[var(--text-faint)] hover:text-[var(--text-main)] hover:border-[var(--border-bright)]"
            }`}
            title={isDictating ? "Stop Dictation (Escape)" : "Dictate Speech (Native macOS)"}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
              <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
              <line x1="12" x2="12" y1="19" y2="22" />
            </svg>
          </button>
          {isStreaming ? (
            <button
              onClick={handleStopQuery}
              className="self-end rounded-xl bg-[var(--cyan-glow)]/[0.12] border border-[var(--cyan-glow)]/40 hover:bg-[var(--cyan-glow)]/[0.22] hover:border-[var(--cyan-glow)]/60 text-[var(--cyan-soft)] px-5 py-3.5 text-sm font-medium transition-all cursor-pointer shadow-md shrink-0 flex items-center gap-2"
              title="Stop Query (Escape)"
            >
              <span className="w-2 h-2 rounded-[2px] bg-[var(--cyan-glow)]"></span>
              <span>Stop</span>
            </button>
          ) : (
            <button
              onClick={handleSendMessage}
              disabled={!inputPrompt.trim()}
              className="self-end rounded-xl bg-[var(--cyan-glow)] hover:bg-[var(--cyan-soft)] disabled:opacity-40 disabled:hover:bg-[var(--cyan-glow)] px-5 py-3.5 text-sm font-semibold text-[#0a1120] transition-all cursor-pointer shadow-md shrink-0"
            >
              Send
            </button>
          )}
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