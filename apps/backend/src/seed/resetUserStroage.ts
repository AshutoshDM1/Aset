import { db } from '../utils/db';

async function main() {
  console.log('Resetting all users to the Free plan...');

  const result = await db.userStorage.updateMany({
    data: {
      plan: 'free',
      totalStorage: 1024, // 1 GB in MB
    },
  });

  console.log(`Successfully reset storage records for ${result.count} users.`);
}

main()
  .catch((e) => {
    console.error('Error resetting user storage:', e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
