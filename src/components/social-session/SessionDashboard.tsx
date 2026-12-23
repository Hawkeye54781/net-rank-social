import { useState, useEffect } from 'react';
import type { Player } from '../../types/social-session';
import type { UseSocialSessionReturn } from '../../hooks/useSocialSession';
import { Users, Plus } from 'lucide-react';
import CourtView from './CourtView';
import { PlayerCard } from './PlayerCard';

interface SessionDashboardProps {
  api: UseSocialSessionReturn;
  pastNames?: string[];
}

function formatDuration(startTime: string): string {
  const start = new Date(startTime);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export default function SessionDashboard({ api, pastNames = [] }: SessionDashboardProps) {
  const { session, addPlayer, removePlayer, setPlayerSkill, assignPlayersToCourt, swapPlayerOnCourt, markCourtFinished, endSession, error } = api;
  const [newPlayerName, setNewPlayerName] = useState('');
  const [timer, setTimer] = useState('00:00:00');

  useEffect(() => {
    if (session?.startTime) {
      setTimer(formatDuration(session.startTime));
      const interval = setInterval(() => {
        setTimer(formatDuration(session.startTime));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [session?.startTime]);

  if (!session) {
    return null;
  }

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPlayerName.trim() && addPlayer(newPlayerName.trim())) {
      setNewPlayerName('');
    }
  };

  const handleCourtFinished = (courtId: number) => {
    markCourtFinished(courtId);
  };

  const waitingPlayers = session.players.filter(p => p.status === 'waiting');
  const playingPlayers = session.players.filter(p => p.status === 'playing');
  const nextUpPlayers = session.players.filter(p => p.status === 'nextUp');

  // ponytail: segmented control only renders when grading was enabled at setup
  const gradeProps = (p: Player) =>
    session.gradingEnabled
      ? { onSkillChange: (skill?: 1 | 2 | 3) => setPlayerSkill(p.id, skill) }
      : {};

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col">
      <header
        className="sticky top-0 z-40 bg-[#121212] px-4 pb-4 border-b border-[#2a2a2a]"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      >
        <div className="flex items-center justify-between mb-1">
          <span className="w-9" />
          <div className="text-center">
            <h1 className="text-lg font-bold text-white">Session Live</h1>
            <p className="text-sm font-mono text-[#a0a0a0]">{timer}</p>
          </div>
          <button
            type="button"
            onClick={endSession}
            className="h-10 px-4 bg-[#CFFF04] text-black font-semibold rounded-lg text-sm hover:bg-[#b8e600] transition-colors"
          >
            End Session
          </button>
        </div>
        <div className="text-center text-[#a0a0a0] text-sm">
          Runner: {session.runnerName}
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto px-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 32px)' }}
      >
        {error && (
          <div className="flex items-center gap-2 p-3 mt-4 bg-[#2a2a2a] rounded-xl text-red-400">
            <span>{error}</span>
          </div>
        )}

        <section className="mt-4">
          <h2 className="text-xl font-bold text-white mb-3">Courts ({session.numCourts})</h2>
          <div className="flex flex-col gap-3">
            {session.courts.map(court => (
              <CourtView
                key={court.id}
                court={court}
                onAssign={() => assignPlayersToCourt(court.id)}
                onFinish={() => handleCourtFinished(court.id)}
                onSwapPlayer={(playerId) => swapPlayerOnCourt(court.id, playerId)}
                canAssign={
                  court.status === 'empty'
                    ? waitingPlayers.length + nextUpPlayers.length >= 4
                    : court.players.length < 4 && waitingPlayers.length + nextUpPlayers.length > 0
                }
              />
            ))}
          </div>
        </section>

        <section className="mt-6">
          <h2 className="text-xl font-bold text-white mb-3 flex items-center gap-2">
            <Users className="h-5 w-5" />
            Players ({session.players.length})
          </h2>

          {pastNames.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {pastNames.map(name => (
                <button
                  key={name}
                  type="button"
                  onClick={() => addPlayer(name)}
                  className="rounded-full border border-[#3a3a3a] bg-[#2a2a2a] px-3 py-1.5 text-sm text-[#a0a0a0] hover:text-white hover:border-[#CFFF04] transition-colors"
                >
                  + {name}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleAddPlayer} className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="Add player by name"
              value={newPlayerName}
              onChange={(e) => setNewPlayerName(e.target.value)}
              className="flex-1 h-12 rounded-xl border-2 border-[#3a3a3a] bg-[#2a2a2a] px-4 text-white placeholder-[#a0a0a0] focus:outline-none focus:border-[#CFFF04] transition-colors"
            />
            <button
              type="submit"
              aria-label="Add player"
              className="h-12 w-12 bg-[#CFFF04] text-black rounded-xl hover:bg-[#b8e600] transition-colors flex items-center justify-center"
            >
              <Plus className="h-5 w-5" />
            </button>
          </form>

          {session.players.length === 0 ? (
            <div className="bg-[#2a2a2a] rounded-xl p-6 text-center">
              <p className="text-[#a0a0a0] text-sm">No players added yet. Add at least 4 players to start.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {nextUpPlayers.length > 0 && (
                <div>
                  <p className="text-xs text-[#A855F7] font-semibold mb-2">NEXT UP</p>
                  <div className="flex flex-col gap-2">
                    {nextUpPlayers.map(p => (
                      <PlayerCard
                        key={p.id}
                        player={p}
                        onRemove={() => removePlayer(p.id)}
                        {...gradeProps(p)}
                      />
                    ))}
                  </div>
                </div>
              )}
              {playingPlayers.length > 0 && (
                <div>
                  <p className="text-xs text-[#4ADE80] font-semibold mb-2">PLAYING</p>
                  <div className="flex flex-col gap-2">
                    {playingPlayers.map(p => (
                      <PlayerCard
                        key={p.id}
                        player={p}
                        onRemove={() => removePlayer(p.id)}
                        {...gradeProps(p)}
                      />
                    ))}
                  </div>
                </div>
              )}
              {waitingPlayers.length > 0 && (
                <div>
                  <p className="text-xs text-[#60A5FA] font-semibold mb-2">WAITING</p>
                  <div className="flex flex-col gap-2">
                    {waitingPlayers.map(p => (
                      <PlayerCard
                        key={p.id}
                        player={p}
                        onRemove={() => removePlayer(p.id)}
                        {...gradeProps(p)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
