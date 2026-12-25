import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

const YODA_PORT = 44044;
const YODA_COMPACT_URL = `http://127.0.0.1:${YODA_PORT}/compact`;
const YODA_HEALTH = `http://127.0.0.1:${YODA_PORT}/health`;

export async function POST(req: NextRequest) {
  try {
    const {
      prompt,
      responseId,
      contextIds,
      contextContent,
      model = "gemini-3.8-flash",
      thinkingEffort = "low",
    } = await req.json();

    let yodaAvailable = false;
    try {
      const healthRes = await fetch(YODA_HEALTH, { method: "GET", signal: AbortSignal.timeout(1000) });
      if (healthRes.ok) {
        yodaAvailable = true;
      }
    } catch {
      yodaAvailable = false;
    }

    if (!yodaAvailable) {
      return NextResponse.json(
        { error: "Master Yoda daemon is not running (port 44044)." },
        { status: 503 }
      );
    }

    let combinedContexts = contextContent || "";
    if (Array.isArray(contextIds) && contextIds.length > 0) {
      const contextsDir = path.join(os.homedir(), ".yoda", "contexts");
      const loaded: string[] = [];
      for (const id of contextIds) {
        const p = path.join(contextsDir, id);
        if (fs.existsSync(p)) {
          loaded.push(`--- CONTEXT FILE: ${id} ---\n${fs.readFileSync(p, "utf-8")}`);
        }
      }
      if (loaded.length > 0) {
        combinedContexts = (combinedContexts ? combinedContexts + "\n\n" : "") + loaded.join("\n\n");
      }
    }

    const yodaRes = await fetch(YODA_COMPACT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: prompt || "Provide a high-density structured summary to compact conversation memory.",
        response_id: responseId,
        effort: thinkingEffort,
        model,
        context_names: contextIds || [],
        system: combinedContexts ? `=== ATTACHED LIVING CONTEXTS ===\n${combinedContexts}\n================================` : undefined,
      }),
    });

    if (!yodaRes.ok) {
      const errText = await yodaRes.text();
      return NextResponse.json(
        { error: `Master Yoda returned error (${yodaRes.status}): ${errText}` },
        { status: yodaRes.status }
      );
    }

    return new Response(yodaRes.body, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
