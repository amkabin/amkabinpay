import 'dotenv/config';
import { hashPassword } from '../src/lib/auth.js';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD;
  if (!adminEmail || !adminPassword || adminPassword.length < 12) {
    throw new Error('ADMIN_EMAIL and ADMIN_INITIAL_PASSWORD (12+ characters) must be set before seeding.');
  }

  const existing = await prisma.admin.findUnique({ where: { email: adminEmail.toLowerCase().trim() } });
  if (existing) {
    console.log(`Admin already exists: ${adminEmail}`);
    return;
  }

  await prisma.admin.create({
    data: {
      email: adminEmail.toLowerCase().trim(),
      passwordHash: await hashPassword(adminPassword),
      fullName: 'Amkabin Administrator',
    },
  });
  console.log(`Seeded admin: ${adminEmail}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : 'Seed failed.');
    await prisma.$disconnect();
    process.exit(1);
  });
