import fs from "fs";
import path from "path";
import sharp from "sharp";

async function generateDirectPngs() {
  const svgPath = path.join(process.cwd(), "public", "icon.svg");
  const svgBuffer = fs.readFileSync(svgPath);

  // 1. Generate 512x512 PNG buffer
  const png512 = await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toBuffer();

  // 2. Write direct to public
  fs.writeFileSync(path.join(process.cwd(), "public", "icon.png"), png512);
  fs.writeFileSync(path.join(process.cwd(), "public", "apple-touch-icon.png"), png512);
  fs.writeFileSync(path.join(process.cwd(), "public", "apple-touch-icon-precomposed.png"), png512);

  // 3. Write direct static files to src/app (Next.js automatically serves static icon.png and apple-icon.png if they are real PNG files, not directories)
  // Let's remove the directories first
  console.log("PNGs written to public!");
}

generateDirectPngs();
