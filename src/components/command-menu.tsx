"use client"

import { useEffect, useState } from "react"
import { T, useT } from "@/components/ui/t"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { Command } from "cmdk"
import { 
  LayoutDashboard, 
  Send, 
  History, 
  Link2, 
  BarChart3, 
  Settings, 
  Moon, 
  Sun, 
  Search,
  Laptop,
  Calendar,
  Radio,
  Activity,
  Bot

} from "lucide-react"

export function CommandMenu() {
  const [open, setOpen] = useState(false)
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const t = useT()

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }

    document.addEventListener("keydown", down)
    return () => document.removeEventListener("keydown", down)
  }, [])

  const runCommand = (command: () => void) => {
    setOpen(false)
    command()
  }

  return (
    <>
      {/* Botão flutuante sutil no canto inferior direito para telas desktop que serve de atalho visual para a barra de comandos */}
      <button
        onClick={() => setOpen(true)}
        className="hidden md:flex fixed bottom-4 right-4 z-40 items-center gap-2 px-3 py-1.5 rounded-full border border-border/40 bg-card/80 backdrop-blur-md text-xs text-muted-foreground shadow-sm hover:shadow-md hover:border-primary/30 transition-all cursor-pointer"
      >
        <Search className="w-3.5 h-3.5" />
        <span><T>Search commands</T></span>
        <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-muted-foreground">
          <span className="text-xs">⌘</span>K
        </kbd>
      </button>

      <Command.Dialog
        open={open}
        onOpenChange={setOpen}
        label="Global command menu"
        overlayClassName="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm"
        className="fixed left-[50%] top-[40%] z-50 w-full max-w-lg translate-x-[-50%] translate-y-[-50%] border border-border/40 bg-card/90 backdrop-blur-xl shadow-2xl rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200"
      >
        <div className="flex items-center border-b border-border/40 px-3.5">
          <Search className="w-4 h-4 text-muted-foreground shrink-0" />
          <Command.Input 
            placeholder={t("Type a command or search pages...")} 
            className="w-full bg-transparent border-0 py-3.5 px-3 text-sm outline-none placeholder:text-muted-foreground text-foreground"
          />
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-xs font-medium text-muted-foreground shrink-0">
            ESC
          </kbd>
        </div>

        <Command.List className="max-h-[300px] overflow-y-auto p-2 space-y-1">
          <Command.Empty className="py-6 text-center text-sm text-muted-foreground">
            <T>No command or page found.</T>
          </Command.Empty>

          <Command.Group heading={<T>Navigation</T>} className="text-xs font-bold text-muted-foreground px-2.5 py-1.5 uppercase tracking-wider block">
            <Command.Item 
              onSelect={() => runCommand(() => router.push("/"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <LayoutDashboard className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              <span><T>Overview (War Room)</T></span>
            </Command.Item>
            
            <Command.Item 
              onSelect={() => runCommand(() => router.push("/"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Send className="w-4 h-4 text-muted-foreground" />
              <span><T>Submit new product (War Room)</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/scheduler"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Calendar className="w-4 h-4 text-muted-foreground" />
              <span><T>Smart Scheduler</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/executions"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <History className="w-4 h-4 text-muted-foreground" />
              <span><T>View execution history</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/links"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Link2 className="w-4 h-4 text-muted-foreground" />
              <span><T>Link list</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/analytics"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <BarChart3 className="w-4 h-4 text-muted-foreground" />
              <span><T>Metrics & Analytics</T></span>
            </Command.Item>
          </Command.Group>

          <Command.Group heading={<T>Settings & Themes</T>} className="text-xs font-bold text-muted-foreground px-2.5 py-1.5 uppercase tracking-wider block mt-2 border-t border-border/20 pt-2">
            <Command.Item 
              onSelect={() => runCommand(() => router.push("/settings/platforms"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Settings className="w-4 h-4 text-muted-foreground" />
              <span><T>Integrated platforms</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/settings/diagnostics"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Activity className="w-4 h-4 text-muted-foreground" />
              <span><T>API diagnostics</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => router.push("/settings/automation"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Bot className="w-4 h-4 text-muted-foreground" />
              <span><T>Hermes automation</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => setTheme("light"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Sun className="w-4 h-4 text-amber-500" />
              <span><T>Switch to light theme</T></span>
            </Command.Item>

            <Command.Item 
              onSelect={() => runCommand(() => setTheme("dark"))}
              className="flex cursor-pointer select-none items-center rounded-xl px-2.5 py-2 text-sm outline-none hover:bg-primary/10 data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary text-foreground transition-all gap-2.5"
            >
              <Moon className="w-4 h-4 text-violet-500" />
              <span><T>Switch to dark theme</T></span>
            </Command.Item>
          </Command.Group>
        </Command.List>
      </Command.Dialog>
    </>
  )
}
