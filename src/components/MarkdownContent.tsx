"use client";

import React from "react";

interface MarkdownContentProps {
  content: string;
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  // Simple, robust rendering of paragraphs, code fences, headers, and bullet lists
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let inCodeBlock = false;
  let codeBlockLanguage = "";
  let codeBlockLines: string[] = [];
  let listItems: string[] = [];

  const flushList = (key: string) => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={key} className="my-3 ml-6 list-disc space-y-1.5 text-[var(--text-main)] text-[17px] sm:text-[18px]">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-[1.75]">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      listItems = [];
    }
  };

  const flushCodeBlock = (key: string) => {
    if (codeBlockLines.length > 0) {
      elements.push(
        <div key={key} className="my-3 overflow-hidden rounded-lg border border-[var(--border-line)] bg-[var(--bg-input)]">
          {codeBlockLanguage && (
            <div className="border-b border-[var(--border-line)] bg-[var(--bg-card)] px-3 py-1 text-xs font-mono text-[var(--text-muted)]">
              {codeBlockLanguage}
            </div>
          )}
          <pre className="overflow-x-auto p-4 text-[14px] md:text-[15px] font-mono text-[var(--cyan-soft)] leading-relaxed">
            <code>{codeBlockLines.join("\n")}</code>
          </pre>
        </div>
      );
      codeBlockLines = [];
    }
  };

  lines.forEach((line, index) => {
    // Code block delimiters
    if (line.startsWith("```")) {
      if (inCodeBlock) {
        flushCodeBlock(`code-${index}`);
        inCodeBlock = false;
        codeBlockLanguage = "";
      } else {
        flushList(`list-before-code-${index}`);
        inCodeBlock = true;
        codeBlockLanguage = line.slice(3).trim();
      }
      return;
    }

    if (inCodeBlock) {
      codeBlockLines.push(line);
      return;
    }

    // Unordered lists
    if (line.trim().startsWith("- ") || line.trim().startsWith("* ")) {
      listItems.push(line.trim().slice(2));
      return;
    } else {
      flushList(`list-${index}`);
    }

    // Headers
    if (line.startsWith("### ")) {
      elements.push(
        <h3 key={index} className="mt-5 mb-2 font-serif text-xl font-semibold text-[var(--cyan-soft)]">
          {renderInline(line.slice(4))}
        </h3>
      );
      return;
    }
    if (line.startsWith("## ")) {
      elements.push(
        <h2 key={index} className="mt-6 mb-2.5 font-serif text-2xl font-semibold text-[var(--cyan-glow)]">
          {renderInline(line.slice(3))}
        </h2>
      );
      return;
    }
    if (line.startsWith("# ")) {
      elements.push(
        <h1 key={index} className="mt-7 mb-3 font-serif text-3xl font-bold text-[var(--text-main)]">
          {renderInline(line.slice(2))}
        </h1>
      );
      return;
    }

    // Empty lines
    if (!line.trim()) {
      elements.push(<div key={index} className="h-3" />);
      return;
    }

    // Standard paragraphs
    elements.push(
      <p key={index} className="my-2 leading-[1.75] text-[17px] sm:text-[18px] text-[var(--text-main)]">
        {renderInline(line)}
      </p>
    );
  });

  flushList("final-list");
  if (inCodeBlock) {
    flushCodeBlock("final-code");
  }

  return <div className="space-y-1">{elements}</div>;
}

function renderInline(text: string): React.ReactNode[] {
  // Matches **bold**, *italic*, `code`
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length >= 4) {
      return (
        <strong key={i} className="font-semibold text-[var(--text-main)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length >= 2) {
      return (
        <em key={i} className="italic text-[var(--text-muted)]">
          {part.slice(1, -1)}
        </em>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length >= 2) {
      return (
        <code
          key={i}
          className="rounded bg-[var(--bg-input)] px-1.5 py-0.5 font-mono text-xs text-[var(--cyan-soft)] border border-[var(--border-line)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
}
