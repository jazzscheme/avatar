import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import sharp from "sharp";
import { execSync } from "child_process";

export async function GET() {
  try {
    const svgPath = path.join(process.cwd(), "public", "icon.svg");
    const svgBuffer = fs.readFileSync(svgPath);

    // 1. Generate 1024x1024 master PNG
    const png1024 = await sharp(svgBuffer).resize(1024, 1024).png().toBuffer();
    const masterPng = "/tmp/avatar_master.png";
    fs.writeFileSync(masterPng, png1024);

    const tempIconset = "/tmp/avatar_icon.iconset";
    if (fs.existsSync(tempIconset)) {
      fs.rmSync(tempIconset, { recursive: true, force: true });
    }
    fs.mkdirSync(tempIconset, { recursive: true });

    // Generate standard iconset sizes for macOS
    const sizes = [16, 32, 128, 256, 512];
    for (const s of sizes) {
      execSync(`sips -z ${s} ${s} "${masterPng}" --out "${tempIconset}/icon_${s}x${s}.png" > /dev/null 2>&1`);
      const s2 = s * 2;
      execSync(`sips -z ${s2} ${s2} "${masterPng}" --out "${tempIconset}/icon_${s}x${s}@2x.png" > /dev/null 2>&1`);
    }

    const appBundle = "/Users/cartier/Applications/Avatar.app";
    const destIcns = path.join(appBundle, "Contents", "Resources", "ApplicationIcon.icns");

    if (fs.existsSync(appBundle)) {
      // 2. Compile to native Apple ICNS
      execSync(`iconutil -c icns "${tempIconset}" -o "${destIcns}"`);

      // 3. Re-sign the app bundle so macOS Gatekeeper never complains!
      execSync(`codesign --force --deep --sign - "${appBundle}"`);

      // 4. Touch bundle to flush LaunchServices
      execSync(`touch "${appBundle}"`);
    }

    return NextResponse.json({
      success: true,
      message: "Successfully generated native ICNS and re-signed Avatar.app!"
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
