import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Escolhe o host da Graph API pela FORMA do token, nao pelo que vai ser feito.
// Mandar o token para o host errado devolve erro 190 "Cannot parse access token".
//   "IG..."   -> Instagram Login (graph.instagram.com)
//   "EAAY..." -> token de Pagina  (graph.facebook.com)
export function graphHost(token: string): string {
  return token.startsWith("IG")
    ? "https://graph.instagram.com/v22.0"
    : "https://graph.facebook.com/v22.0"
}

export const safeLocalStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return window.localStorage.getItem(key)
      }
    } catch (e) {
      console.warn("localStorage.getItem failed:", e)
    }
    return null
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.setItem(key, value)
      }
    } catch (e) {
      console.warn("localStorage.setItem failed:", e)
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(key)
      }
    } catch (e) {
      console.warn("localStorage.removeItem failed:", e)
    }
  }
}

