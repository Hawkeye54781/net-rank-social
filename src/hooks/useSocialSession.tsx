import { useState, useEffect, useCallback } from 'react';
import { Session, Player, Court, AuditRecord, PlayerStatus, SessionSettings } from '../types/social-session';
import { generateId, createEmptyCourt, createCourtAssignments, updatePairHistory } from '../lib/rotation-utils';
import { KEYS, readJson } from '../lib/storage';

export interface UseSocialSessionReturn {
  session: Session | null;
  auditRecords: AuditRecord[];
  error: string | null;
  startSession: (runnerName: string, numCourts: number, gradingEnabled?: boolean) => void;
  addPlayer: (name: string) => boolean;
  removePlayer: (playerId: string) => void;
  setPlayerSkill: (playerId: string, skill?: 1 | 2 | 3) => void;
  assignPlayersToCourt: (courtId: number, skipPlayerIds?: string[]) => void;
  removePlayerFromCourt: (courtId: number, playerId: string) => void;
  swapPlayerOnCourt: (courtId: number, playerId: string) => void;
  markCourtFinished: (courtId: number) => void;
  endSession: () => void;
}

export function loadSettings(): SessionSettings {
  return readJson<SessionSettings>(KEYS.settings, { runnerName: '', numCourts: 3, gradingEnabled: false });
}

export function saveSettings(settings: SessionSettings): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function useSocialSession(): UseSocialSessionReturn {
  const [session, setSession] = useState<Session | null>(() => readJson<Session | null>(KEYS.session, null));

  const [pairHistory, setPairHistory] = useState<Map<string, number>>(
    () => new Map(Object.entries(readJson<Record<string, number>>(KEYS.pairs, {})))
  );

  const [auditRecords, setAuditRecords] = useState<AuditRecord[]>(() =>
    readJson<AuditRecord[]>(KEYS.audit, [])
  );

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (session) {
      localStorage.setItem(KEYS.session, JSON.stringify(session));
    } else {
      localStorage.removeItem(KEYS.session);
    }
  }, [session]);

  useEffect(() => {
    localStorage.setItem(KEYS.pairs, JSON.stringify(Object.fromEntries(pairHistory)));
  }, [pairHistory]);

  const startSession = useCallback((runnerName: string, numCourts: number, gradingEnabled = false) => {
    const courts: Court[] = Array.from({ length: numCourts }, (_, i) => createEmptyCourt(i + 1));

    const newSession: Session = {
      id: generateId(),
      runnerName,
      gradingEnabled,
      numCourts,
      players: [],
      courts,
      status: 'active',
      startTime: new Date().toISOString(),
      endTime: null,
    };

    localStorage.setItem(KEYS.session, JSON.stringify(newSession));
    localStorage.setItem(KEYS.pairs, JSON.stringify({}));
    setSession(newSession);
    setPairHistory(new Map());
    setError(null);
  }, []);

  const addPlayer = useCallback((name: string): boolean => {
    if (!session) return false;

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Player name cannot be empty');
      return false;
    }

    const isDuplicate = session.players.some(
      p => p.name.toLowerCase() === trimmedName.toLowerCase()
    );

    if (isDuplicate) {
      setError('A player with this name already exists in the session');
      return false;
    }

    const newPlayer: Player = {
      id: generateId(),
      name: trimmedName,
      matchesPlayed: 0,
      status: 'waiting',
    };

    setSession(prev => prev ? {
      ...prev,
      players: [...prev.players, newPlayer],
    } : null);

    setError(null);
    return true;
  }, [session]);

  const removePlayer = useCallback((playerId: string) => {
    setSession(prev => prev ? {
      ...prev,
      players: prev.players.filter(p => p.id !== playerId),
    } : null);
  }, []);

  // ponytail: re-grade mid-session - next assignment picks up the new value
  const setPlayerSkill = useCallback((playerId: string, skill?: 1 | 2 | 3) => {
    setSession(prev => prev ? {
      ...prev,
      players: prev.players.map(p => p.id === playerId ? { ...p, skill } : p),
    } : null);
  }, []);

  const assignPlayersToCourt = useCallback((courtId: number, skipPlayerIds: string[] = []) => {
    if (!session) return;

    const court = session.courts.find(c => c.id === courtId);
    if (!court) return;

    // ponytail: skip players just removed from this court so they don't bounce back
    const waitingPlayers = session.players.filter(
      p => (p.status === 'waiting' || p.status === 'nextUp') && !skipPlayerIds.includes(p.id)
    );

    const isTopUp = court.players.length > 0 && court.players.length < 4;
    // ponytail: skill only counts with the toggle on AND at least one full court's worth graded
    const skillActive = !!session.gradingEnabled && session.players.filter(p => p.skill !== undefined).length >= 4;

    if (isTopUp) {
      const needed = 4 - court.players.length;
      if (waitingPlayers.length < needed) {
        setError(`Need ${needed} more player(s) to fill this court`);
        return;
      }
      // ponytail: fewest-matches first, preferring players near the court's skill (no-op when skill inactive)
      const avg = court.players.reduce((s, p) => s + (p.skill ?? 1), 0) / court.players.length;
      const sorted = [...waitingPlayers].sort((a, b) =>
        (skillActive ? Math.abs((a.skill ?? 1) - avg) - Math.abs((b.skill ?? 1) - avg) : 0)
        || a.matchesPlayed - b.matchesPlayed
      );
      const toAdd = sorted.slice(0, needed);

      setSession(prev => {
        if (!prev) return null;
        const updatedPlayers = prev.players.map(p =>
          toAdd.some(t => t.id === p.id) ? { ...p, status: 'playing' as PlayerStatus } : p
        );
        const updatedCourts = prev.courts.map(c =>
          c.id === courtId ? { ...c, players: [...c.players, ...toAdd] } : c
        );
        return { ...prev, players: updatedPlayers, courts: updatedCourts };
      });
      setError(null);
      return;
    }

    if (waitingPlayers.length < 4) {
      setError('Need at least 4 players to assign to a court');
      return;
    }

    const assignments = createCourtAssignments(session.players, session.numCourts, pairHistory, skillActive);

    if (assignments.length === 0) {
      setError('Could not generate valid assignments');
      return;
    }

    const courtIndex = session.courts.findIndex(c => c.id === courtId);
    if (courtIndex === -1) return;

    const selectedAssignment = assignments[0];

    setSession(prev => {
      if (!prev) return null;

      const updatedPlayers = prev.players.map(p => {
        const isAssigned = selectedAssignment.some(ap => ap.id === p.id);
        if (isAssigned) {
          return { ...p, status: 'playing' as PlayerStatus };
        }
        return p;
      });

      const updatedCourts = [...prev.courts];
      updatedCourts[courtIndex] = {
        ...updatedCourts[courtIndex],
        players: selectedAssignment,
        status: 'playing',
        startedAt: new Date().toISOString(),
      };

      const waitingCount = updatedPlayers.filter(p => p.status === 'waiting').length;
      const playingCount = updatedPlayers.filter(p => p.status === 'playing').length;
      const maxPlaying = prev.numCourts * 4;

      if (playingCount < maxPlaying && waitingCount > 0) {
        const nextUpCount = Math.min(4, waitingCount);
        const waiting = updatedPlayers.filter(p => p.status === 'waiting');
        for (let i = 0; i < nextUpCount && i < waiting.length; i++) {
          const idx = updatedPlayers.findIndex(p => p.id === waiting[i].id);
          if (idx !== -1) {
            updatedPlayers[idx] = { ...updatedPlayers[idx], status: 'nextUp' };
          }
        }
      }

      return { ...prev, players: updatedPlayers, courts: updatedCourts };
    });

    const newHistory = updatePairHistory([selectedAssignment], pairHistory);
    setPairHistory(newHistory);
    setError(null);
  }, [session, pairHistory]);

  const removePlayerFromCourt = useCallback((courtId: number, playerId: string) => {
    setSession(prev => {
      if (!prev) return null;
      const updatedPlayers = prev.players.map(p =>
        p.id === playerId ? { ...p, status: 'waiting' as PlayerStatus } : p
      );
      const updatedCourts = prev.courts.map(c =>
        c.id === courtId ? { ...c, players: c.players.filter(p => p.id !== playerId) } : c
      );
      return { ...prev, players: updatedPlayers, courts: updatedCourts };
    });
    setError(null);
  }, []);

  // ponytail: one-click swap = remove + assign next in single state update, no stale closure issues
  const swapPlayerOnCourt = useCallback((courtId: number, playerId: string) => {
    if (!session) return;

    const available = session.players.filter(
      p => (p.status === 'waiting' || p.status === 'nextUp') && p.id !== playerId
    );
    if (available.length === 0) {
      setError('No available players to swap in');
      return;
    }

    // ponytail: prefer nextUp first, then waiting, sorted by fewest matches within each group
    const nextUp = available.filter(p => p.status === 'nextUp').sort((a, b) => a.matchesPlayed - b.matchesPlayed);
    const waiting = available.filter(p => p.status === 'waiting').sort((a, b) => a.matchesPlayed - b.matchesPlayed);
    const replacement = nextUp.length > 0 ? nextUp[0] : waiting[0];

    setSession(prev => {
      if (!prev) return null;
      const court = prev.courts.find(c => c.id === courtId);
      if (!court) return prev;

      const updatedPlayers = prev.players.map(p => {
        if (p.id === playerId) return { ...p, status: 'waiting' as PlayerStatus };
        if (p.id === replacement.id) return { ...p, status: 'playing' as PlayerStatus };
        return p;
      });

      const updatedCourts = prev.courts.map(c => {
        if (c.id !== courtId) return c;
        return { ...c, players: [...c.players.filter(p => p.id !== playerId), replacement] };
      });

      return { ...prev, players: updatedPlayers, courts: updatedCourts };
    });
    setError(null);
  }, [session]);

  const markCourtFinished = useCallback((courtId: number) => {
    if (!session) return;

    const court = session.courts.find(c => c.id === courtId);
    if (!court || court.status !== 'playing') return;

    setSession(prev => {
      if (!prev) return null;

      const finishedPlayerIds = court.players.map(p => p.id);

      const updatedPlayers = prev.players.map(p => {
        if (finishedPlayerIds.includes(p.id)) {
          return { ...p, status: 'waiting' as PlayerStatus, matchesPlayed: p.matchesPlayed + 1 };
        }
        return p;
      });

      const updatedCourts = prev.courts.map(c => {
        if (c.id === courtId) {
          return { ...c, players: [], status: 'empty' as const, startedAt: null };
        }
        return c;
      });

      return { ...prev, players: updatedPlayers, courts: updatedCourts };
    });

    setError(null);
  }, [session]);

  const endSession = useCallback(() => {
    if (!session) return;

    const endTime = new Date().toISOString();
    const auditRecord: AuditRecord = {
      id: generateId(),
      runnerName: session.runnerName,
      playerNames: session.players.map(p => p.name),
      startTime: session.startTime,
      endTime,
      totalMatches: session.players.reduce((sum, p) => sum + p.matchesPlayed, 0),
    };

    const nextRecords = [...readJson<AuditRecord[]>(KEYS.audit, []), auditRecord];
    localStorage.setItem(KEYS.audit, JSON.stringify(nextRecords));
    setAuditRecords(nextRecords);

    setSession(null);
    setPairHistory(new Map());
    setError(null);
  }, [session]);

  return {
    session,
    auditRecords,
    error,
    startSession,
    addPlayer,
    removePlayer,
    setPlayerSkill,
    assignPlayersToCourt,
    removePlayerFromCourt,
    swapPlayerOnCourt,
    markCourtFinished,
    endSession,
  };
}
