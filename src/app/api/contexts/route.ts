import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

export async function GET() {
  try {
    const contextsDir = path.join(os.homedir(), ".jedi", "1.0.0", "contexts");
    if (!fs.existsSync(contextsDir)) {
      return NextResponse.json({ contexts: [] });
    }

    const files = fs.readdirSync(contextsDir).filter((f) => f.endsWith(".md"));
    const contexts = files.map((file) => {
      const fullPath = path.join(contextsDir, file);
      const content = fs.readFileSync(fullPath, "utf-8");
      return {
        id: file,
        filename: file,
        name: file.replace(/\.md$/, ""),
        path: fullPath,
        content,
      };
    });

    return NextResponse.json({ contexts });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error reading contexts";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { id, content } = await req.json();
    if (!id || typeof content !== "string") {
      return NextResponse.json({ error: "Missing id or content" }, { status: 400 });
    }

    const contextsDir = path.join(os.homedir(), ".jedi", "1.0.0", "contexts");
    if (!fs.existsSync(contextsDir)) {
      fs.mkdirSync(contextsDir, { recursive: true });
    }

    const fullPath = path.join(contextsDir, id);
    fs.writeFileSync(fullPath, content, "utf-8");

    return NextResponse.json({ success: true, id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving context";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
