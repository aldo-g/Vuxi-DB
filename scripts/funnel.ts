/**
 * Shows how many people get how far, and the most common browser errors.
 *
 * Usage:
 *   npx ts-node scripts/funnel.ts            (last 30 days)
 *   npx ts-node scripts/funnel.ts --days 7
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const i = process.argv.indexOf('--days');
  const days = i === -1 ? 30 : Number(process.argv[i + 1]);
  if (!(days > 0 && days <= 90)) throw new Error('--days must be between 1 and 90: older events are deleted');
  const createdAt = { gte: new Date(Date.now() - days * 24 * 60 * 60 * 1000) };

  console.table({
    'Homepage views': await prisma.event.count({ where: { name: 'page_view', path: '/', createdAt } }),
    'Signup page views': await prisma.event.count({ where: { name: 'page_view', path: '/create-account', createdAt } }),
    'Accounts created': await prisma.user.count({ where: { createdAt } }),
    '... with a confirmed email': await prisma.user.count({ where: { createdAt, emailVerified: { not: null } } }),
    'Scans started': await prisma.event.count({ where: { name: 'capture_started', createdAt } }),
    'Scans captured': await prisma.analysisRun.count({ where: { createdAt } }),
    'Reports completed': await prisma.analysisRun.count({ where: { createdAt, status: 'completed' } }),
    'Reports failed': await prisma.analysisRun.count({ where: { createdAt, status: 'failed' } }),
  });

  const errors = await prisma.event.groupBy({
    by: ['path', 'detail'],
    where: { name: 'error', createdAt },
    _count: { _all: true },
    orderBy: { _count: { id: 'desc' } },
    take: 10,
  });
  console.log('\nMost common browser errors');
  console.table(errors.map(({ path, detail, _count }) => ({ times: _count._all, path, detail })));
}

main()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
