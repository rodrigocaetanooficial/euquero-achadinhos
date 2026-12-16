import NextAuth from "next-auth"
import Credentials from "next-auth/providers/credentials"
import { compare } from "bcryptjs"
import { prisma } from "@/lib/prisma"

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: process.env.AUTH_SECRET,
  basePath: "/api/auth",
  trustHost: true,
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        username: { label: "Usuário", type: "text" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        console.log("[AUTH DEBUG] Authorize called with identifier:", credentials?.username)
        if (!credentials?.username || !credentials?.password) {
          console.log("[AUTH DEBUG] Missing username or password")
          return null
        }

        const identifier = credentials.username as string
        const user = await prisma.user.findFirst({
          where: {
            OR: [
              { username: { equals: identifier } },
              { email: { equals: identifier } },
            ],
          },
        })

        if (!user) {
          console.log("[AUTH DEBUG] User not found for identifier:", identifier)
          return null
        }

        if (!user.enabled) {
          console.log("[AUTH DEBUG] User found but is disabled:", identifier)
          return null
        }

        const valid = await compare(credentials.password as string, user.passwordHash)
        console.log("[AUTH DEBUG] Password check result:", valid)

        if (!valid) {
          return null
        }

        console.log("[AUTH DEBUG] Authorization successful for user:", user.username)
        return {
          id: user.id,
          name: user.name,
          email: user.email ?? undefined,
          image: user.avatar ?? undefined,
          role: user.role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id
        token.role = (user as { role?: string }).role
      }
      if (trigger === "update" && session) {
        if (session.name) token.name = session.name
        if (session.email) token.email = session.email
        if (session.image) token.picture = session.image
        if (session.picture) token.picture = session.picture
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        ;(session.user as { role?: string }).role = token.role as string | undefined
      }
      return session
    },
  },
  pages: {
    signIn: "/login",
  },
  session: {
    strategy: "jwt",
  },
  cookies: {
    sessionToken: {
      name: "authjs.session-token",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
    callbackUrl: {
      name: "authjs.callback-url",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
    csrfToken: {
      name: "authjs.csrf-token",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
    pkceCodeVerifier: {
      name: "authjs.pkce.code-verifier",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true, maxAge: 900 },
    },
    nonce: {
      name: "authjs.nonce",
      options: { httpOnly: true, sameSite: "lax", path: "/", secure: true },
    },
  },
})
