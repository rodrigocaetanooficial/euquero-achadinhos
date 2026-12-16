import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteer.use(StealthPlugin());

const productUrl = process.argv[2];
if (!productUrl) {
  console.log('null');
  process.exit(0);
}

let proxyUrl = process.env.PROXY_URL;
const args = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--mute-audio'];

if (proxyUrl) {
  if (!proxyUrl.startsWith('http://') && !proxyUrl.startsWith('https://')) {
    proxyUrl = 'http://' + proxyUrl;
  }
  try {
    const urlObj = new URL(proxyUrl);
    args.push(`--proxy-server=${urlObj.host}`);
  } catch (e) {}
}

const SHOPEE_VIDEO_BASE = 'https://down-vid-sg.img.susercontent.com';

const browser = await puppeteer.launch({ headless: 'new', args });

try {
  const page = await browser.newPage();

  if (proxyUrl) {
    try {
      const urlObj = new URL(proxyUrl);
      if (urlObj.username && urlObj.password) {
        await page.authenticate({
          username: decodeURIComponent(urlObj.username),
          password: decodeURIComponent(urlObj.password)
        });
      }
    } catch (e) {}
  }

  await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36');
  await page.setViewport({ width: 1280, height: 720 });
  await page.setExtraHTTPHeaders({ 'Accept-Language': 'pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7' });

  // Capture video URLs from network traffic (most reliable method)
  const capturedVideoUrls = [];
  page.on('response', (resp) => {
    const url = resp.url();
    const ct = resp.headers()['content-type'] || '';
    if (
      url.includes('.mp4') ||
      ct.includes('video/') ||
      url.includes('vod.susercontent') ||
      url.includes('down-ws') ||
      url.includes('stream.')
    ) {
      capturedVideoUrls.push(url);
      console.error(`[capture] ${url.slice(0, 120)}`);
    }
  });

  // Navigate with networkidle2 to wait for JS to render
  await page.goto(productUrl, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => {});

  // Wait for React to mount and render the media gallery
  await new Promise(r => setTimeout(r, 3000));

  // Click on the first media thumbnail to trigger video playback
  const clicked = await page.evaluate(() => {
    const selectors = [
      'picture img',
      '[class*="media"] img',
      'img[alt]',
      'button picture',
      '[role="button"] img',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        el.click();
        return sel;
      }
    }
    return null;
  });
  if (clicked) console.error(`[click] ${clicked}`);

  // Wait for video to potentially start loading
  await new Promise(r => setTimeout(r, 3000));

  // Method 1: Return captured network URL (most reliable)
  if (capturedVideoUrls.length > 0) {
    const preferred = capturedVideoUrls.find(u => u.includes('down-ws-br')) ||
                      capturedVideoUrls.find(u => u.includes('.mp4')) ||
                      capturedVideoUrls[0];
    console.log(preferred);
    await browser.close();
    process.exit(0);
  }

  // Method 2: Check DOM for <video> / <source> elements
  const domVideoUrl = await page.evaluate(() => {
    const videos = document.querySelectorAll('video source, video');
    for (const v of videos) {
      if (v.src && v.src.startsWith('http')) return v.src;
      if (v.currentSrc && v.currentSrc.startsWith('http')) return v.currentSrc;
      const source = v.querySelector('source[src]');
      if (source && source.src && source.src.startsWith('http')) return source.src;
    }

    // Look for video URLs in data attributes
    const allElements = document.querySelectorAll('*');
    for (const el of allElements) {
      for (const attr of ['data-video-url', 'data-video', 'video-url', 'data-url', 'data-src']) {
        const val = el.getAttribute(attr);
        if (val && (val.includes('.mp4') || val.includes('vod.') || val.includes('down-ws'))) return val;
      }
    }

    return null;
  });

  if (domVideoUrl) {
    console.log(domVideoUrl.trim());
    await browser.close();
    process.exit(0);
  }

  // Method 3: Call Shopee API from the browser context (uses page cookies, bypasses anti-bot)
  const apiVideoUrl = await page.evaluate(async (url) => {
    try {
      const legacy = url.match(/i\.(\d+)\.(\d+)/);
      const clean = url.match(/product\/(\d+)\/(\d+)/);
      const match = legacy || clean;
      if (!match) return null;
      const shopId = match[1];
      const itemId = match[2];

      const resp = await fetch(`/api/v4/item/get?itemid=${itemId}&shopid=${shopId}`, {
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json',
        },
      });
      if (!resp.ok) return null;
      const data = await resp.json();
      if (data.code !== 0 || !data.data?.item) return null;

      const item = data.data.item;
      if (item.video?.url) return item.video.url;
      if (item.video?.basic?.url) return item.video.basic.url;
      if (item.videos && item.videos.length > 0) {
        return item.videos[0]?.url || item.videos[0]?.basic?.url || null;
      }
      return null;
    } catch (e) {
      return null;
    }
  }, productUrl);

  if (apiVideoUrl) {
    console.log(apiVideoUrl.trim());
    await browser.close();
    process.exit(0);
  }

  // Method 4: Search scripts and React state for video URLs
  const scriptVideoUrl = await page.evaluate(() => {
    // Check __NEXT_DATA__ / __INITIAL_STATE__
    try {
      const state = window.__NEXT_DATA__ || window.__INITIAL_STATE__ || window.__APOLLO_STATE__ || {};
      const str = JSON.stringify(state);
      const patterns = [
        /video_url["']?:?"?([^"',}\[\]]+\.mp4[^"',}\[\]]*)/,
        /"url"[:\s]*"([^"]*vod\.susercontent[^"]*)"/,
        /"url"[:\s]*"([^"]*down-ws[^"]*)"/,
        /"playUrl"[:\s]*"([^"]+)"/,
        /"videoUrl"[:\s]*"([^"]+)"/,
      ];
      for (const p of patterns) {
        const m = str.match(p);
        if (m && m[1]) return m[1];
      }
    } catch (e) {}

    // Search inline scripts
    const scripts = document.querySelectorAll('script');
    for (const s of scripts) {
      const text = s.textContent || '';
      const patterns = [
        /video_url["']?\s*:\s*["']([^"']+\.mp4[^"']*)["']/,
        /"playUrl"\s*:\s*"([^"]+)"/,
        /"videoUrl"\s*:\s*"([^"]+)"/,
        /"url"\s*:\s*"(https?:\/\/[^"]*vod\.susercontent[^"]*)"/,
        /"url"\s*:\s*"(https?:\/\/[^"]*down-ws[^"]*)"/,
      ];
      for (const p of patterns) {
        const m = text.match(p);
        if (m && m[1]) return m[1];
      }
    }

    return null;
  });

  if (scriptVideoUrl) {
    const url = scriptVideoUrl.trim();
    if (url.startsWith('http')) {
      console.log(url);
    } else if (url.startsWith('api/')) {
      console.log(SHOPEE_VIDEO_BASE + '/' + url);
    } else {
      console.log(url);
    }
    await browser.close();
    process.exit(0);
  }

  // Method 5: Relative video path in HTML (e.g. api/v4/xxx/mms/xxx.mp4)
  const html = await page.content();

  const relVideoMatch = html.match(/api\/v4\/\d+\/mms\/[^"'<>\s]+\.mp4[^"'<>\s]*/);
  if (relVideoMatch) {
    console.log(SHOPEE_VIDEO_BASE + '/' + relVideoMatch[0]);
    await browser.close();
    process.exit(0);
  }

  // Method 6: Last resort — any .mp4 URL in the full HTML
  const fallbackPatterns = [
    /https?:\/\/[^"'<>\s]+down-vid[^"'<>\s]+\.mp4[^"'<>\s]*/,
    /https?:\/\/[^"'<>\s]+down-ws[^"'<>\s]+\.mp4[^"'<>\s]*/,
    /https?:\/\/[^"'<>\s]+vod\.susercontent[^"'<>\s]+/,
    /https?:\/\/[^"'<>\s]+\.mp4[^"'<>\s]*/,
  ];
  for (const p of fallbackPatterns) {
    const m = html.match(p);
    if (m && m[0]) {
      console.log(m[0].trim());
      await browser.close();
      process.exit(0);
    }
  }

  console.log('null');
} catch (e) {
  console.error(`[error] ${e.message}`);
  console.log('null');
} finally {
  await browser.close();
}
