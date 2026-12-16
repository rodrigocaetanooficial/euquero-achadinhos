import type { Metadata } from "next"
import PrivacyContent from "./PrivacyContent"

export const metadata: Metadata = {
  title: "Eu Quero Achadinhos Privacy Policy",
  description: "Privacy Policy for Eu Quero Achadinhos.",
}

export default function PrivacyPage() {
  return <PrivacyContent />
}
