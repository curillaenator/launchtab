// Состояние рабочего проекта: выпуски сайта, домены входа, действующие правила. Только чтение.
// node status.cjs <папка firebase-tools>, из корня проекта
const fs = require('fs');
const path = require('path');

const [tools] = process.argv.slice(2);
const PROJECT = 'launchtab-81b06';
const { Client } = require(path.join(tools, 'lib/apiv2'));
const { requireAuth } = require(path.join(tools, 'lib/requireAuth'));
const { selectAccount, setActiveAccount } = require(path.join(tools, 'lib/auth'));

const client = (urlPrefix) => new Client({ auth: true, urlPrefix });

async function main() {
  const options = { project: PROJECT };
  setActiveAccount(options, selectAccount(undefined, process.cwd()));
  await requireAuth(options, true);

  const hosting = client('https://firebasehosting.googleapis.com');
  const { body: history } = await hosting.get(`/v1beta1/projects/${PROJECT}/sites/${PROJECT}/releases`, {
    queryParams: { pageSize: 5 },
  });
  console.log('Выпуски сайта, первый действует сейчас:');
  for (const { releaseTime, type, message, version } of history.releases ?? []) {
    console.log(`  ${version.name.split('/').pop()}  ${releaseTime}  ${type}  ${version.status}  ${message ?? ''}`);
  }

  const identity = client('https://identitytoolkit.googleapis.com');
  const { body: auth } = await identity.get(`/admin/v2/projects/${PROJECT}/config`, {
    headers: { 'x-goog-user-project': PROJECT },
  });
  console.log('Домены входа:', auth.authorizedDomains.join(', '));

  const rules = client('https://firebaserules.googleapis.com');
  const { body: release } = await rules.get(`/v1/projects/${PROJECT}/releases/cloud.firestore`);
  const { body: ruleset } = await rules.get(`/v1/${release.rulesetName}`);
  const same = ruleset.source.files[0].content.trim() === fs.readFileSync('firestore.rules', 'utf8').trim();
  console.log(`Правила Firestore от ${release.updateTime}:`, same ? 'совпадают с репозиторием' : 'ОТЛИЧАЮТСЯ');
}

main().catch((error) => {
  console.error('ОШИБКА', error.status ?? '', String(error.message).slice(0, 300));
  process.exit(1);
});
