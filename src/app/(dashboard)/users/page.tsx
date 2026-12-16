import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { T } from "@/components/ui/t"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { prisma } from "@/lib/prisma"
import { Plus, Key, Pencil, Users } from "lucide-react"
import { CopyKeyButton } from "./copy-key"
import { DeleteUserButton } from "./delete-button"
import Link from "next/link"

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({ orderBy: { createdAt: "desc" } })

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <Users className="w-6 h-6 text-primary shrink-0" />
            Contas de Usuários
          </h1>
        </div>
        <Link href="/users/new" className="shrink-0">
          <Button className="rounded-xl font-bold"><Plus className="w-4 h-4 mr-2" />Novo Usuário</Button>
        </Link>
      </div>

      {users.length === 0 ? (
        <Card className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md rounded-2xl">
          <CardContent className="p-16 text-center text-sm font-semibold text-muted-foreground">
            <T>No users registered.</T>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {users.map(user => {
            const initials = (user.name || user.username).slice(0, 2).toUpperCase()
            return (
              <Card key={user.id} className="shadow-xs border-border/40 bg-card/45 backdrop-blur-md hover:shadow-md hover:-translate-y-[1px] transition-all duration-300 rounded-2xl">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar className="w-11 h-11 shrink-0 border border-border/20">
                        <AvatarImage src={user.avatar || undefined} />
                        <AvatarFallback className={`text-sm font-black ${user.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                          {initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-extrabold text-foreground truncate">{user.name || user.username}</p>
                          <Badge variant="secondary" className="text-xs font-bold rounded-md bg-muted/65 border border-border/30">
                            {user.role === "admin" ? "Admin" : "Usuário"}
                          </Badge>
                          {!user.enabled && (
                            <Badge variant="outline" className="text-xs font-bold text-red-600 border-red-200 bg-red-50 dark:bg-red-500/10 dark:text-red-400 dark:border-red-500/20 rounded-md">
                              Inativo
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-semibold">
                          @{user.username} · Cadastrado em {new Date(user.createdAt).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                        </p>
                      </div>
                    </div>
                    
                    <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 border-t sm:border-t-0 pt-3 sm:pt-0 border-border/20">
                      <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-muted/40 border border-border/20">
                        <Key className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <code className="text-xs text-muted-foreground font-mono font-bold">{user.apiKey.slice(0, 16)}...</code>
                        <CopyKeyButton text={user.apiKey} />
                      </div>
                      <div className="flex items-center gap-1">
                        <Link href={`/users/${user.id}`}>
                          <Button variant="ghost" size="icon" className="w-8 h-8 rounded-lg text-muted-foreground hover:text-foreground">
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </Link>
                        {user.role !== "admin" && (
                          <DeleteUserButton userId={user.id} username={user.username} />
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
