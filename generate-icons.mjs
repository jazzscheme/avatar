import sharp from "sharp";
import fs from "fs";
import path from "path";

async function generatePng() {
  const svgPath = path.join(process.cwd(), "public", "icon.svg");
  const svgBuffer = fs.readFileSync(svgPath);

  // Generate 512x512 PNG with sharp
  const png512 = await sharp(svgBuffer)
    .resize(512, 512)
    .png()
    .toBuffer();

  fs.writeFileSync(path.join(process.cwd(), "public", "apple-touch-icon.png"), png512);
  fs.writeFileSync(path.join(process.cwd(), "public", "icon-512.png"), png512);
  fs.writeFileSync(path.join(process.cwd(), "public", "icon.png"), png512);

  console.log("Successfully generated crisp transparent PNG icons in public/!");
}

generatePng();
