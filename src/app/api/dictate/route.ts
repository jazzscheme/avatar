import { NextRequest } from "next/server";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";

function findDictateBinary(): string | null {
  const candidates = [
    path.join(os.homedir(), "Devel", "psi-lab", "experiments", "dictation", "JediDictate.app", "Contents", "MacOS", "jedi-dictate"),
    path.join(os.homedir(), "Devel", "jedi", "app", "stable", "build", "stable", "JediDictate.app", "Contents", "MacOS", "jedi-dictate"),
  ];

  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return p;
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const binaryPath = findDictateBinary();
  if (!binaryPath) {
    return new Response(JSON.stringify({ error: "jedi-dictate binary not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const child = spawn(binaryPath, [], {
    stdio: ["ignore", "pipe", "pipe"],
  });

  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      const sendEvent = (event: string, data: Record<string, unknown>) => {
        const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(payload));
      };

      // Notify started
      sendEvent("status", { status: "started" });

      let buffer = "";
      child.stdout.on("data", (chunk: Buffer) => {
        buffer += chunk.toString();
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const parsed = JSON.parse(trimmed);
            if (parsed.type === "transcript") {
              sendEvent("transcript", {
                text: parsed.text || "",
                isFinal: !!parsed.is_final,
              });
            } else if (parsed.type === "error") {
              sendEvent("error", { message: parsed.message || "Dictation error" });
            } else if (parsed.type === "status") {
              sendEvent("status", { status: parsed.status });
            }
          } catch {
            // non-json line
          }
        }
      });

      child.stderr.on("data", (data: Buffer) => {
        const msg = data.toString().trim();
        if (msg) {
          sendEvent("log", { message: msg });
        }
      });

      child.on("close", (code) => {
        sendEvent("status", { status: "stopped", code });
        try {
          controller.close();
        } catch {
          // ignore if already closed
        }
      });

      child.on("error", (err) => {
        sendEvent("error", { message: err.message });
        try {
          controller.close();
        } catch {
          // ignore
        }
      });

      // Handle client disconnect / abort
      req.signal.addEventListener("abort", () => {
        try {
          child.kill("SIGTERM");
        } catch {
          // ignore
        }
      });
    },
    cancel() {
      try {
        child.kill("SIGTERM");
      } catch {
        // ignore
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
