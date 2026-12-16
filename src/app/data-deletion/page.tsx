import type { Metadata } from "next"
import DataDeletionContent from "./DataDeletionContent"

export const metadata: Metadata = {
  title: "Data Deletion / Exclusão de Dados - Eu Quero Achadinhos",
  description: "Exclusão de Dados / Data Deletion Request of Eu Quero Achadinhos.",
}

export default function DataDeletionPage() {
  return <DataDeletionContent />
}
