"use client";

import React from "react";

interface MarkdownContentProps {
  content: string;
}

type Block =
  | { type: "code"; lang: string; code: string }
  | { type: "heading"; level: number; text: string }
  | { type: "quote"; lines: string[] }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "p"; lines: string[] };

export function MarkdownContent({ content }: MarkdownContentProps) {
  if (!content) return null;

  // Unescape literal \n if content contains escaped newline sequences
  const normalized = content.includes("\\n") ? content.replace(/\\n/g, "\n") : content;

  const blocks = parseBlocks(normalized);

  return (
    <div className="space-y-2">
      {blocks.map((block, idx) => {
        switch (block.type) {
          case "code":
            return (
              <div
                key={idx}
                className="my-2 overflow-hidden rounded-lg border border-[var(--border-line)] bg-[var(--bg-input)]"
              >
                {block.lang && (
                  <div className="border-b border-[var(--border-line)] bg-[var(--bg-card)] px-3 py-0.5 text-xs font-mono text-[var(--text-muted)]">
                    {block.lang}
                  </div>
                )}
                <pre className="overflow-x-auto p-3 text-[14px] md:text-[15px] font-mono text-[var(--cyan-soft)] leading-relaxed">
                  <code>{block.code}</code>
                </pre>
              </div>
            );

          case "heading": {
            if (block.level === 1) {
              return (
                <h1 key={idx} className="mt-5 mb-2 font-serif text-2xl font-bold text-[var(--text-main)]">
                  {renderInline(block.text)}
                </h1>
              );
            }
            if (block.level === 2) {
              return (
                <h2 key={idx} className="mt-4 mb-1.5 font-serif text-xl font-semibold text-[var(--cyan-glow)]">
                  {renderInline(block.text)}
                </h2>
              );
            }
            return (
              <h3 key={idx} className="mt-3.5 mb-1 font-serif text-lg font-semibold text-[var(--cyan-soft)]">
                {renderInline(block.text)}
              </h3>
            );
          }

          case "quote":
            return (
              <blockquote
                key={idx}
                className="pl-4 border-l-2 border-[var(--cyan-glow)]/40 italic font-serif text-[var(--text-muted)] my-2 space-y-1"
              >
                {block.lines.map((ql, qIdx) => (
                  <div key={qIdx} className="leading-normal">
                    {renderInline(ql)}
                  </div>
                ))}
              </blockquote>
            );

          case "ul":
            return (
              <ul key={idx} className="my-1.5 ml-5 list-disc space-y-1.5 text-[var(--text-main)] text-[18px] sm:text-[19px]">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="leading-snug">
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            );

          case "ol":
            return (
              <ol key={idx} className="my-1.5 ml-5 list-decimal space-y-1.5 text-[var(--text-main)] text-[18px] sm:text-[19px]">
                {block.items.map((item, itemIdx) => (
                  <li key={itemIdx} className="leading-snug">
                    {renderInline(item)}
                  </li>
                ))}
              </ol>
            );

          case "p":
            return (
              <p key={idx} className="my-1 leading-snug text-[18px] sm:text-[19px] text-[var(--text-main)]">
                {block.lines.map((line, lineIdx) => (
                  <React.Fragment key={lineIdx}>
                    {lineIdx > 0 && <br />}
                    {renderInline(line)}
                  </React.Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}

function parseBlocks(text: string): Block[] {
  const lines = text.split("\n");
  const blocks: Block[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    // Skip empty lines
    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++; // skip closing ```
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Headings #, ##, ###
    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "heading", level: 3, text: trimmed.slice(4).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "heading", level: 2, text: trimmed.slice(3).trim() });
      i++;
      continue;
    }
    if (trimmed.startsWith("# ")) {
      blocks.push({ type: "heading", level: 1, text: trimmed.slice(2).trim() });
      i++;
      continue;
    }

    // Blockquote >
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        const l = lines[i].trim();
        quoteLines.push(l.startsWith("> ") ? l.slice(2) : l.slice(1));
        i++;
      }
      blocks.push({ type: "quote", lines: quoteLines });
      continue;
    }

    // Bullet list item: - item or * item
    if (/^[\*\-]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const curTrim = lines[i].trim();
        if (/^[\*\-]\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^[\*\-]\s+/, ""));
          i++;
        } else if (curTrim.length > 0 && !/^[\*\-]\s+/.test(curTrim) && !/^\d+\.\s+/.test(curTrim) && !curTrim.startsWith("#") && !curTrim.startsWith(">") && !curTrim.startsWith("```")) {
          // Continuation line of bullet item
          if (items.length > 0) {
            items[items.length - 1] += " " + curTrim;
          }
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    // Numbered list item: 1. item
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const curTrim = lines[i].trim();
        if (/^\d+\.\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^\d+\.\s+/, ""));
          i++;
        } else if (curTrim.length > 0 && !/^[\*\-]\s+/.test(curTrim) && !/^\d+\.\s+/.test(curTrim) && !curTrim.startsWith("#") && !curTrim.startsWith(">") && !curTrim.startsWith("```")) {
          if (items.length > 0) {
            items[items.length - 1] += " " + curTrim;
          }
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    // Regular paragraph: collect until empty line or block start
    const pLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const curTrim = cur.trim();
      if (!curTrim) break;
      // If a list item, heading, quote or code block starts, break paragraph
      if (
        /^[\*\-]\s+/.test(curTrim) ||
        /^\d+\.\s+/.test(curTrim) ||
        curTrim.startsWith("#") ||
        curTrim.startsWith(">") ||
        curTrim.startsWith("```")
      ) {
        break;
      }
      pLines.push(cur);
      i++;
    }
    if (pLines.length > 0) {
      blocks.push({ type: "p", lines: pLines });
    }
  }

  return blocks;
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
          className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] font-mono text-xs text-[var(--cyan-soft)] border border-[var(--border-line)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{part}</React.Fragment>;
  });
}
