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

  // Also replace ApplicationIcon.icns in Avatar.app if it exists
  const appResources = "/Users/cartier/Applications/Avatar.app/Contents/Resources";
  if (fs.existsSync(appResources)) {
    // Generate 1024, 512, etc if needed or copy png to resources
    fs.writeFileSync(path.join(appResources, "ApplicationIcon.png"), png512);
  }
  console.log("Successfully generated crisp transparent PNG icons!");
}

generatePng();
