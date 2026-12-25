import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

const SESSIONS_DIR = path.join(os.homedir(), ".yoda", "sessions");
const TRASH_DIR = path.join(os.homedir(), ".yoda", "trash");

function ensureDirs() {
  if (!fs.existsSync(SESSIONS_DIR)) {
    fs.mkdirSync(SESSIONS_DIR, { recursive: true });
  }
  if (!fs.existsSync(TRASH_DIR)) {
    fs.mkdirSync(TRASH_DIR, { recursive: true });
  }
}

// GET /api/sessions -> list all sessions or load single session (?id=...)
export async function GET(req: NextRequest) {
  try {
    ensureDirs();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (id) {
      const filePath = path.join(SESSIONS_DIR, `${id}.json`);
      if (!fs.existsSync(filePath)) {
        return NextResponse.json({ error: "Session not found" }, { status: 404 });
      }
      const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      return NextResponse.json(data);
    }

    // List all
    const files = fs.readdirSync(SESSIONS_DIR).filter((f) => f.endsWith(".json"));
    const sessions = [];

    for (const file of files) {
      try {
        const fullPath = path.join(SESSIONS_DIR, file);
        const content = fs.readFileSync(fullPath, "utf-8");
        const session = JSON.parse(content);
        sessions.push(session);
      } catch {
        // ignore corrupted files
      }
    }

    sessions.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return NextResponse.json({ sessions });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error reading sessions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// POST /api/sessions -> save or batch sync sessions
export async function POST(req: NextRequest) {
  try {
    ensureDirs();
    const body = await req.json();

    // If single session passed: { session: ... } or direct session object
    const session = body.session || (body.id && body.messages ? body : null);

    if (session && session.id) {
      const filePath = path.join(SESSIONS_DIR, `${session.id}.json`);
      fs.writeFileSync(filePath, JSON.stringify(session, null, 2), "utf-8");
      return NextResponse.json({ success: true, id: session.id });
    }

    // If batch sessions passed: { sessions: [...] }
    if (Array.isArray(body.sessions)) {
      for (const s of body.sessions) {
        if (s && s.id) {
          const filePath = path.join(SESSIONS_DIR, `${s.id}.json`);
          fs.writeFileSync(filePath, JSON.stringify(s, null, 2), "utf-8");
        }
      }
      return NextResponse.json({ success: true, count: body.sessions.length });
    }

    return NextResponse.json({ error: "Invalid session payload" }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

// DELETE /api/sessions?id=... -> move to trash
export async function DELETE(req: NextRequest) {
  try {
    ensureDirs();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing session id" }, { status: 400 });
    }

    const src = path.join(SESSIONS_DIR, `${id}.json`);
    const dst = path.join(TRASH_DIR, `${id}.json`);

    if (fs.existsSync(src)) {
      fs.renameSync(src, dst);
      return NextResponse.json({ success: true, id });
    }

    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error deleting session";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
