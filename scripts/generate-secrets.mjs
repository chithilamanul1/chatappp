import crypto from "crypto";

const args = process.argv.slice(2);

if (args[0] === "hash") {
  const password = args[1];
  if (!password) {
    console.error("Usage: node scripts/generate-secrets.mjs hash <password>");
    process.exit(1);
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  console.log(`scrypt:${salt.toString("hex")}:${derived.toString("hex")}`);
  process.exit(0);
}

console.log("# Paste these into .env.local and Vercel Environment Variables:");
console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString("hex")}`);
console.log(`MESSAGE_ENCRYPTION_KEY=${crypto.randomBytes(32).toString("hex")}`);
console.log(`CRON_SECRET=${crypto.randomBytes(24).toString("hex")}`);
console.log("");
console.log("# To hash a user password, duress code, or decoy unlock code:");
console.log('#   node scripts/generate-secrets.mjs hash "YourPasswordHere"');
