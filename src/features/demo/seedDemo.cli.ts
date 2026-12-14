import 'dotenv/config';
import { prisma } from '@/infrastructure/prisma/client';
import { seedDemo } from '@/features/demo/demoSeed';

seedDemo({ replacePhotos: true })
  .then(({ personas, posts, photosSkipped }) => {
    const photos = photosSkipped ? ' (without photos: storage is not configured)' : '';
    console.log(`Demo ready: ${personas} personas, ${posts} posts${photos}.`);
  })
  .catch(error => {
    console.error('Demo seed failed:', error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
