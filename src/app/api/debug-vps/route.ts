import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth-utils";
import fs from "fs";
import path from "path";

export async function GET(request: Request) {
  const authed = await authenticate(request);
  if (authed instanceof NextResponse) return authed;

  try {
    const { searchParams } = new URL(request.url);
    
    // Fetch last 15 executions
    const executions = await prisma.execution.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: {
        results: true,
      },
    });

    // Fetch last 50 errors
    const errors = await prisma.error.findMany({
      orderBy: { timestamp: "desc" },
      take: 50,
    });

    // Check media storage directories
    const MEDIA_ROOT = process.env.MEDIA_STORAGE_PATH || path.resolve(process.cwd(), "..", "..", "media");
    const overlaysDir = path.join(MEDIA_ROOT, "overlays");
    const musicDir = path.join(MEDIA_ROOT, "music");
    
    let overlaysFiles: string[] = [];
    let musicFiles: string[] = [];
    
    try {
      if (fs.existsSync(overlaysDir)) {
        overlaysFiles = fs.readdirSync(overlaysDir);
      }
    } catch (e: any) {
      overlaysFiles = [`Error listing: ${e.message}`];
    }

    try {
      if (fs.existsSync(musicDir)) {
        musicFiles = fs.readdirSync(musicDir);
      }
    } catch (e: any) {
      musicFiles = [`Error listing: ${e.message}`];
    }

    // Check system config
    const configs = await prisma.systemConfig.findMany();

    // Read PM2 logs
    let pm2ErrorLog = "Logs not found or unreadable";
    let pm2OutLog = "Logs not found or unreadable";
    
    try {
      const errPath = path.resolve(process.cwd(), "logs", "err.log");
      if (fs.existsSync(errPath)) {
        const content = fs.readFileSync(errPath, "utf8");
        pm2ErrorLog = content.split("\n").slice(-100).join("\n");
      } else {
        pm2ErrorLog = `File not found at: ${errPath}`;
      }
    } catch (e: any) {
      pm2ErrorLog = `Error reading err log: ${e.message}`;
    }

    try {
      const outPath = path.resolve(process.cwd(), "logs", "out.log");
      if (fs.existsSync(outPath)) {
        const content = fs.readFileSync(outPath, "utf8");
        pm2OutLog = content.split("\n").slice(-100).join("\n");
      } else {
        pm2OutLog = `File not found at: ${outPath}`;
      }
    } catch (e: any) {
      pm2OutLog = `Error reading out log: ${e.message}`;
    }

    const envVariables = {
      DATABASE_URL: process.env.DATABASE_URL ? (process.env.DATABASE_URL.includes("://") ? process.env.DATABASE_URL.split("://")[0] + "://..." : "exists") : "not set",
      MEDIA_STORAGE_PATH: process.env.MEDIA_STORAGE_PATH || "not set",
      NODE_ENV: process.env.NODE_ENV || "not set",
      PORT: process.env.PORT || "not set",
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "not set",
      AUTH_URL: process.env.AUTH_URL || "not set",
      MEDIA_ROOT_RESOLVED: MEDIA_ROOT,
      overlaysDirExists: fs.existsSync(overlaysDir),
      musicDirExists: fs.existsSync(musicDir),
    };

    return NextResponse.json({
      envVariables,
      overlaysFiles,
      musicFiles,
      configs,
      executions,
      errors,
      pm2ErrorLog,
      pm2OutLog,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message, stack: e.stack }, { status: 500 });
  }
}
