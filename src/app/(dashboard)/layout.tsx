"use client"

import { useState } from "react"
import { AppSidebar } from "@/components/app-sidebar"
import { Menu } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CommandMenu } from "@/components/command-menu"
import { cn } from "@/lib/utils"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [isMobileOpen, setIsMobileOpen] = useState(false)

  return (
    <div className="flex h-screen bg-background relative overflow-hidden">
      {/* Decorative ambient glow blobs in the background */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary/10 dark:bg-primary/5 blur-[120px] pointer-events-none z-0" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-orange-500/5 dark:bg-orange-500/2 blur-[120px] pointer-events-none z-0" />

      {/* Mobile Backdrop Overlay */}
      <div 
        className={cn(
          "fixed inset-0 bg-background/80 backdrop-blur-sm z-40 md:hidden transition-all duration-300",
          isMobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        onClick={() => setIsMobileOpen(false)}
      />

      {/* Sidebar - responsive styles managed inside AppSidebar */}
      <AppSidebar isMobileOpen={isMobileOpen} onClose={() => setIsMobileOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 h-screen relative z-10">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between px-5 py-3.5 border-b border-border/40 bg-card/60 backdrop-blur-md sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <Button 
              variant="ghost" 
              size="icon" 
              className="w-9 h-9 rounded-xl hover:bg-muted"
              onClick={() => setIsMobileOpen(true)}
            >
              <Menu className="w-5 h-5 text-foreground" />
            </Button>
            <span className="font-extrabold text-sm tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary to-orange-500">
              Eu Quero Achadinhos
            </span>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-auto">
          <div className="w-full max-w-[1200px] p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>

      {/* Global Spotlight Command Bar */}
      <CommandMenu />
    </div>
  )
}
