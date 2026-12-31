#!/usr/bin/env bun
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const script = join(root, 'scripts/herdr-ticket/ticket-run.sh');
const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'maw-herdr-ticket-run-')));
const bin = join(temporary, 'bin'), dest = join(temporary, 'widget'), seen = join(temporary, 'claude.txt');
const session = '00000000-0000-4000-8000-000000000001';

try {
  mkdirSync(bin);
  const fake = (name, body) => writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`, { mode: 0o755 });
  fake('direnv', 'shift 2; exec "$@"');
  fake('herdr', 'exit 0');
  fake('claude', `[ "$1" = agents ] && { echo '[]'; exit 0; }
echo "cron_off=\${CLAUDE_CODE_DISABLE_CRON-unset} print=$([ "$1" = -p ] && echo yes || echo no)" > ${JSON.stringify(seen)}
echo '{"type":"result","session_id":"${session}","subtype":"success","is_error":false,"result":"done"}'`);
  const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: temporary };
  execFileSync('git', ['init', '-q', dest], { env });
  const state = join(dest, '.git', 'oneshot'), message = join(temporary, 'message.md');
  mkdirSync(state);
  writeFileSync(join(state, 'brief.md'), 'the brief\n');
  writeFileSync(message, 'the follow-up\n');

  const run = (mode, ...rest) => {
    rmSync(seen, { force: true });
    const r = spawnSync('bash', [script, mode, dest, session, ...rest], { env, encoding: 'utf8', timeout: 20_000 });
    assert.equal(r.status, 0, `${mode}: ${r.stdout}${r.stderr}`);
    assert.ok(existsSync(seen), `${mode}: claude did not start`);
    return readFileSync(seen, 'utf8').trim();
  };
  assert.equal(run('start'), 'cron_off=1 print=yes', 'a one-shot ticket gets no scheduled job: the job dies when claude -p exits');
  assert.equal(run('continue', '--message-file', message), 'cron_off=1 print=yes', 'a one-shot follow-up gets no scheduled job');
  assert.equal(run('agent'), 'cron_off=unset print=no', 'an interactive ticket keeps its scheduled jobs');
  console.log('smoke-ticket-run: 3 modes ok');
} finally {
  rmSync(temporary, { recursive: true, force: true });
}
