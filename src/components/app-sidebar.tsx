"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard, History, Link2, BarChart3,
  Settings, Users, ChevronLeft, ChevronRight, LogOut,
  ImageIcon, User, ChevronDown,
  MonitorPlay, Music, GlobeLock, Cpu, Settings2, Webhook, UserPlus,
  Sun, Moon, Calendar, Radio, Activity, Bot, Globe, Sparkles,
} from "lucide-react"
import { cn, safeLocalStorage } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useState, useEffect, useCallback, useRef } from "react"
import { signOut } from "next-auth/react"
import { useTheme } from "next-themes"
import { api } from "@/lib/api"
import { useLanguage } from "@/hooks/use-language"
import { translations } from "@/lib/translations"

const platformLabelsMap: Record<string, string> = {
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  instagram: "Instagram",
  facebook: "Facebook",
}

type NavItemChild = {
  href?: string
  label: string
  icon?: React.ComponentType<{ className?: string }>
  onClick?: () => void
  active?: boolean
}

type NavItem = {
  href?: string
  icon: React.ComponentType<{ className?: string }>
  label: string
  key?: string
  children?: NavItemChild[]
}

interface AppSidebarProps {
  isMobileOpen?: boolean
  onClose?: () => void
}

export function AppSidebar({ isMobileOpen = false, onClose }: AppSidebarProps) {
  const pathname = usePathname()
  const { theme, setTheme } = useTheme()
  const { lang, changeLanguage } = useLanguage()
  const [mounted, setMounted] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [avatar, setAvatar] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState("Admin")
  const [siteLogo, setSiteLogo] = useState<string | null>(null)
  const [siteName, setSiteName] = useState("Eu Quero Achadinhos")
  const [userRole, setUserRole] = useState("user")
  const [todayClicks, setTodayClicks] = useState<number>(0)
  const [userPlatforms, setUserPlatforms] = useState<any[]>([])
  const [openMenus, setOpenMenus] = useState<Record<string, boolean>>({
    settings: false,
    media: false,
    users: false,
    language: false,
  })

  const tSidebar = translations[lang].sidebar

  const mainNav: NavItem[] = [
    { href: "/publish", icon: LayoutDashboard, label: tSidebar.warRoom },
    { href: "/executions", icon: History, label: tSidebar.executions },
    { href: "/links", icon: Link2, label: tSidebar.links },
    { href: "/scheduler", icon: Calendar, label: tSidebar.scheduler },
    {
      label: tSidebar.media, icon: ImageIcon, key: "media",
      children: [
        { href: "/media/overlays", label: tSidebar.overlays, icon: MonitorPlay },
        { href: "/media/music", label: tSidebar.music, icon: Music },
      ],
    },
    { href: "/analytics", icon: BarChart3, label: tSidebar.analytics },
    { href: "/curation", icon: Sparkles, label: tSidebar.curation },
  ]

  const systemNav: NavItem[] = [
    {
      label: tSidebar.settings, icon: Settings, key: "settings",
      children: [
        { href: "/settings/platforms", label: tSidebar.platforms, icon: GlobeLock },
        { href: "/settings/llm", label: tSidebar.llm, icon: Cpu },
        { href: "/settings/general", label: tSidebar.general, icon: Settings2 },
        { href: "/settings/automation", label: tSidebar.automation, icon: Bot },
        { href: "/settings/webhook", label: tSidebar.webhook, icon: Webhook },
        { href: "/settings/integrations", label: tSidebar.integrations, icon: Link2 },
        { href: "/settings/diagnostics", label: tSidebar.diagnostics, icon: Activity },
      ],
    },
    {
      label: tSidebar.users, icon: Users, key: "users",
      children: [
        { href: "/users", label: tSidebar.users, icon: Users },
        { href: "/users/new", label: tSidebar.createUser, icon: UserPlus },
      ],
    },
    {
      label: tSidebar.language, icon: Globe, key: "language",
      children: [
        { label: "Português 🇧🇷", active: lang === "pt", onClick: () => changeLanguage("pt") },
        { label: "English 🇺🇸", active: lang === "en", onClick: () => changeLanguage("en") },
      ],
    },
  ]

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    fetch(`/api/auth/session`)
      .then(r => r.json())
      .then(data => {
        if (data?.user) {
          if (data.user.name) setDisplayName(data.user.name)
          if (data.user.image) setAvatar(data.user.image)
          if (data.user.role) setUserRole(data.user.role)
        }
      })
      .catch(() => {
        const savedAvatar = safeLocalStorage.getItem("user_avatar")
        const savedName = safeLocalStorage.getItem("user_name")
        if (savedAvatar) setAvatar(savedAvatar)
        if (savedName) setDisplayName(savedName)
      })

    // Load site branding configurations from database
    fetch(`/api/config?key=general`)
      .then(r => r.json())
      .then(data => {
        if (data?.value) {
          const v = data.value
          if (v.appName) {
            setSiteName(v.appName)
            localStorage.setItem("site_name", v.appName)
          }
          if (v.logoUrl) {
            setSiteLogo(v.logoUrl)
            localStorage.setItem("site_logo", v.logoUrl)
          }
        }
      })
      .catch(() => {
        const logo = safeLocalStorage.getItem("site_logo")
        const sName = safeLocalStorage.getItem("site_name")
        if (logo) setSiteLogo(logo)
        if (sName) setSiteName(sName)
      })
  }, [])

  const fetchStatsAndPlatforms = useCallback(() => {
    api("/api/stats")
      .then(res => res.json())
      .then(data => {
        if (data.todayClicks !== undefined) setTodayClicks(data.todayClicks)
      })
      .catch(() => {})

    api("/api/platforms")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setUserPlatforms(data)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    fetchStatsAndPlatforms()
    const timer = setInterval(fetchStatsAndPlatforms, 15000)
    return () => clearInterval(timer)
  }, [fetchStatsAndPlatforms])

  useEffect(() => {
    const handleStorage = () => {
      const a = safeLocalStorage.getItem("user_avatar"); if (a) setAvatar(a)
      const n = safeLocalStorage.getItem("user_name"); if (n) setDisplayName(n)
      const l = safeLocalStorage.getItem("site_logo"); if (l) setSiteLogo(l)
      const s = safeLocalStorage.getItem("site_name"); if (s) setSiteName(s)
    }
    // site-branding-updated fires in the same tab (storage event is cross-tab only)
    const handleBranding = (e: Event) => {
      const detail = (e as CustomEvent).detail as { appName?: string; logoUrl?: string; faviconUrl?: string }
      if (detail?.appName) setSiteName(detail.appName)
      if (detail?.logoUrl) setSiteLogo(detail.logoUrl)
    }
    window.addEventListener("storage", handleStorage)
    window.addEventListener("site-branding-updated", handleBranding)
    return () => {
      window.removeEventListener("storage", handleStorage)
      window.removeEventListener("site-branding-updated", handleBranding)
    }
  }, [])

  const initials = displayName.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2)

  const isActive = useCallback((href: string) => {
    if (href === "/") return pathname === "/"
    if (href === "/users") {
      return pathname === "/users" || (pathname.startsWith("/users/") && !pathname.startsWith("/users/new"))
    }
    return pathname === href || pathname.startsWith(href + "/")
  }, [pathname])

  const toggleMenu = (key: string) => {
    setOpenMenus(prev => ({ ...prev, [key]: !prev[key] }))
  }

  const lastPathnameRef = useRef<string | null>(null)

  useEffect(() => {
    if (lastPathnameRef.current !== pathname) {
      lastPathnameRef.current = pathname

      setOpenMenus(prev => {
        let updated = false
        const newOpenMenus = { ...prev }

        const updateMenus = (navItems: typeof mainNav) => {
          navItems.forEach(item => {
            if (item.children) {
              const menuKey = item.key || item.label
              const hasActiveChild = item.children.some(child => child.href ? isActive(child.href) : false)
              if (hasActiveChild) {
                if (!prev[menuKey]) {
                  newOpenMenus[menuKey] = true
                  updated = true
                }
              } else {
                if (prev[menuKey] && menuKey !== "language") {
                  newOpenMenus[menuKey] = false
                  updated = true
                }
              }
            }
          })
        }

        updateMenus(mainNav)
        updateMenus(systemNav)

        return updated ? newOpenMenus : prev
      })
    }
  }, [pathname, isActive, mainNav, systemNav])

  const handleLinkClick = () => {
    if (onClose) {
      onClose()
    }
  }

  const renderItem = (item: NavItem) => {
    if (item.children) {
      const menuKey = item.key || item.label
      const isOpen = openMenus[menuKey] || false
      const isChildActive = item.children.some(c => c.href ? isActive(c.href) : c.active)
      return (
        <div key={menuKey}>
          <button
            onClick={() => {
              if (collapsed) {
                setCollapsed(false)
                setOpenMenus(prev => ({ ...prev, [menuKey]: true }))
              } else {
                toggleMenu(menuKey)
              }
            }}
            className={cn(
              "flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 text-left cursor-pointer",
              isChildActive ? "text-foreground bg-muted" : "text-muted-foreground hover:text-foreground hover:bg-muted",
            )}
          >
            <item.icon className="w-[18px] h-[18px] shrink-0" />
            {!collapsed && (
              <>
                <span className="truncate flex-1">{item.label}</span>
                <ChevronDown className={cn("w-4 h-4 shrink-0 transition-transform", isOpen && "rotate-180")} />
              </>
            )}
          </button>
          {!collapsed && (
            <div className={cn(
              "ml-4 space-y-0.5 border-l border-border pl-3 overflow-hidden transition-all duration-300 ease-in-out",
              isOpen ? "max-h-[500px] mt-1 opacity-100" : "max-h-0 opacity-0 mt-0",
            )}>
              {item.children.map(child => {
                const childContent = (
                  <div className={cn(
                    "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all",
                    (child.href ? isActive(child.href) : child.active)
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted",
                  )}>
                    {child.icon ? <child.icon className="w-4 h-4 shrink-0" /> : <span className="w-4.5 h-4.5 shrink-0 flex items-center justify-center text-xs">•</span>}
                    <span className="truncate">{child.label}</span>
                  </div>
                )

                if (child.onClick) {
                  return (
                    <button 
                      key={child.label} 
                      onClick={() => {
                        child.onClick?.()
                        handleLinkClick()
                      }}
                      className="w-full text-left cursor-pointer"
                    >
                      {childContent}
                    </button>
                  )
                }

                return (
                  <Link key={child.href!} href={child.href!} onClick={handleLinkClick}>
                    {childContent}
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      )
    }
    return (
      <Link key={item.href!} href={item.href!} onClick={handleLinkClick}>
        <div className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200",
          isActive(item.href!)
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted",
        )}>
          <item.icon className="w-[18px] h-[18px] shrink-0" />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </div>
      </Link>
    )
  }

  return (
    <aside className={cn(
      "flex flex-col h-screen min-h-screen bg-sidebar border-r border-sidebar-border shadow-sm transition-all duration-300",
      "fixed md:sticky top-0 bottom-0 left-0 z-50 md:z-30",
      collapsed ? "w-[68px]" : "w-[280px]",
      isMobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
    )}>
      {/* Site Header */}
      <div className="flex items-center h-16 px-4 gap-3">
        <div className="flex items-center justify-center w-10 h-10 shrink-0 overflow-hidden">
          <img
            src={siteLogo || "/euquero-logo.webp"}
            alt="Logo"
            className="w-full h-full object-contain"
          />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <h1 className="text-sm font-bold tracking-tight truncate">{siteName}</h1>
            <p className="text-xs text-muted-foreground">v3.0</p>
          </div>
        )}
      </div>
      <Separator />

      {/* Account Identity, Logout, and Clicks Stats */}
      <div className={cn("p-3 flex flex-col gap-2.5", collapsed ? "items-center" : "px-4 py-3")}>
        <div className="flex items-center justify-between gap-2 w-full">
          <Link href="/profile" className="flex items-center gap-2.5 min-w-0" onClick={handleLinkClick}>
            <Avatar className="w-8 h-8 border border-primary/20 shrink-0">
              <AvatarImage src={avatar || undefined} alt={displayName} />
              <AvatarFallback className="text-xs bg-primary text-primary-foreground font-bold">{initials}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold truncate text-foreground leading-tight">{displayName}</p>
                <p className="text-xs text-muted-foreground leading-none mt-0.5">{userRole === "admin" ? tSidebar.admin : tSidebar.user}</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <Button 
              variant="ghost" 
              size="icon" 
              className="w-8 h-8 text-muted-foreground hover:text-destructive shrink-0 rounded-lg" 
              onClick={() => signOut({ callbackUrl: `/login` })}
              title={tSidebar.logout}
            >
              <LogOut className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>
      <Separator />

      {/* Navigation Menu */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className={cn("px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70", collapsed && "text-center")}>
          {collapsed ? "•" : tSidebar.menuSection}
        </div>
        {mainNav.map(renderItem)}
        <Separator className="my-3" />
        <div className={cn("px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground/70", collapsed && "text-center")}>
          {collapsed ? "•" : tSidebar.systemSection}
        </div>
        {systemNav.map(renderItem)}
      </nav>

      {/* Footer Controls */}
      <div className="p-3 space-y-2 border-t border-sidebar-border">
        <Button variant="outline" size="sm" onClick={() => setCollapsed(!collapsed)} className="w-full justify-center h-8 text-muted-foreground rounded-xl">
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </Button>
      </div>
    </aside>
  )
}
