import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// Generate the favicon.ico using the 32x32 PNG
// ICO format: we'll use a multi-size ICO with 16, 32, 48
async function generateIco() {
  const sizes = [16, 32, 48];
  const buffers = [];
  
  for (const size of sizes) {
    const buf = await sharp('public/euquero-logo.webp')
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    buffers.push({ size, data: buf });
    console.log(`Prepared ${size}x${size} for ICO`);
  }

  // Build ICO file manually
  // ICO header: 6 bytes
  // ICONDIRENTRY: 16 bytes each
  // Image data follows
  const numImages = buffers.length;
  const headerSize = 6 + 16 * numImages;
  
  // Calculate offsets
  let offset = headerSize;
  const entries = buffers.map(({ size, data }) => {
    const entry = { size, data, offset };
    offset += data.length;
    return entry;
  });

  const icoHeader = Buffer.alloc(6);
  icoHeader.writeUInt16LE(0, 0); // reserved
  icoHeader.writeUInt16LE(1, 2); // type: ICO
  icoHeader.writeUInt16LE(numImages, 4); // number of images

  const dirEntries = Buffer.alloc(16 * numImages);
  entries.forEach(({ size, data, offset }, i) => {
    const base = i * 16;
    dirEntries.writeUInt8(size === 256 ? 0 : size, base + 0); // width (0 = 256)
    dirEntries.writeUInt8(size === 256 ? 0 : size, base + 1); // height
    dirEntries.writeUInt8(0, base + 2); // color count (0 = no palette)
    dirEntries.writeUInt8(0, base + 3); // reserved
    dirEntries.writeUInt16LE(1, base + 4); // color planes
    dirEntries.writeUInt16LE(32, base + 6); // bits per pixel
    dirEntries.writeUInt32LE(data.length, base + 8); // size of image data
    dirEntries.writeUInt32LE(offset, base + 12); // offset of image data
  });

  const icoData = Buffer.concat([icoHeader, dirEntries, ...entries.map(e => e.data)]);
  fs.writeFileSync('src/app/favicon.ico', icoData);
  console.log(`Generated favicon.ico (${icoData.length} bytes)`);
}

generateIco().catch(console.error);
