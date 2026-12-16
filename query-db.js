const { PrismaClient } = require('@prisma/client');
const path = require('path');

process.env.DATABASE_URL = 'file:' + path.join(__dirname, 'prisma', 'dev.db');

async function main() {
  const prisma = new PrismaClient();

  console.log('=== Instagram Execution Results (last 5) ===');
  const ir = await prisma.executionResult.findMany({
    where: { platform: 'instagram' },
    orderBy: { createdAt: 'desc' },
    take: 5,
  });
  console.log(JSON.stringify(ir, null, 2));

  console.log('\n=== Recent Executions (last 5) ===');
  const ex = await prisma.execution.findMany({
    orderBy: { createdAt: 'desc' },
    take: 5,
    include: { results: true },
  });
  console.log(JSON.stringify(ex, null, 2));

  console.log('\n=== Instagram UserPlatform Config ===');
  const pd = await prisma.userPlatform.findMany({
    where: { platform: 'instagram' },
  });
  console.log(JSON.stringify(pd, null, 2));

  console.log('\n=== All UserPlatform Enabled Status ===');
  const all = await prisma.userPlatform.findMany({
    select: { platform: true, enabled: true, config: true },
  });
  console.log(JSON.stringify(all, null, 2));

  if (ir.length > 0) {
    const execId = ir[0].executionId;
    console.log('\n=== Errors for execution ' + execId + ' ===');
    const logs = await prisma.error.findMany({
      where: { executionId: execId },
      orderBy: { timestamp: 'asc' },
    });
    console.log(JSON.stringify(logs, null, 2));

    console.log('\n=== Full Execution ' + execId + ' ===');
    const fullExec = await prisma.execution.findUnique({
      where: { id: execId },
      include: { results: true, errors: true },
    });
    console.log(JSON.stringify(fullExec, null, 2));
  }

  await prisma.$disconnect();
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
