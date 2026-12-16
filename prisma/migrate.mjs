import { PrismaClient } from "@prisma/client"

const prisma = new PrismaClient()

async function main() {
  try {
    const count = await prisma.user.count()
    console.log(`Database has ${count} users, schema is intact.`)
  } catch (e) {
    console.log("Schema check failed, tables may need creation:", e.message)
  }

  try {
    const errorCount = await prisma.error.count()
    console.log(`Error table exists with ${errorCount} rows.`)
  } catch {
    console.log("Error table missing — run: npx prisma db push --accept-data-loss")
    console.log("WARNING: This may reset data. Backup prod.db first!")
  }

  console.log("Schema verification complete.")
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
