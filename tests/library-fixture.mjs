import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const project = fileURLToPath(new URL('../', import.meta.url));
const compiler = process.env.BLOOD || 'blood';
export const blood = compiler.includes('/') ? resolve(compiler) : compiler;

export function withLibraryConsumer(verify) {
  const scratch = mkdtempSync(join(tmpdir(), 'botnames-library-import-'));
  try {
    const provider = join(scratch, 'provider');
    const consumer = join(scratch, 'consumer');
    const bin = join(scratch, 'consumer-bin');
    mkdirSync(provider);
    mkdirSync(join(consumer, 'src'), { recursive: true });
    const env = {
      ...process.env,
      BLOOD_DB: join(scratch, 'db'),
      BLOOD_PKG_CACHE: join(scratch, 'packages'),
      BLOOD_TOOLCHAIN: 'local',
      BLOOD_OFFLINE: '1',
      XDG_CACHE_HOME: join(scratch, 'cache'),
      GIT_ALLOW_PROTOCOL: 'file',
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
    };

    function run(command, args, cwd, { fetch = false, rejects, notice, silent } = {}) {
      const result = spawnSync(command, args, {
        cwd,
        env: { ...env, BLOOD_OFFLINE: fetch ? '0' : '1' },
        encoding: 'utf8',
        timeout: 120_000,
      });
      if (result.error) throw result.error;
      const output = `${result.stdout}${result.stderr}`;
      if (rejects) {
        assert.ok(result.status > 0, `${command} ${args.join(' ')} unexpectedly succeeded:\n${output}`);
        assert.match(output, rejects);
      } else {
        assert.equal(result.status, 0, `${command} ${args.join(' ')} failed:\n${output}`);
        if (notice) assert.match(result.stderr, notice);
        if (silent) assert.equal(result.stderr, "");
      }
      return result.stdout.trim();
    }

    // Keep the workspace and adapters in the Git fixture when present so the
    // negative check exercises the dependency boundary, not a pruned checkout.
    for (const path of ['package.blood', 'workspace.blood', 'src', 'app']) {
      cpSync(join(project, path), join(provider, path), { recursive: true });
    }
    run('git', ['init', '-q', '--template='], provider);
    run('git', ['add', '.'], provider);
    run('git', [
      '-c', 'user.name=Library Fixture', '-c', 'user.email=fixture@example.invalid',
      '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Stage library fixture',
    ], provider);
    const rev = run('git', ['rev-parse', 'HEAD'], provider);
    const docs = readFileSync(join(project, 'docs', 'SDK.md'), 'utf8');
    const template = docs.match(/```text\n(Package \{[\s\S]*?)\n```/);
    const examples = [...docs.matchAll(/```blood\n(namespace demo\n[\s\S]*?)\n```/g)];
    assert.ok(template, 'the Blood SDK quickstart must contain a manifest');
    assert.equal(examples.length, 3, 'the SDK guide must contain runnable success, recovery and configured examples');
    const [[, firstRoll], [, recoveryExample], [, configuredExample]] = examples;
    const pinnedRevision = template[1].match(/rev: "([0-9a-f]{40})"/);
    assert.ok(pinnedRevision, 'the SDK manifest must pin an exact published commit');
    function manifest(capabilities, grant = '.Random') {
      writeFileSync(join(consumer, 'package.blood'), template[1]
        .replace('https://github.com/madflojo/bloody-brilliant-bot-names.git', pathToFileURL(provider).href)
        .replace(pinnedRevision[1], rev)
        .replace('caps: [.Random]', `caps: [${grant}]`)
        .replace('caps: [.Random, .Stdio]', `caps: [${capabilities}]`));
    }
    const main = join(consumer, 'src', 'main.blood');
    return verify({ scratch, consumer, bin, run, manifest, main, firstRoll, recoveryExample, configuredExample });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

export const surpriseSeed = 0x39a820e2;
const surpriseThemes = ['techbro', 'robotics', 'food', 'cryptids', 'resource'];

export function readSdkSurprise({ run, main, bin, consumer, scratch }) {
  writeFileSync(main, `namespace demo
pub fn main() -> u8 fails { botnames.InvalidTheme, std.sys.IoError } {
    provide { std.sys.Host } {
        std.sys.Stdio.write_out("\${botnames.cue_catalog()}\\n")?
        for theme in ${JSON.stringify(surpriseThemes)} {
            let roll = botnames.generate_surprise(theme, ${surpriseSeed}, 0)?
            std.sys.Stdio.write_out("\${roll.cue}\\n\${std.text.join(roll.names, "\\n")}\\n")?
        }
        0
    }
}
`);
  run(blood, ['build', '-o', bin], consumer);
  const [catalog, ...draws] = run(bin, [], scratch, { silent: true }).split('\n');
  assert.equal(draws.length, surpriseThemes.length * 6);
  return {
    catalog: JSON.parse(catalog),
    rolls: Object.fromEntries(surpriseThemes.map((theme, index) => {
      const offset = index * 6;
      return [theme, { cue: draws[offset], names: draws.slice(offset + 1, offset + 6) }];
    })),
  };
}
