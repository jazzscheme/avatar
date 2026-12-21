"use client";

import React, { useState, useEffect } from "react";
import { ContextProfile } from "@/lib/avatar-storage";

interface ContextsPaneProps {
  isOpen: boolean;
  onToggle: () => void;
  contexts: ContextProfile[];
  activeContextIds: string[];
  editingContextId: string;
  onToggleContext: (id: string) => void;
  onSelectEditingContext: (id: string) => void;
  onUpdateContext: (id: string, content: string) => void;
}

export function ContextsPane({
  isOpen,
  onToggle,
  contexts,
  activeContextIds,
  editingContextId,
  onToggleContext,
  onSelectEditingContext,
  onUpdateContext,
}: ContextsPaneProps) {
  const current = contexts.find((c) => c.id === editingContextId) || contexts[0];
  const [editorText, setEditorText] = useState(current?.content || "");
  const [isSaved, setIsSaved] = useState(false);

  useEffect(() => {
    if (current) {
      setEditorText(current.content);
      setIsSaved(false);
    }
  }, [current]);

  const handleSave = () => {
    if (current) {
      onUpdateContext(current.id, editorText);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
    }
  };

  return (
    <aside
      className={`fixed inset-y-0 right-0 z-50 w-80 sm:w-96 bg-[var(--bg-card)] border-l border-[var(--border-line)] flex flex-col transition-transform duration-300 ease-in-out shadow-2xl ${
        isOpen ? "translate-x-0" : "translate-x-full"
      }`}
    >
      {/* Pane Header */}
      <div className="p-4 border-b border-[var(--border-line)] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="font-serif text-sm tracking-wide text-[var(--text-main)] font-normal">
            Contexts
          </h2>
          <span className="text-[10px] text-[var(--text-faint)] font-mono">
            ({activeContextIds.length} active)
          </span>
        </div>
        <button
          onClick={onToggle}
          className="text-xl text-[var(--text-muted)] hover:text-[var(--text-main)] p-1.5 hover:bg-[var(--bg-input)] rounded-lg transition-colors cursor-pointer leading-none"
          title="Close Contexts Pane"
        >
          &times;
        </button>
      </div>

      {/* Context Switcher Tabs */}
      <div className="p-3 border-b border-[var(--border-line)] bg-[var(--bg-input)] flex items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-1.5 flex-wrap">
          {contexts.map((c) => {
            const isPushed = activeContextIds.includes(c.id);
            const isEditing = c.id === current?.id;
            return (
              <button
                key={c.id}
                onClick={() => {
                  onToggleContext(c.id);
                  onSelectEditingContext(c.id);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                  isPushed
                    ? "bg-[var(--bg-card)] text-[var(--cyan-soft)] border border-[var(--cyan-glow)]/40 shadow-sm font-semibold"
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)] border border-transparent"
                } ${isEditing && !isPushed ? "underline decoration-dotted underline-offset-4" : ""}`}
                title={isPushed ? `${c.id} (Active - click to deactivate)` : `${c.id} (Inactive - click to activate)`}
              >
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full transition-opacity ${
                    isPushed ? "bg-[var(--cyan-glow)]" : "bg-transparent opacity-0"
                  }`}
                />
                {c.id}
              </button>
            );
          })}
        </div>
      </div>

      {/* Markdown Textarea Editor */}
      <div className="flex-1 p-4 flex flex-col">
        <textarea
          value={editorText}
          onChange={(e) => {
            setEditorText(e.target.value);
            setIsSaved(false);
          }}
          placeholder="Living context markdown instructions..."
          className="flex-1 w-full p-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-line)] focus:border-[var(--cyan-glow)] outline-none font-mono text-xs text-[var(--text-main)] placeholder-[var(--text-faint)] leading-relaxed resize-none transition-colors"
        />
      </div>

      {/* Pane Footer with Save button */}
      <div className="p-3 border-t border-[var(--border-line)] flex items-center justify-between">
        <span className="text-[10px] text-[var(--text-faint)] font-mono">
          {current?.id || ""}
        </span>
        <button
          onClick={handleSave}
          className="px-4 py-1.5 rounded-xl bg-[var(--cyan-glow)] hover:bg-[var(--cyan-soft)] text-[#0a1120] text-xs font-medium transition-all cursor-pointer shadow-sm"
        >
          {isSaved ? "Saved!" : "Save Context"}
        </button>
      </div>
    </aside>
  );
}
