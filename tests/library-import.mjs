import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { loadGenerator } from '../build/site/generator.mjs';

const project = fileURLToPath(new URL('../', import.meta.url));
const compiler = process.env.BLOOD || 'blood';
const blood = compiler.includes('/') ? resolve(compiler) : compiler;

test('a file-only Git consumer can run the SDK quickstart and recover from invalid input', async () => {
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
    assert.equal(examples.length, 2, 'the SDK guide must contain runnable success and recovery examples');
    const [[, firstRoll], [, recoveryExample]] = examples;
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
    manifest('.Random, .Stdio');
    assert.match(firstRoll, /techbro_names\("lint"\)/);
    writeFileSync(main, firstRoll);
    run(blood, ['pkg', 'lock'], consumer, { fetch: true });
    run(blood, ['pkg', 'lock', '--offline'], consumer);
    run(blood, ['check'], consumer);
    run(blood, ['build', '-o', bin], consumer);
    const { cues } = JSON.parse(readFileSync(join(project, 'data', 'techbro-names.json'), 'utf8'));
    function assertCueRoll(output, cue) {
      const names = output.split('\n');
      assert.equal(names.length, 5);
      assert.equal(new Set(names).size, 5);
      const curated = new Set(cues[cue].curated.map(entry => entry.name));
      assert.ok(names.slice(0, 3).every(name => curated.has(name)), names.join(', '));
    }
    assertCueRoll(run(bin, [], scratch, { silent: true }), 'lint');

    writeFileSync(main, recoveryExample);
    run(blood, ['build', '-o', bin], consumer);
    assertCueRoll(run(bin, [], scratch, { notice: /Retrying with diagnose/ }), 'diagnose');

    writeFileSync(main, firstRoll.replace('botnames.techbro_names("lint")?', 'botnames.default_names()?'));
    run(blood, ['build', '-o', bin], consumer);
    const foodNames = run(bin, [], scratch, { silent: true }).split('\n');
    const { general } = JSON.parse(readFileSync(join(project, 'data', 'food-names.json'), 'utf8'));
    assert.equal(foodNames.length, 5);
    assert.equal(new Set(foodNames).size, 5);
    assert.ok(foodNames.every(name => general.includes(name)), foodNames.join(', '));

    writeFileSync(main, `namespace demo
pub fn main() -> u8 fails { botnames.InvalidTheme, std.sys.IoError } {
    provide { std.sys.Host } {
        std.sys.Stdio.write_out("\${botnames.cue_catalog()}\\n")?
        for theme in ["techbro", "robotics", "food", "cryptids", "resource"] {
            let roll = botnames.generate_surprise(theme, 0x39a820e2, 0)?
            std.sys.Stdio.write_out("\${roll.cue}\\n\${std.text.join(roll.names, "\\n")}\\n")?
        }
        0
    }
}
`);
    run(blood, ['build', '-o', bin], consumer);
    const [catalog, ...draws] = run(bin, [], scratch, { silent: true }).split('\n');
    assert.deepEqual(JSON.parse(catalog), JSON.parse(readFileSync(join(project, 'web', 'job-cues.json'), 'utf8')));
    const wasm = await loadGenerator(readFileSync(join(project, 'build', 'site', 'botnames.wasm')));
    const seed = 0x39a820e2;
    const cue = wasm.surpriseJob(seed);
    assert.deepEqual(draws, [
      cue, ...wasm.names(cue, seed),
      '', ...wasm.robotics('surprise', seed),
      '', ...wasm.food('', seed),
      '', ...wasm.cryptids(seed),
      '', ...wasm.resource(seed),
    ]);

    manifest('.Random');
    const randomOnly = `namespace demo
pub fn main() -> u8 needs { std.sys.Random } fails { std.os.Errno } {
    let names: Vec<str> = botnames.default_names()?
    assert names.len() == 5
    0
}
`;
    writeFileSync(main, randomOnly);
    run(blood, ['pkg', 'lock', '--offline'], consumer);
    run(blood, ['build', '-o', bin], consumer);
    assert.equal(run(bin, [], scratch), '');

    const techbroOnly = `namespace demo
pub fn main() -> u8 needs { std.sys.Random } fails { botnames.InvalidJob, std.os.Errno } {
    let recovered = try { botnames.techbro_names("two words")? } catch {
        botnames.InvalidJob {} => botnames.techbro_names(" DIFF ")?
        _ => ?
    }
    assert recovered.len() == 5
    assert botnames.techbro_names("orbit")?.len() == 5
    assert botnames.default_names()?.len() == 5
    0
}
`;
    writeFileSync(main, techbroOnly);
    run(blood, ['build', '-o', bin], consumer);
    assert.equal(run(bin, [], scratch), '');

    writeFileSync(main, randomOnly.replace(' needs { std.sys.Random }', ''));
    run(blood, ['check'], consumer, { rejects: /needs|missing.provider/i });

    for (const lookup of ['botnames_app.input_limit()', 'botnames.optional_job("")']) {
      writeFileSync(main, `namespace demo
pub fn main() -> u8 {
    let excluded = ${lookup}
    0
}
`);
      run(blood, ['check'], consumer, { rejects: /unbound_name|private/i });
    }

    manifest('.Random', '');
    run(blood, ['pkg', 'lock', '--offline'], consumer, { rejects: /CapEscalation: Random in botnames/ });
    manifest('');
    run(blood, ['pkg', 'lock', '--offline'], consumer, { rejects: /cannot grant.*Random/i });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
