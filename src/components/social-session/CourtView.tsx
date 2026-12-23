import type { Court } from '../../types/social-session';
import { Play, Square, ArrowLeftRight } from 'lucide-react';

interface CourtViewProps {
  court: Court;
  onAssign: () => void;
  onFinish: () => void;
  onSwapPlayer: (playerId: string) => void;
  canAssign: boolean;
}

export default function CourtView({ court, onAssign, onFinish, onSwapPlayer, canAssign }: CourtViewProps) {
  const isPlaying = court.status === 'playing';
  const hasOpenSlot = isPlaying && court.players.length < 4;

  return (
    <div className={`bg-[#2a2a2a] rounded-xl p-4 relative overflow-hidden ${isPlaying ? 'border-l-4 border-l-[#CFFF04]' : 'border-l-4 border-l-[#3a3a3a]'}`}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-white">Court {court.id}</span>
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${isPlaying ? 'bg-[#4ADE80] text-black' : 'bg-[#3a3a3a] text-[#a0a0a0]'}`}>
            {isPlaying ? 'Playing' : 'Empty'}
          </span>
        </div>
        <div className="flex gap-2">
          {hasOpenSlot ? (
            <button
              type="button"
              onClick={onAssign}
              disabled={!canAssign}
              className="inline-flex items-center justify-center gap-1 h-9 px-3 bg-[#CFFF04] text-black font-semibold rounded-lg hover:bg-[#b8e600] transition-colors disabled:opacity-50"
            >
              <Play className="h-4 w-4 mr-1" />
              Assign
            </button>
          ) : !isPlaying ? (
            <button
              type="button"
              onClick={onAssign}
              disabled={!canAssign}
              className="inline-flex items-center justify-center gap-1 h-9 px-3 bg-[#CFFF04] text-black font-semibold rounded-lg hover:bg-[#b8e600] transition-colors disabled:opacity-50"
            >
              <Play className="h-4 w-4 mr-1" />
              Assign
            </button>
          ) : (
            <button
              type="button"
              onClick={onFinish}
              className="inline-flex items-center justify-center gap-1 h-9 px-3 text-[#CFFF04] font-semibold rounded-lg hover:bg-[#CFFF04]/20 transition-colors"
            >
              <Square className="h-4 w-4 mr-1" />
              Finished
            </button>
          )}
        </div>
      </div>

      {court.players.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {court.players.map((player, idx) => (
            <span key={player.id} className="flex items-center text-sm text-white">
              {player.name}
              {isPlaying && (
                <button
                  onClick={() => onSwapPlayer(player.id)}
                  className="ml-1 p-0.5 text-[#a0a0a0] hover:text-white transition-colors"
                  aria-label={`Swap ${player.name}`}
                  title="Swap player"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                </button>
              )}
              {idx < court.players.length - 1 && <span className="text-[#a0a0a0] mx-1">vs</span>}
            </span>
          ))}
        </div>
      ) : (
        <span className="text-sm text-[#a0a0a0]">
          Waiting for players...
        </span>
      )}
    </div>
  );
}
