import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  agents,
  aliases,
  filterGroups,
  groups,
} from '../../apps/frontend/app/features/agent-cmd/catalog';

const commands = groups.flatMap((g) => g.commands);

test('command names are unique, each entry has a scenario and client-specific descriptions', () => {
  assert.equal(new Set(commands.map((c) => c.name)).size, commands.length);
  for (const c of commands) {
    assert.ok(c.title && c.scenario && Object.keys(c.details).length);
    for (const [id, text] of Object.entries(c.details)) {
      assert.ok(
        agents.some((a) => a.id === id),
        c.name,
      );
      assert.ok(text && text.split('`').length % 2 === 1, c.name);
    }
  }
  for (const [name, clients] of Object.entries(aliases)) {
    const c = commands.find((item) => item.name === name);
    for (const { id } of agents) {
      for (const alias of clients[id] ?? []) {
        assert.ok(c?.details[id]?.includes('/' + alias), alias);
        assert.ok(
          filterGroups('/' + alias, id, false).some((g) =>
            g.commands.includes(c!),
          ),
          alias,
        );
      }
    }
  }
});

test('slash search scopes aliases to the right client and prioritizes exact names', () => {
  const search = (...params: Parameters<typeof filterGroups>) =>
    filterGroups(...params).flatMap((g) => g.commands.map((c) => c.name));
  assert.deepEqual(search('/quota', 'agy', false), ['usage']);
  assert.deepEqual(search('/quota', 'cli', false), []);
  assert.deepEqual(search('/status', 'agy', false), ['statusline']);
  assert.equal(search(' /REVIEW ', 'claude', true)[0], 'review');
  assert.ok(search('重置时间', 'agy', false).includes('usage'));
  assert.deepEqual(search('/credits', 'agy', true), []);
  assert.deepEqual(search('/usage', '', true), ['usage']);
});
