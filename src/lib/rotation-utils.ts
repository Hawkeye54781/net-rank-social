import type { Player, Court } from '../types/social-session';

export function generateId(): string {
  return crypto.randomUUID(); // ponytail: polyfill removed, crypto.randomUUID is universal in modern browsers
}

export function createEmptyCourt(id: number): Court {
  return {
    id,
    players: [],
    status: 'empty',
    startedAt: null,
  };
}

// ponytail: skill balance term - feel knob, ~2 matches of fairness weight; upgrade path = per-tier grouping
const SKILL_WEIGHT = 2;
const effSkill = (p: Player) => p.skill ?? 1;

// ponytail: greedy per-slot selection; it minimises repeats rather than guaranteeing none - with
// 12 players on 3 courts a pair can meet twice by round 3. Upgrade path = lookahead/backtracking.
export function createCourtAssignments(
  players: Player[],
  numCourts: number,
  existingPairs: Map<string, number>,
  skillActive = false
): Player[][] {
  const playingPlayers = players.filter(p => p.status === 'waiting' || p.status === 'nextUp');
  const courts: Player[][] = [];
  const playersPerCourt = 4;

  if (playingPlayers.length < playersPerCourt) {
    return courts;
  }

  const sortedPlayers = [...playingPlayers].sort((a, b) => a.matchesPlayed - b.matchesPlayed);
  
  for (let c = 0; c < numCourts; c++) {
    const courtPlayers: Player[] = [];
    
    for (let i = 0; i < playersPerCourt && sortedPlayers.length > 0; i++) {
      const player = findBestPlayer(sortedPlayers, courtPlayers, existingPairs, skillActive);
      if (player) {
        courtPlayers.push(player);
        const idx = sortedPlayers.findIndex(p => p.id === player.id);
        if (idx !== -1) sortedPlayers.splice(idx, 1);
      }
    }
    
    if (courtPlayers.length === playersPerCourt) {
      courts.push(courtPlayers);
    }
  }

  return courts;
}

function findBestPlayer(
  available: Player[],
  currentCourt: Player[],
  existingPairs: Map<string, number>,
  skillActive: boolean
): Player | null {
  if (available.length === 0) return null;
  
  let bestPlayer: Player | null = null;
  let bestScore = -Infinity;

  // ponytail: skill term stays 0 when grading is off, court is empty, or nobody graded differs = old behaviour by construction
  const avgSkill = skillActive && currentCourt.length > 0
    ? currentCourt.reduce((s, p) => s + effSkill(p), 0) / currentCourt.length
    : 0;

  for (const player of available) {
    let collisionScore = 0;
    
    for (const courtPlayer of currentCourt) {
      const pairKey = createPairKey(player.id, courtPlayer.id);
      const matchCount = existingPairs.get(pairKey) || 0;
      collisionScore += calculateCollisionScore(matchCount);
    }

    const fairnessScore = -player.matchesPlayed;
    const skillScore = avgSkill > 0 ? -SKILL_WEIGHT * Math.abs(effSkill(player) - avgSkill) : 0;
    const totalScore = fairnessScore - collisionScore + skillScore;

    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestPlayer = player;
    }
  }

  return bestPlayer;
}

function calculateCollisionScore(matchCount: number): number {
  if (matchCount === 0) return 0;
  return Math.pow(2, matchCount - 1);
}

function createPairKey(id1: string, id2: string): string {
  return [id1, id2].sort().join('-');
}

export function updatePairHistory(
  courts: Player[][],
  existingPairs: Map<string, number>
): Map<string, number> {
  const newPairs = new Map(existingPairs);

  for (const court of courts) {
    for (let i = 0; i < court.length; i++) {
      for (let j = i + 1; j < court.length; j++) {
        const key = createPairKey(court[i].id, court[j].id);
        newPairs.set(key, (newPairs.get(key) || 0) + 1);
      }
    }
  }

  return newPairs;
}
