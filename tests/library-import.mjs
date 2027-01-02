import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { blood, project, readSdkSurprise, withLibraryConsumer } from './library-fixture.mjs';

test('a file-only Git consumer can run the SDK quickstart and recover from invalid input', () =>
  withLibraryConsumer(fixture => {
    const { run, scratch, consumer, bin, manifest, main, firstRoll, recoveryExample, configuredExample } = fixture;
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

    const { catalog, rolls } = readSdkSurprise(fixture);
    assert.deepEqual(catalog, JSON.parse(readFileSync(join(project, 'web', 'job-cues.json'), 'utf8')));
    for (const [theme, { cue, names }] of Object.entries(rolls)) {
      assert.equal(names.length, 5, theme);
      assert.equal(new Set(names).size, 5, theme);
      assert.ok(names.every(name => name.length > 0), theme);
      if (theme === 'techbro') {
        assert.ok(catalog.themes.techbro.includes(cue), cue);
        assertCueRoll(names.join('\n'), cue);
      } else {
        assert.equal(cue, '', theme);
      }
    }

    writeFileSync(main, configuredExample);
    run(blood, ['build', '-o', bin], consumer);
    const configured = run(bin, [], scratch, { silent: true }).split('\n');
    assert.equal(configured.length, 5);
    assert.ok(configured.every(name => /-[0-9a-hjkmnp-tv-z]{12}$/.test(name)));
    assertCueRoll(configured.map(name => name.slice(0, -13)).join('\n'), 'lint');

    writeFileSync(main, configuredExample.replace(
      'let robotics = generator.with_theme(.Robotics).surprise()?',
      'let robotics = generator.theme',
    ));
    run(blood, ['check'], consumer, { rejects: /private|unbound|sealed|accessible/i });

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
  }));
