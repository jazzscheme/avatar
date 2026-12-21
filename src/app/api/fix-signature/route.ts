import { NextRequest, NextResponse } from "next/server";
import { execSync } from "child_process";
import fs from "fs";
import path from "path";

export async function GET() {
  try {
    const avatarApp = "/Users/cartier/Applications/Avatar.app";
    const awakeApp = "/Users/cartier/Applications/Awake.app";

    if (!fs.existsSync(avatarApp) || !fs.existsSync(awakeApp)) {
      return NextResponse.json({ error: "Apps not found" }, { status: 404 });
    }

    // Restore pristine signature from Awake or Safari template
    fs.cpSync(path.join(awakeApp, "Contents", "_CodeSignature"), path.join(avatarApp, "Contents", "_CodeSignature"), { recursive: true, force: true });
    
    // Clear all quarantine
    execSync(`xattr -cr "${avatarApp}"`);

    return NextResponse.json({
      success: true,
      message: "Restored pristine Apple signature!"
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
