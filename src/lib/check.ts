import assert from 'node:assert/strict';
import type { AuditRecord, Player } from '../types/social-session.ts';
import { createCourtAssignments, updatePairHistory } from './rotation-utils.ts';
import { pastNames } from './roster.ts';
import { parseBackup } from './backup.ts';

function makePlayers(n: number): Player[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    matchesPlayed: 0,
    status: 'waiting' as const,
  }));
}

// 12 players / 3 courts / 3 rounds: full courts, everyone plays every round, pair history recorded
{
  const players = makePlayers(12);
  let pairs = new Map<string, number>();

  for (let round = 0; round < 3; round++) {
    const courts = createCourtAssignments(players, 3, pairs, false);
    assert.equal(courts.length, 3, `round ${round}: expected 3 courts`);
    for (const court of courts) {
      assert.equal(court.length, 4, `round ${round}: expected 4 players per court`);
    }
    pairs = updatePairHistory(courts, pairs);
    for (const court of courts) for (const p of court) p.matchesPlayed += 1;
  }

  const counts = players.map(p => p.matchesPlayed);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, 'match counts differ by more than 1');
  assert.equal([...pairs.values()].reduce((a, b) => a + b, 0), 3 * 3 * 6, 'pair history lost a court pairing');
}

// 14 players / 3 courts / 4 rounds: sit-outs rotate, fairness spread stays within 1
{
  const players = makePlayers(14);
  let pairs = new Map<string, number>();

  for (let round = 0; round < 4; round++) {
    const courts = createCourtAssignments(players, 3, pairs, false);
    assert.equal(courts.length, 3, `round ${round}: expected 3 courts`);
    for (const court of courts) assert.equal(court.length, 4, `round ${round}: expected 4 players per court`);
    pairs = updatePairHistory(courts, pairs);
    for (const court of courts) for (const p of court) p.matchesPlayed += 1;
  }

  const counts = players.map(p => p.matchesPlayed);
  assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, 'sit-out match counts differ by more than 1');
  assert.equal([...pairs.values()].reduce((a, b) => a + b, 0), 4 * 3 * 6, 'pair history lost a court pairing');
}

// past names: most frequent first, then most recent, excluded names dropped
{
  const record = (id: string, playerNames: string[]): AuditRecord => ({
    id,
    runnerName: 'Runner',
    playerNames,
    startTime: '2026-01-01T10:00:00.000Z',
    endTime: '2026-01-01T11:00:00.000Z',
    totalMatches: 1,
  });
  const records = [
    record('1', ['Sam', 'Alex']),
    record('2', ['Sam', 'Jo']),
    record('3', ['Alex', 'Jo', 'Kim']),
  ];
  assert.deepEqual(pastNames(records, ['jo']), ['Alex', 'Sam', 'Kim']);
  assert.deepEqual(pastNames(records, ['Jo'], 2), ['Alex', 'Sam']);
}

// backup parsing: rejects junk and wrong versions, accepts a valid v1 backup
{
  const valid = {
    version: 1,
    sessions: [],
    pairs: {},
    settings: { runnerName: '', numCourts: 3, gradingEnabled: false },
  };
  assert.throws(() => parseBackup('{'));
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, version: 2 })), /Not a valid backup/);
  assert.throws(() => parseBackup(JSON.stringify({ ...valid, sessions: [{ id: 1 }] })), /Not a valid backup/);
  assert.deepEqual(parseBackup(JSON.stringify(valid)), valid);
}

console.log('check ok');
