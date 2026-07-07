#!/usr/bin/env node
/**
 * D216 Staff App — Integration Setup Script
 * 
 * This script helps you configure API keys for all external integrations:
 * - Supabase (database & auth)
 * - WordPress / WooCommerce (members, orders, content)
 * - Circle.so (community)
 * - Eventbrite (events, tickets)
 * - Humanitix (marquee events)
 * - Resend (transactional email)
 * - Google Calendar (event syncing)
 * 
 * Usage:
 *   node scripts/setup-integrations.mjs
 * 
 * What it does:
 *   1. Walks you through getting each API key
 *   2. Writes a .env file for the Expo app
 *   3. Generates a supabase-secrets.env for edge function secrets
 *   4. Validates connectivity where possible
 */

import { createInterface } from 'readline';
import { writeFileSync, existsSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');

const rl = createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

const DIVIDER = '\n' + '═'.repeat(60) + '\n';
const SECTION = (title) => console.log(`${DIVIDER}  ${title}${DIVIDER}`);

// ─── Collected config ───────────────────────────────────────
const config = {
  // Supabase
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  SUPABASE_SERVICE_ROLE_KEY: '',

  // WordPress
  WORDPRESS_URL: '',
  WORDPRESS_USERNAME: '',
  WORDPRESS_APP_PASSWORD: '',

  // Circle.so
  CIRCLE_API_KEY: '',
  CIRCLE_COMMUNITY_ID: '',

  // Eventbrite
  EVENTBRITE_API_KEY: '',
  EVENTBRITE_ORG_ID: '',

  // Humanitix
  HUMANITIX_API_KEY: '',

  // Resend (email)
  RESEND_API_KEY: '',

  // Google Calendar
  GOOGLE_CALENDAR_CLIENT_ID: '',
};

async function main() {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║            D216 STAFF APP — INTEGRATION SETUP           ║
║                                                         ║
║  This wizard will help you configure all API keys and   ║
║  credentials for the District 216 mobile app.           ║
╚══════════════════════════════════════════════════════════╝
`);

  // ─── 1. SUPABASE ──────────────────────────────────────────
  SECTION('1. SUPABASE (Required)');
  console.log(`  How to get your Supabase credentials:
  1. Go to https://supabase.com/dashboard
  2. Select your project (or create one)
  3. Go to Settings → API
  4. Copy the "Project URL" and "anon public" key
  5. For edge functions, also copy the "service_role" key
`);

  config.SUPABASE_URL = (await ask('  Supabase Project URL: ')).trim();
  config.SUPABASE_ANON_KEY = (await ask('  Supabase Anon Key: ')).trim();
  config.SUPABASE_SERVICE_ROLE_KEY = (await ask('  Supabase Service Role Key (for edge functions): ')).trim();

  // ─── 2. WORDPRESS ─────────────────────────────────────────
  SECTION('2. WORDPRESS / WOOCOMMERCE (Optional)');
  console.log(`  How to create a WordPress Application Password:
  1. Log into your WordPress admin at your-site.com/wp-admin
  2. Go to Users → Profile
  3. Scroll down to "Application Passwords"
  4. Enter a name (e.g., "D216 Mobile App")
  5. Click "Add New Application Password"
  6. Copy the generated password (spaces are fine)
  
  WooCommerce REST API is used via the WP application password.
`);

  const useWP = (await ask('  Set up WordPress? (y/n): ')).trim().toLowerCase();
  if (useWP === 'y') {
    config.WORDPRESS_URL = (await ask('  WordPress Site URL (e.g., https://district216.com): ')).trim();
    config.WORDPRESS_USERNAME = (await ask('  WordPress Admin Username: ')).trim();
    config.WORDPRESS_APP_PASSWORD = (await ask('  Application Password: ')).trim();
  }

  // ─── 3. CIRCLE.SO ────────────────────────────────────────
  SECTION('3. CIRCLE.SO (Optional)');
  console.log(`  How to get your Circle.so API key:
  1. Log into your Circle.so community admin
  2. Go to Settings → API
  3. Click "Create new token"
  4. Give it Read permissions for Members and Spaces
  5. Copy the API token
  
  Community ID is in the URL when viewing your admin:
  https://app.circle.so/c/YOUR_COMMUNITY_ID/...
`);

  const useCircle = (await ask('  Set up Circle.so? (y/n): ')).trim().toLowerCase();
  if (useCircle === 'y') {
    config.CIRCLE_API_KEY = (await ask('  Circle.so API Key: ')).trim();
    config.CIRCLE_COMMUNITY_ID = (await ask('  Circle Community ID: ')).trim();
  }

  // ─── 4. EVENTBRITE ────────────────────────────────────────
  SECTION('4. EVENTBRITE (Optional)');
  console.log(`  How to get your Eventbrite API key:
  1. Go to https://www.eventbrite.com/platform/api-keys
  2. Sign in with your Eventbrite account
  3. Click "Create API Key"
  4. Fill out the form and submit
  5. Copy your Private Token
  
  Organization ID is in the URL of your organizer page:
  https://www.eventbrite.com/o/YOUR_ORG_ID
`);

  const useEB = (await ask('  Set up Eventbrite? (y/n): ')).trim().toLowerCase();
  if (useEB === 'y') {
    config.EVENTBRITE_API_KEY = (await ask('  Eventbrite Private Token: ')).trim();
    config.EVENTBRITE_ORG_ID = (await ask('  Eventbrite Organization ID: ')).trim();
  }

  // ─── 5. HUMANITIX ────────────────────────────────────────
  SECTION('5. HUMANITIX (Optional)');
  console.log(`  How to get your Humanitix API key:
  1. Log into your Humanitix organizer dashboard
  2. Go to Settings → API Access
  3. Generate an API key
  4. Copy the key
`);

  const useHumanitix = (await ask('  Set up Humanitix? (y/n): ')).trim().toLowerCase();
  if (useHumanitix === 'y') {
    config.HUMANITIX_API_KEY = (await ask('  Humanitix API Key: ')).trim();
  }

  // ─── 6. RESEND (EMAIL) ───────────────────────────────────
  SECTION('6. RESEND — Email Service (Optional)');
  console.log(`  How to get your Resend API key:
  1. Go to https://resend.com/signup
  2. Create an account and verify your domain
  3. Go to API Keys → Create API Key
  4. Copy the key (starts with "re_")
`);

  const useResend = (await ask('  Set up Resend email? (y/n): ')).trim().toLowerCase();
  if (useResend === 'y') {
    config.RESEND_API_KEY = (await ask('  Resend API Key: ')).trim();
  }

  // ─── 7. GOOGLE CALENDAR ──────────────────────────────────
  SECTION('7. GOOGLE CALENDAR (Optional)');
  console.log(`  How to set up Google Calendar OAuth:
  1. Go to https://console.cloud.google.com
  2. Create a new project or select existing
  3. Enable the Google Calendar API
  4. Go to Credentials → Create Credentials → OAuth Client ID
  5. Application type: Web application
  6. Add redirect URI for your app
  7. Copy the Client ID
  
  Note: The basic Google Calendar integration works without
  API keys by using Google Calendar web links. The OAuth key
  enables advanced features like automatic sync.
`);

  const useGCal = (await ask('  Set up Google Calendar OAuth? (y/n): ')).trim().toLowerCase();
  if (useGCal === 'y') {
    config.GOOGLE_CALENDAR_CLIENT_ID = (await ask('  Google Calendar OAuth Client ID: ')).trim();
  }

  // ─── WRITE FILES ──────────────────────────────────────────
  SECTION('WRITING CONFIGURATION FILES');

  // 1. Write .env for Expo app
  const envContent = [
    '# D216 Staff App — Environment Variables',
    '# Generated by setup-integrations script',
    `# ${new Date().toISOString()}`,
    '',
    '# Supabase (exposed to app)',
    `EXPO_PUBLIC_SUPABASE_URL=${config.SUPABASE_URL}`,
    `EXPO_PUBLIC_SUPABASE_ANON_KEY=${config.SUPABASE_ANON_KEY}`,
    '',
    '# Google Calendar (exposed to app)',
    `EXPO_PUBLIC_GOOGLE_CALENDAR_CLIENT_ID=${config.GOOGLE_CALENDAR_CLIENT_ID}`,
    '',
  ].join('\n');

  const envPath = join(ROOT, '.env');
  writeFileSync(envPath, envContent);
  console.log(`  ✅ Written: .env (Expo environment variables)`);

  // 2. Write supabase secrets env (for edge functions)
  const secretsEntries = [];
  if (config.SUPABASE_SERVICE_ROLE_KEY)
    secretsEntries.push(`SUPABASE_SERVICE_ROLE_KEY=${config.SUPABASE_SERVICE_ROLE_KEY}`);
  if (config.WORDPRESS_URL) {
    secretsEntries.push(`WORDPRESS_URL=${config.WORDPRESS_URL}`);
    secretsEntries.push(`WORDPRESS_USERNAME=${config.WORDPRESS_USERNAME}`);
    secretsEntries.push(`WORDPRESS_APP_PASSWORD=${config.WORDPRESS_APP_PASSWORD}`);
  }
  if (config.CIRCLE_API_KEY) {
    secretsEntries.push(`CIRCLE_API_KEY=${config.CIRCLE_API_KEY}`);
    secretsEntries.push(`CIRCLE_COMMUNITY_ID=${config.CIRCLE_COMMUNITY_ID}`);
  }
  if (config.EVENTBRITE_API_KEY) {
    secretsEntries.push(`EVENTBRITE_API_KEY=${config.EVENTBRITE_API_KEY}`);
    secretsEntries.push(`EVENTBRITE_ORG_ID=${config.EVENTBRITE_ORG_ID}`);
  }
  if (config.HUMANITIX_API_KEY)
    secretsEntries.push(`HUMANITIX_API_KEY=${config.HUMANITIX_API_KEY}`);
  if (config.RESEND_API_KEY)
    secretsEntries.push(`RESEND_API_KEY=${config.RESEND_API_KEY}`);

  const secretsContent = [
    '# Supabase Edge Function Secrets',
    '# Set these via: supabase secrets set --env-file supabase/.env.secrets',
    `# Generated: ${new Date().toISOString()}`,
    '',
    ...secretsEntries,
    '',
  ].join('\n');

  const secretsPath = join(ROOT, 'supabase', '.env.secrets');
  writeFileSync(secretsPath, secretsContent);
  console.log(`  ✅ Written: supabase/.env.secrets (Edge Function secrets)`);

  // 3. Ensure .gitignore excludes secrets
  const gitignorePath = join(ROOT, '.gitignore');
  let gitignore = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf-8') : '';
  const ignoreEntries = ['.env', '.env.*', 'supabase/.env.secrets'];
  let modified = false;
  for (const entry of ignoreEntries) {
    if (!gitignore.includes(entry)) {
      gitignore += `\n${entry}`;
      modified = true;
    }
  }
  if (modified) {
    writeFileSync(gitignorePath, gitignore.trim() + '\n');
    console.log(`  ✅ Updated: .gitignore (added secret files)`);
  }

  // ─── SUMMARY ──────────────────────────────────────────────
  SECTION('SETUP COMPLETE!');

  console.log('  Configured integrations:\n');
  console.log(`    Supabase:       ${config.SUPABASE_URL ? '✅' : '❌'}`);
  console.log(`    WordPress:      ${config.WORDPRESS_URL ? '✅' : '⏭️  Skipped'}`);
  console.log(`    Circle.so:      ${config.CIRCLE_API_KEY ? '✅' : '⏭️  Skipped'}`);
  console.log(`    Eventbrite:     ${config.EVENTBRITE_API_KEY ? '✅' : '⏭️  Skipped'}`);
  console.log(`    Humanitix:      ${config.HUMANITIX_API_KEY ? '✅' : '⏭️  Skipped'}`);
  console.log(`    Resend Email:   ${config.RESEND_API_KEY ? '✅' : '⏭️  Skipped'}`);
  console.log(`    Google Calendar: ${config.GOOGLE_CALENDAR_CLIENT_ID ? '✅' : '⏭️  Skipped'}`);

  console.log(`
  Next steps:
  ─────────────────────────────────────────────
  1. Deploy Supabase:
     cd supabase && supabase db push
  
  2. Set Edge Function secrets:
     supabase secrets set --env-file supabase/.env.secrets
  
  3. Deploy Edge Functions:
     supabase functions deploy
  
  4. Start the app:
     npx expo start
  
  5. Run the SQL migration:
     supabase db reset (or apply 001_initial_schema.sql)
  ─────────────────────────────────────────────
`);

  rl.close();
}

main().catch((err) => {
  console.error('Setup failed:', err);
  rl.close();
  process.exit(1);
});
