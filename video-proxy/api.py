#!/usr/bin/env python3
"""Shopee video extractor & downloader API - v4"""
import cloudscraper
import re, json, os, hashlib, urllib.request, urllib.parse, html as html_module
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, unquote

DOWNLOAD_DIR = "/tmp/shopee_videos"
IMAGE_CACHE_DIR = "/tmp/shopee_images"
os.makedirs(DOWNLOAD_DIR, exist_ok=True)
os.makedirs(IMAGE_CACHE_DIR, exist_ok=True)

UA_MOBILE = "Mozilla/5.0 (Linux; Android 14; SM-S908E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
UA_DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"


def load_env():
    paths = [
        "/root/.env",
        "/opt/shopee-publisher-v3/.env",
        "/root/shopee-video-extractor/.env",
    ]
    for path in paths:
        if os.path.exists(path):
            try:
                with open(path, "r") as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith("#") and "=" in line:
                            key, val = line.split("=", 1)
                            os.environ[key.strip()] = val.strip().strip('"').strip("'")
                print(f"Loaded env from {path}")
            except Exception as e:
                print(f"Failed to load env from {path}: {e}")


def parse_shop_item(shopee_url):
    """Extract shopId and itemId from Shopee URL."""
    decoded = unquote(shopee_url)
    # Format: i.{shopId}.{itemId}
    legacy = re.search(r"i\.(\d+)\.(\d+)", decoded)
    if legacy:
        return legacy.group(1), legacy.group(2)
    # Format: product/{shopId}/{itemId}
    clean = re.search(r"product/(\d+)/(\d+)", decoded)
    if clean:
        return clean.group(1), clean.group(2)
    return None, None


def extract_video_via_api(shopee_url):
    """Method 0: Call Shopee internal API directly (like the Next.js app does)."""
    shop_id, item_id = parse_shop_item(shopee_url)
    if not shop_id or not item_id:
        return None

    proxy_url = os.environ.get("PROXY_URL")
    proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else {}

    api_url = f"https://shopee.com.br/api/v4/item/get?itemid={item_id}&shopid={shop_id}"
    headers = {
        "User-Agent": UA_DESKTOP,
        "Accept": "application/json",
        "Referer": f"https://shopee.com.br/product-i.{shop_id}.{item_id}",
        "X-Requested-With": "XMLHttpRequest",
        "X-Shopee-Language": "pt-BR",
        "X-API-SOURCE": "pc",
    }

    try:
        scraper = cloudscraper.create_scraper()
        r = scraper.get(api_url, headers=headers, proxies=proxies, timeout=15)
        if r.status_code != 200:
            print(f"  [api] HTTP {r.status_code}")
            return None

        data = r.json()
        if data.get("code") != 0 or not data.get("data", {}).get("item"):
            print(f"  [api] error code={data.get('code')}, error={data.get('error')}")
            return None

        item = data["data"]["item"]

        # Video field
        video = item.get("video")
        if video:
            url = video.get("url") or video.get("basic", {}).get("url")
            if url:
                print(f"  [api] video found from video.url")
                return url

        # Videos array field
        videos = item.get("videos", [])
        if videos and len(videos) > 0:
            url = videos[0].get("url") or videos[0].get("basic", {}).get("url")
            if url:
                print(f"  [api] video found from videos[0]")
                return url

        print(f"  [api] no video in item data")
        return None
    except Exception as e:
        print(f"  [api] failed: {e}")
        return None


def extract_video_via_html(shopee_url):
    """Method 1: Cloudscraper GET + regex for video URLs in HTML."""
    proxy_url = os.environ.get("PROXY_URL")
    proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else {}

    video_url = None
    html_text = ""

    try:
        scraper = cloudscraper.create_scraper()
        r = scraper.get(shopee_url, headers={"User-Agent": UA_MOBILE}, proxies=proxies, timeout=20)
        html_text = r.text

        if r.status_code == 200:
            seen = set()
            clean_urls = []

            # Find all .mp4 URLs
            mp4s = re.findall(r'(https?://[^"\'<> ]+\.mp4(?:[^"\'<> ])*)', html_text)
            for u in mp4s:
                clean = u.rstrip("\\")
                decoded = html_module.unescape(clean)
                if decoded not in seen:
                    seen.add(decoded)
                    clean_urls.append(decoded)

            # <video src="...">
            video_srcs = re.findall(r'<video[^>]+src=["\']([^"\' ]+)["\']', html_text)
            for vs in video_srcs:
                decoded = html_module.unescape(vs)
                if decoded not in seen:
                    seen.add(decoded)
                    clean_urls.append(decoded)

            # <source src="...">
            source_srcs = re.findall(r'<source[^>]+src=["\' ]([^"\' >]+)["\' ]', html_text)
            for ss in source_srcs:
                decoded = html_module.unescape(ss)
                if decoded not in seen:
                    seen.add(decoded)
                    clean_urls.append(decoded)

            # JSON patterns: "video_url", "playUrl", "videoUrl"
            for pattern in [
                r'"video_url"[:\s]*"([^"]+)"',
                r'"playUrl"[:\s]*"([^"]+)"',
                r'"videoUrl"[:\s]*"([^"]+)"',
                r'"url"[:\s]*"(https?://[^"]*vod\.susercontent[^"]*)"',
                r'"url"[:\s]*"(https?://[^"]*down-ws[^"]*\.mp4[^"]*)"',
            ]:
                matches = re.findall(pattern, html_text)
                for m in matches:
                    decoded = html_module.unescape(m)
                    if decoded not in seen:
                        seen.add(decoded)
                        clean_urls.append(decoded)

            # Relative video paths (e.g. api/v4/xxx/mms/xxx.mp4)
            rel_paths = re.findall(r'api/v4/\d+/mms/[a-zA-Z0-9_\-\.]+\.mp4', html_text)
            for rp in rel_paths:
                full_url = f"https://down-vid-sg.img.susercontent.com/{rp}"
                if full_url not in seen:
                    seen.add(full_url)
                    clean_urls.append(full_url)

            # Prefer down-ws-br or down-vid (Brazilian CDN), then any .mp4
            br_vids = [u for u in clean_urls if "down-ws-br" in u or "down-vid" in u]
            video_url = br_vids[0] if br_vids else (clean_urls[0] if clean_urls else None)
        else:
            print(f"  [html] HTTP {r.status_code}")
    except Exception as e:
        print(f"  [html] failed: {e}")

    return video_url, html_text


def extract_video_via_puppeteer(shopee_url):
    """Method 2: Puppeteer fallback with request interception."""
    print("  [puppeteer] launching browser...")
    try:
        import subprocess

        current_dir = os.path.dirname(os.path.abspath(__file__))
        cli_path = os.path.join(current_dir, "extract_cli.mjs")
        if not os.path.exists(cli_path):
            cli_path = "/root/shopee-video-extractor/extract_cli.mjs"

        cmd = ["node", cli_path, shopee_url]
        env = os.environ.copy()
        proxy_url = os.environ.get("PROXY_URL")
        if proxy_url:
            env["PROXY_URL"] = proxy_url
        result = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=60)
        if result.returncode == 0:
            stdout_val = result.stdout.strip()
            if stdout_val and stdout_val != "null":
                print(f"  [puppeteer] success: {stdout_val[:100]}")
                return stdout_val
            print(f"  [puppeteer] returned null. stderr: {result.stderr.strip()[-200:]}")
        else:
            print(f"  [puppeteer] exit code {result.returncode}. stderr: {result.stderr.strip()[-200:]}")
    except Exception as e:
        print(f"  [puppeteer] failed: {e}")
    return None


def extract_video(shopee_url):
    """Extract video URL using multiple methods."""
    print(f"\n=== Extracting: {shopee_url[:80]} ===")

    # Method 0: Shopee internal API (fast, reliable when not blocked)
    print("[0] Trying Shopee API...")
    url = extract_video_via_api(shopee_url)
    if url:
        return url, ""

    # Method 1: Cloudscraper HTML scrape
    print("[1] Trying cloudscraper HTML...")
    url, html_text = extract_video_via_html(shopee_url)
    if url:
        return url, html_text

    # Method 2: Puppeteer fallback (slow but handles JS-rendered content)
    print("[2] Trying Puppeteer...")
    url = extract_video_via_puppeteer(shopee_url)
    if url:
        return url, ""

    print("[!] All methods failed - no video found")
    return None, html_text


def download_video(video_url):
    filename = hashlib.md5(video_url.encode()).hexdigest() + ".mp4"
    local_path = os.path.join(DOWNLOAD_DIR, filename)
    if os.path.exists(local_path):
        return local_path, filename

    proxy_url = os.environ.get("PROXY_URL")
    if proxy_url:
        proxy_support = urllib.request.ProxyHandler({"http": proxy_url, "https": proxy_url})
        opener = urllib.request.build_opener(proxy_support)
        urllib.request.install_opener(opener)

    req = urllib.request.Request(video_url, headers={
        "User-Agent": UA_MOBILE,
        "Referer": "https://shopee.com.br/",
    })
    with urllib.request.urlopen(req, timeout=120) as resp:
        with open(local_path, "wb") as f:
            f.write(resp.read())
    return local_path, filename


def proxy_image(image_url):
    """Download image via cloudscraper and cache locally."""
    filename = hashlib.md5(image_url.encode()).hexdigest()
    if ".png" in image_url.lower():
        filename += ".png"
        expected_ct = "image/png"
    elif ".webp" in image_url.lower():
        filename += ".webp"
        expected_ct = "image/webp"
    else:
        filename += ".jpg"
        expected_ct = "image/jpeg"

    local_path = os.path.join(IMAGE_CACHE_DIR, filename)
    if os.path.exists(local_path):
        return local_path, expected_ct, filename

    proxy_url = os.environ.get("PROXY_URL")
    proxies = {"http": proxy_url, "https": proxy_url} if proxy_url else {}

    scraper = cloudscraper.create_scraper()
    r = scraper.get(image_url, headers={"User-Agent": UA_MOBILE, "Referer": "https://shopee.com.br/"}, proxies=proxies, timeout=30)
    if r.status_code != 200:
        raise Exception(f"HTTP {r.status_code} fetching image")
    ct = r.headers.get("Content-Type", "")
    if "image/" not in ct and "octet-stream" not in ct:
        raise Exception(f"Invalid content type: {ct}")
    if len(r.content) < 500:
        raise Exception(f"Image too small ({len(r.content)} bytes), likely error page")
    with open(local_path, "wb") as f:
        f.write(r.content)
    return local_path, expected_ct, filename


class Handler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        print(f"[{self.client_address[0]}] {args[0]}")

    def do_GET(self):
        parsed = urlparse(self.path)
        params = {}
        if parsed.query:
            for p in parsed.query.split("&"):
                if "=" in p:
                    k, v = p.split("=", 1)
                    params[k] = urllib.parse.unquote_plus(v)

        if parsed.path.startswith("/serve/"):
            filename = parsed.path.split("/serve/")[1]
            filepath = os.path.join(DOWNLOAD_DIR, filename)
            if os.path.exists(filepath):
                self.send_response(200)
                self.send_header("Content-Type", "video/mp4")
                self.send_header("Content-Length", str(os.path.getsize(filepath)))
                self.end_headers()
                with open(filepath, "rb") as f:
                    self.wfile.write(f.read())
                return
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "File not found"}).encode())
            return

        if parsed.path == "/proxy-image-raw":
            image_url = params.get("url", "")
            if not image_url:
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"error": "Missing url"}).encode())
                return
            try:
                local_path, content_type, filename = proxy_image(image_url)
                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(os.path.getsize(local_path)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                with open(local_path, "rb") as f:
                    self.wfile.write(f.read())
                return
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"error": str(e)}).encode())
                return

        if parsed.path.startswith("/serve-image/"):
            filename = parsed.path.split("/serve-image/")[1]
            filepath = os.path.join(IMAGE_CACHE_DIR, filename)
            if os.path.exists(filepath):
                ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "jpg"
                ct = {"png": "image/png", "webp": "image/webp"}.get(ext, "image/jpeg")
                self.send_response(200)
                self.send_header("Content-Type", ct)
                self.send_header("Content-Length", str(os.path.getsize(filepath)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                with open(filepath, "rb") as f:
                    self.wfile.write(f.read())
                return
            self.send_response(404)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"error": "Image not found"}).encode())
            return

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", "127.0.0.1")
        self.end_headers()

        result = {"status": "ok"}
        if parsed.path == "/health":
            pass
        elif parsed.path == "/extract":
            url = params.get("url", "")
            if not url:
                result = {"error": "Missing url", "status": "error"}
            else:
                try:
                    video_url, html_text = extract_video(url)
                    result = {"video_url": video_url, "has_video": video_url is not None}
                except Exception as e:
                    result = {"error": str(e), "status": "error"}
        elif parsed.path == "/download":
            video_url = params.get("url", "")
            if not video_url:
                result = {"error": "Missing url", "status": "error"}
            else:
                try:
                    local_path, filename = download_video(video_url)
                    result = {
                        "filename": filename,
                        "size": os.path.getsize(local_path),
                        "public_url": f"http://127.0.0.1:3002/serve/{filename}",
                    }
                except Exception as e:
                    result = {"error": str(e), "status": "error"}
        elif parsed.path == "/proxy-image":
            image_url = params.get("url", "")
            if not image_url:
                result = {"error": "Missing url", "status": "error"}
            else:
                try:
                    local_path, content_type, filename = proxy_image(image_url)
                    result = {
                        "filename": filename,
                        "size": os.path.getsize(local_path),
                        "content_type": content_type,
                        "public_url": f"http://127.0.0.1:3002/serve-image/{filename}",
                    }
                except Exception as e:
                    result = {"error": str(e), "status": "error"}
        elif parsed.path == "/tiktok-token":
            token_path = "/tmp/tiktok_token.json"
            if os.path.exists(token_path):
                with open(token_path, "r") as f:
                    result = json.load(f)
            else:
                result = {"error": "No token file", "status": "error"}
        elif parsed.path == "/delete":
            filename = params.get("filename", "")
            path = os.path.join(DOWNLOAD_DIR, filename)
            if os.path.exists(path):
                os.remove(path)
                result = {"deleted": True}
            else:
                result = {"deleted": False, "error": "not found"}

        self.wfile.write(json.dumps(result).encode())

    def do_POST(self):
        self.send_response(501)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps({"error": "POST not allowed"}).encode())

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "127.0.0.1")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()


if __name__ == "__main__":
    load_env()
    port = 3002
    print(f"Shopee extractor v4 on port {port}")
    HTTPServer(("127.0.0.1", port), Handler).serve_forever()
