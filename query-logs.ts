import { prisma } from "./src/lib/prisma"

async function main() {
  const linkCount = await prisma.link.count()
  console.log("Links count:", linkCount)
  const links = await prisma.link.findMany({ take: 5 })
  console.log("Recent links:", links)
  const errors = await prisma.error.findMany({ take: 10, orderBy: { timestamp: "desc" } })
  console.log("Recent errors:", errors)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
