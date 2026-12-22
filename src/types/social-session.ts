export type PlayerStatus = 'waiting' | 'playing' | 'resting' | 'nextUp';

export type SessionStatus = 'active' | 'completed';

export type CourtStatus = 'empty' | 'playing';

export interface Player {
  id: string;
  name: string;
  matchesPlayed: number;
  status: PlayerStatus;
  skill?: 1 | 2 | 3; // ponytail: ungraded = undefined = effective 1
}

export interface Court {
  id: number;
  players: Player[];
  status: CourtStatus;
  startedAt: string | null;
}

export interface Session {
  id: string;
  runnerName: string;
  gradingEnabled?: boolean; // ponytail: opt-in at setup, absent on old sessions = off
  numCourts: number;
  players: Player[];
  courts: Court[];
  status: SessionStatus;
  startTime: string;
  endTime: string | null;
}

export interface SessionSettings {
  runnerName: string;
  numCourts: number;
  gradingEnabled: boolean;
}

export interface AuditRecord {
  id: string;
  runnerName: string;
  playerNames: string[];
  startTime: string;
  endTime: string;
  totalMatches: number;
}
