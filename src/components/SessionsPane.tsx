"use client";

import React, { useState } from "react";
import { Session, formatSessionDate } from "@/lib/avatar-storage";

interface SessionsPaneProps {
  isOpen: boolean;
  onToggle: () => void;
  sessions: Session[];
  trashSessions: Session[];
  activeSessionId: string | null;
  onSelectSession: (id: string) => void;
  onNewSession: () => void;
  onDeleteSession: (id: string, e: React.MouseEvent) => void;
  onRestoreSession: (id: string, e: React.MouseEvent) => void;
  onPurgeSession: (id: string, e: React.MouseEvent) => void;
  onEmptyTrash: () => void;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
}

export function SessionsPane({
  isOpen,
  onToggle,
  sessions,
  trashSessions,
  activeSessionId,
  onSelectSession,
  onNewSession,
  onDeleteSession,
  onRestoreSession,
  onPurgeSession,
  onEmptyTrash,
  searchQuery,
  onSearchQueryChange,
}: SessionsPaneProps) {
  const [tab, setTab] = useState<"active" | "search" | "trash">("active");
  const [confirmingEmptyTrash, setConfirmingEmptyTrash] = useState(false);

  const filteredSessions = sessions.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const titleMatch = (s.title || "").toLowerCase().includes(q);
    const msgMatch = s.messages.some((m) => m.content.toLowerCase().includes(q));
    return titleMatch || msgMatch;
  });

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 bg-[var(--bg-card)] border-r border-[var(--border-line)] flex flex-col transition-transform duration-300 ease-in-out shadow-2xl ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* Header Tabs: Sessions • Search • Trash */}
      <div className="p-4 border-b border-[var(--border-line)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setTab("active")}
            className={`font-serif text-sm tracking-wide transition-colors cursor-pointer ${
              tab === "active"
                ? "text-[var(--text-main)] font-medium border-b border-[var(--cyan-glow)] pb-0.5"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Sessions
          </button>
          <span className="text-xs text-[var(--border-line)]">•</span>
          <button
            onClick={() => setTab("search")}
            className={`font-serif text-sm tracking-wide transition-colors cursor-pointer ${
              tab === "search"
                ? "text-[var(--text-main)] font-medium border-b border-[var(--cyan-glow)] pb-0.5"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Search
          </button>
          <span className="text-xs text-[var(--border-line)]">•</span>
          <button
            onClick={() => setTab("trash")}
            className={`font-serif text-sm tracking-wide transition-colors cursor-pointer ${
              tab === "trash"
                ? "text-[var(--text-main)] font-medium border-b border-[var(--cyan-glow)] pb-0.5"
                : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
            }`}
          >
            Trash
          </button>
        </div>

        <button
          onClick={onToggle}
          className="text-xl text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 hover:bg-[var(--bg-input)] rounded-lg transition-colors cursor-pointer leading-none"
          title="Close Sessions Pane"
        >
          &times;
        </button>
      </div>

      {/* Active Tab */}
      {tab === "active" && (
        <>
          <div className="p-3">
            <button
              onClick={onNewSession}
              className="w-full py-2 px-4 rounded-xl bg-[var(--bg-input)] hover:bg-[var(--bg-card-hover)] border border-[var(--border-line)] text-sm text-[var(--text-main)] flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm group"
            >
              <span className="text-[var(--cyan-soft)] group-hover:scale-125 transition-transform text-base">+</span>
              <span className="font-medium text-xs">New Session</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
            {sessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-faint)] font-serif italic">
                No active sessions.
              </div>
            ) : (
              sessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const dateDisplay = formatSessionDate(session);

                return (
                  <div
                    key={session.id}
                    onClick={() => onSelectSession(session.id)}
                    className={`w-full p-3 rounded-xl border text-left transition-all group flex items-start justify-between gap-3 cursor-pointer ${
                      isActive
                        ? "bg-[var(--bg-input)] border-[var(--cyan-glow)]/40 text-[var(--text-main)] shadow-sm"
                        : "bg-transparent border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-input)] hover:text-[var(--text-main)]"
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="font-serif text-sm text-[var(--text-main)] line-clamp-2 leading-relaxed break-words">
                        {session.messages && session.messages.length > 0 && session.messages[0].role === "user"
                          ? session.messages[0].content
                          : (session.title || "Untitled Session")}
                      </div>
                      {dateDisplay && (
                        <div className="text-[11px] text-[var(--text-faint)] mt-1 flex items-center">
                          <span>{dateDisplay}</span>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={(e) => onDeleteSession(session.id, e)}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/10 text-[var(--text-faint)] hover:text-rose-400 transition-all cursor-pointer shrink-0 mt-0.5"
                      title="Move to Trash"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.75"
                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                        />
                      </svg>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      {/* Search Tab */}
      {tab === "search" && (
        <div className="flex-1 flex flex-col p-3 space-y-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search all discussions..."
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-line)] text-xs text-[var(--text-main)] placeholder-[var(--text-faint)] outline-none focus:border-[var(--cyan-glow)] transition-colors"
          />

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {filteredSessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-faint)] italic font-serif">
                {searchQuery.trim() ? "No sessions match your search." : "Type a query above."}
              </div>
            ) : (
              filteredSessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => onSelectSession(session.id)}
                  className="w-full p-2.5 rounded-xl border border-transparent hover:border-[var(--border-line)] hover:bg-[var(--bg-input)] text-left cursor-pointer transition-colors"
                >
                  <div className="font-serif text-xs text-[var(--text-main)] line-clamp-2">
                    {session.title || "Untitled Session"}
                  </div>
                  <div className="text-[10px] text-[var(--text-faint)] mt-1">
                    {formatSessionDate(session)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Trash Tab */}
      {tab === "trash" && (
        <div className="flex-1 flex flex-col p-3 space-y-3">
          <div className="flex items-center justify-end pb-2 border-b border-[var(--border-line)]">
            {trashSessions.length > 0 && (
              confirmingEmptyTrash ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[var(--text-muted)]">Permanently delete all?</span>
                  <button
                    onClick={() => setConfirmingEmptyTrash(false)}
                    className="px-2 py-0.5 rounded text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-input)] transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setConfirmingEmptyTrash(false);
                      onEmptyTrash();
                    }}
                    className="px-2 py-0.5 rounded bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 transition-colors cursor-pointer font-medium"
                  >
                    Confirm
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingEmptyTrash(true)}
                  className="py-0.5 text-xs text-[var(--text-muted)] hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Empty Trash
                </button>
              )
            )}
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5">
            {trashSessions.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--text-faint)] italic font-serif">
                Trash is empty.
              </div>
            ) : (
              trashSessions.map((session) => (
                <div
                  key={session.id}
                  className="w-full p-2.5 rounded-xl border border-[var(--border-line)]/50 bg-[var(--bg-input)]/50 flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-serif text-xs text-[var(--text-muted)] line-clamp-1">
                      {session.title || "Untitled"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={(e) => onRestoreSession(session.id, e)}
                      title="Restore"
                      className="p-1 hover:text-[var(--cyan-soft)] text-[var(--text-faint)] transition-colors cursor-pointer"
                    >
                      ↺
                    </button>
                    <button
                      onClick={(e) => onPurgeSession(session.id, e)}
                      title="Delete Permanently"
                      className="p-1 hover:text-rose-400 text-[var(--text-faint)] transition-colors cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
