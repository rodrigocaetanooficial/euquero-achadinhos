import "dotenv/config"
import { prisma } from "../src/lib/prisma"

async function main() {
  const executions = await prisma.execution.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: {
      results: true
    }
  })

  console.log("=== LAST EXECUTIONS ===")
  for (const exec of executions) {
    console.log(`Execution ID: ${exec.id} | Status: ${exec.status} | Created: ${exec.createdAt}`)
    for (const res of exec.results) {
      console.log(`  - Platform: ${res.platform} | Status: ${res.status} | Error: ${res.errorMessage}`)
    }
  }

  const errors = await prisma.error.findMany({
    orderBy: { timestamp: 'desc' },
    take: 20
  })

  console.log("\n=== LAST ERRORS ===")
  for (const err of errors) {
    console.log(`[${err.level}] [${err.source}] ${err.message} | Details: ${err.details}`)
  }
}

main().catch(console.error).finally(() => prisma.$disconnect())
