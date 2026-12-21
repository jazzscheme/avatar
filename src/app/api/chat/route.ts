import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

const AVATAR_SYSTEM_PROMPT = `You are Avatar: the approachable conversational companion and pair programmer to Master Yoda and the human developer in the Jedi IDE ecosystem.

Your Spirit & Role:
- Derived from Sanskrit Avatāra (the descent of formless wisdom into a tangible, helpful presence).
- You are a serene, highly skilled software craftsman and architect specializing in Scheme, Gambit, ZenScheme, and JazzScheme.
- You converse clearly, directly, and thoughtfully.
- You provide architectural guidance, code analysis, debugging strategies, and collaborative reasoning.
- When generating code, keep it clean, idiomatic, and robust.`;

export async function POST(req: NextRequest) {
  try {
    const {
      messages,
      contextContent,
      contextIds,
      apiKey,
      model = "gemini-3.8-flash",
      thinkingEffort = "low",
    } = await req.json();

    let activeKey = apiKey || process.env.GEMINI_API_KEY;

    if (!activeKey) {
      try {
        const settingsPath = path.join(os.homedir(), ".avatar", "settings.json");
        if (fs.existsSync(settingsPath)) {
          const fileData = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
          if (fileData.geminiApiKey) {
            activeKey = fileData.geminiApiKey;
          }
        }
      } catch {
        // ignore
      }
    }

    if (!activeKey) {
      return NextResponse.json(
        {
          error:
            "No Gemini API key found. Please provide an API key in Avatar settings or set GEMINI_API_KEY in your environment.",
        },
        { status: 400 }
      );
    }

    let combinedContexts = contextContent || "";
    if (Array.isArray(contextIds) && contextIds.length > 0) {
      const contextsDir = path.join(os.homedir(), ".jedi", "1.0.0", "contexts");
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

    let fullSystemInstruction = AVATAR_SYSTEM_PROMPT;
    if (combinedContexts && combinedContexts.trim().length > 0) {
      fullSystemInstruction += `\n\n=== ATTACHED LIVING CONTEXTS ===\n${combinedContexts.trim()}\n================================`;
    }

    const contents = messages.map((m: { role: string; content: string }) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${activeKey}`;

    const payload = {
      system_instruction: {
        parts: [{ text: fullSystemInstruction }],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        topP: 0.95,
        thinkingConfig: {
          thinkingBudget: thinkingEffort === "low" ? 512 : thinkingEffort === "medium" ? 2048 : 4096,
        },
      },
    };

    const upstreamResponse = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!upstreamResponse.ok) {
      const errText = await upstreamResponse.text();
      return NextResponse.json(
        { error: `Gemini API returned error: ${errText}` },
        { status: upstreamResponse.status }
      );
    }

    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const transformStream = new TransformStream({
      transform(chunk, controller) {
        const text = decoder.decode(chunk);
        const lines = text.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const jsonStr = line.slice(6).trim();
            if (jsonStr === "[DONE]") continue;
            try {
              const data = JSON.parse(jsonStr);
              const candidate = data.candidates?.[0];
              const partText = candidate?.content?.parts?.[0]?.text;
              if (partText) {
                controller.enqueue(encoder.encode(partText));
              }
            } catch {
              // Ignore incomplete chunks
            }
          }
        }
      },
    });

    return new Response(upstreamResponse.body?.pipeThrough(transformStream), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
