import { config } from 'dotenv';
import path from 'path';

// Variables already set (as in CI) win over the file.
config({ path: path.resolve(process.cwd(), 'prisma/.env.test'), quiet: true });
