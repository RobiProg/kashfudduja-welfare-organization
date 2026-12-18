import { PrismaClient, FundType, FundStatus, UserRole, FeeKind } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // 1. Create General Fund
  const generalFund = await prisma.fund.upsert({
    where: { slug: 'general' },
    update: {},
    create: {
      slug: 'general',
      name: 'General Fund',
      type: FundType.GENERAL,
      status: FundStatus.ACTIVE,
      isSystem: true,
      description: 'General fund for operational costs and general charitable activities',
    },
  });
  console.log('General Fund:', generalFund.id);

  // 2. Create Zakat Fund
  const zakatFund = await prisma.fund.upsert({
    where: { slug: 'zakat' },
    update: {},
    create: {
      slug: 'zakat',
      name: 'Zakat Fund',
      type: FundType.ZAKAT,
      status: FundStatus.ACTIVE,
      isSystem: true,
      description: 'Zakat fund for distributions to eligible recipients',
    },
  });
  console.log('Zakat Fund:', zakatFund.id);

  // 3. Create FeeSettings
  const now = new Date();
  now.setDate(1);
  now.setHours(0, 0, 0, 0);

  const monthlyFee = await prisma.feeSetting.upsert({
    where: { kind_effectiveFrom: { kind: FeeKind.MONTHLY_CONTRIBUTION, effectiveFrom: now } },
    update: { amount: 100 },
    create: {
      kind: FeeKind.MONTHLY_CONTRIBUTION,
      amount: 100,
      effectiveFrom: now,
    },
  });
  console.log('Monthly Fee Setting:', monthlyFee.id, monthlyFee.amount);

  const membershipFee = await prisma.feeSetting.upsert({
    where: { kind_effectiveFrom: { kind: FeeKind.MEMBERSHIP_FEE, effectiveFrom: now } },
    update: { amount: 100 },
    create: {
      kind: FeeKind.MEMBERSHIP_FEE,
      amount: 100,
      effectiveFrom: now,
    },
  });
  console.log('Membership Fee Setting:', membershipFee.id, membershipFee.amount);

  // 4. Create first admin user
  const adminEmail = 'admin@kashfudduja.org';
  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123456', 12);
    const adminUser = await prisma.user.create({
      data: {
        email: adminEmail,
        name: 'System Administrator',
        passwordHash,
        role: UserRole.ADMIN,
      },
    });
    console.log('Admin User created:', adminUser.id, adminUser.email);
    console.log('Admin password: Admin@123456 (CHANGE IN PRODUCTION)');
  } else {
    console.log('Admin user already exists:', existingAdmin.id);
  }

  console.log('\nSeed completed!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });