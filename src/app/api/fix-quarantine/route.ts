import { NextRequest, NextResponse } from "next/server";
import { execSync } from "child_process";

export async function GET() {
  try {
    const app = "/Users/cartier/Applications/Avatar.app";
    // 1. Remove macOS quarantine attribute
    execSync(`xattr -cr "${app}"`);
    return NextResponse.json({ success: true, message: "Quarantine stripped!" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
