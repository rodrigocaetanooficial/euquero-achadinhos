import sharp from 'sharp';

const sizes = [16, 32, 48, 64, 96, 128, 180, 192, 256, 512];

async function generateFavicons() {
  for (const size of sizes) {
    await sharp('public/euquero-logo.webp')
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(`public/favicon-${size}x${size}.png`);
    console.log(`Generated ${size}x${size}`);
  }

  // 100x100 for login page
  await sharp('public/euquero-logo.webp')
    .resize(100, 100, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile('public/logo-100x100.png');
  console.log('Generated logo-100x100.png');

  // Apple touch icon
  await sharp('public/euquero-logo.webp')
    .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile('public/apple-touch-icon.png');
  console.log('Generated apple-touch-icon.png');

  // Also copy a 32x32 as the default favicon.png
  await sharp('public/euquero-logo.webp')
    .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile('public/favicon.png');
  console.log('Generated favicon.png');

  console.log('All done!');
}

generateFavicons().catch(console.error);
