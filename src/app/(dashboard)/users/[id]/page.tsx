import { T } from "@/components/ui/t"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/prisma"
import { ArrowLeft, UserPen } from "lucide-react"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EditUserForm } from "./form"

export default async function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await prisma.user.findUnique({ where: { id } })
  if (!user) notFound()

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/users">
          <Button variant="ghost" size="icon" className="rounded-xl border border-border/20">
            <ArrowLeft className="w-5 h-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-foreground via-foreground/90 to-muted-foreground flex items-center gap-2">
            <UserPen className="w-6 h-6 text-primary shrink-0" />
            <T>Edit user</T>
          </h1>
        </div>
      </div>
      <EditUserForm user={{ id: user.id, username: user.username, name: user.name || "", role: user.role, avatar: user.avatar || "", enabled: user.enabled }} />
    </div>
  )
}
