import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import os from "os";

function getSettingsFilePath(): string {
  const avatarDir = path.join(os.homedir(), ".avatar");
  if (!fs.existsSync(avatarDir)) {
    fs.mkdirSync(avatarDir, { recursive: true });
  }
  return path.join(avatarDir, "settings.json");
}

export async function GET() {
  try {
    const filePath = getSettingsFilePath();
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return NextResponse.json(JSON.parse(data));
    }
    // Check environment variable as fallback
    const envKey = process.env.GEMINI_API_KEY || "";
    return NextResponse.json({ geminiApiKey: envKey });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error reading settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const newSettings = await req.json();
    const filePath = getSettingsFilePath();
    fs.writeFileSync(filePath, JSON.stringify(newSettings, null, 2), "utf-8");
    return NextResponse.json({ success: true, settings: newSettings });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error saving settings";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
