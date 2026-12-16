import type { Metadata } from "next"
import TermsContent from "./TermsContent"

export const metadata: Metadata = {
  title: "Eu Quero Achadinhos Terms of Service",
  description: "Terms of Service for Eu Quero Achadinhos.",
}

export default function TermsPage() {
  return <TermsContent />
}
