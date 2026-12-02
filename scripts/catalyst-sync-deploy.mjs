import { spawnSync } from 'node:child_process';

const STEPS = [
  { label: 'Typecheck workspace', cmd: 'npm', args: ['run', 'typecheck'] },
  { label: 'Run backend & frontend tests', cmd: 'npm', args: ['test'] },
  { label: 'Build API & Web Client', cmd: 'npm', args: ['run', 'build'] },
  {
    label: 'Deploy functions & client to Zoho Catalyst (ITDeskpro)',
    cmd: 'catalyst',
    args: [
      'deploy',
      '--only',
      process.platform === 'win32' ? '"functions,client"' : 'functions,client',
      '-ni',
    ],
  },
];

for (const step of STEPS) {
  console.log(`\n==> ${step.label}...`);
  const res = spawnSync(step.cmd, step.args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (res.status !== 0) {
    console.error(`\nStep failed: ${step.label} (exit ${res.status ?? 1})`);
    process.exit(res.status ?? 1);
  }
}

const healthUrl = 'https://itdeskpro-60091650180.development.catalystserverless.in/server/itdesk_api/api/v1/health';
const appUrl = 'https://itdeskpro-60091650180.development.catalystserverless.in/app/index.html';

console.log('\n==> Verifying live Catalyst deployment...');
const [healthRes, appRes] = await Promise.all([fetch(healthUrl), fetch(appUrl)]);
const healthJson = await healthRes.json().catch(() => null);

if (!healthRes.ok || !healthJson?.success) {
  console.error(`API health verification failed: HTTP ${healthRes.status}`, healthJson);
  process.exit(1);
}
if (!appRes.ok) {
  console.error(`Web client verification failed: HTTP ${appRes.status}`);
  process.exit(1);
}

console.log(`API Health OK (${healthRes.status}):`, JSON.stringify(healthJson.data));
console.log(`Web Client OK (${appRes.status}): ${appUrl}`);
