import { hashPassword } from '../src/lib/auth.js';
import { prisma } from '../src/lib/prisma.js';

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@amkabintech.co.ke';
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'Amkabin#Pay2026';

  const existing = await prisma.admin.findUnique({ where: { email: adminEmail } });
  if (existing) {
    console.log(`Admin already exists: ${adminEmail}`);
    return;
  }

  const passwordHash = await hashPassword(adminPassword);

  await prisma.admin.create({
    data: {
      email: adminEmail,
      passwordHash,
      fullName: 'Amkabin Administrator',
    },
  });

  console.log(`Seeded admin: ${adminEmail}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
