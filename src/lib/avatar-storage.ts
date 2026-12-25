export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  toolCalls?: Array<{
    name: string;
    args: Record<string, unknown>;
    result?: string;
  }>;
}

export interface Session {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: Message[];
  contextIds?: string[];
  contextId?: string;
  effort?: "low" | "medium" | "high";
  tokenCount?: number;
  cachedTokens?: number;
  taskCost?: number;
  taskSteps?: number;
  responseId?: string;
}

export interface ContextProfile {
  id: string;
  name: string;
  path: string;
  content: string;
}

export interface AvatarSettings {
  geminiApiKey: string;
  model: string;
  yodaWsUrl: string;
  thinkingEffort: "low" | "medium" | "high";
  theme: "dark" | "light";
}

export const INITIAL_SETTINGS: AvatarSettings = {
  geminiApiKey: "",
  model: "gemini-3.8-flash",
  yodaWsUrl: "ws://localhost:55001",
  thinkingEffort: "low",
  theme: "dark",
};

export function createNewSession(title = ""): Session {
  const now = Date.now();
  return {
    id: `session_${now}_${Math.random().toString(36).substring(2, 7)}`,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
    contextIds: ["yoda.md"],
    contextId: "yoda.md",
    effort: "low",
    taskSteps: 0,
    tokenCount: 0,
    cachedTokens: 0,
    taskCost: 0,
  };
}

export function formatSessionDate(session: Session): string {
  if (!session.updatedAt && !session.createdAt) return "";
  const d = new Date(session.updatedAt || session.createdAt);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();

  if (isToday) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  }

  const yesterday = new Date();
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return `Yesterday, ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  }

  return d.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
