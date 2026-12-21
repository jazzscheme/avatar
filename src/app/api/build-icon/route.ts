import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import sharp from "sharp";

export async function GET() {
  try {
    const svgPath = path.join(process.cwd(), "public", "icon.svg");
    const svgBuffer = fs.readFileSync(svgPath);

    const png512 = await sharp(svgBuffer)
      .resize(512, 512)
      .png()
      .toBuffer();

    fs.writeFileSync(path.join(process.cwd(), "public", "icon.png"), png512);
    fs.writeFileSync(path.join(process.cwd(), "public", "apple-touch-icon.png"), png512);
    fs.writeFileSync(path.join(process.cwd(), "public", "apple-touch-icon-precomposed.png"), png512);

    // Also remove the conflicting route folders in src/app if any
    const appleIconDir = path.join(process.cwd(), "src", "app", "apple-icon.png");
    if (fs.existsSync(appleIconDir) && fs.statSync(appleIconDir).isDirectory()) {
      fs.rmSync(appleIconDir, { recursive: true, force: true });
    }

    const iconDir = path.join(process.cwd(), "src", "app", "icon.png");
    if (fs.existsSync(iconDir) && fs.statSync(iconDir).isDirectory()) {
      fs.rmSync(iconDir, { recursive: true, force: true });
    }

    // Now write actual real static PNG files to src/app/apple-icon.png and src/app/icon.png
    fs.writeFileSync(path.join(process.cwd(), "src", "app", "apple-icon.png"), png512);
    fs.writeFileSync(path.join(process.cwd(), "src", "app", "icon.png"), png512);

    // Also clean up dummy tsx files
    const dummy1 = path.join(process.cwd(), "src", "app", "apple-icon.tsx");
    if (fs.existsSync(dummy1)) fs.unlinkSync(dummy1);
    const dummy2 = path.join(process.cwd(), "src", "app", "icon.tsx");
    if (fs.existsSync(dummy2)) fs.unlinkSync(dummy2);

    return NextResponse.json({ success: true, message: "Clean static PNG icons installed!" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
