// Usage: npm run hash -- "your-password"
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';

const password = process.argv[2];
if (!password || password.length < 8) {
  console.error('Usage: npm run hash -- "your-password"   (min 8 characters)');
  process.exit(1);
}

const hash = await bcrypt.hash(password, 12);
console.log('\nAdd these to server/.env:\n');
console.log(`ADMIN_PASSWORD_HASH=${hash}`);
console.log(`JWT_SECRET=${crypto.randomBytes(48).toString('hex')}\n`);
