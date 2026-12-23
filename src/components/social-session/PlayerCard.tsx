import { useState, useEffect, useRef } from 'react';
import type { Player } from '../../types/social-session';
import { X, Pencil } from 'lucide-react';

interface PlayerCardProps {
  player: Player;
  onRemove: () => void;
  onSkillChange?: (skill: 1 | 2 | 3 | undefined) => void; // absent = grading off for this session
}

export function PlayerCard({ player, onRemove, onSkillChange }: PlayerCardProps) {
  // ponytail: controls hidden behind an edit icon so scroll/drag can't mis-tap them.
  // no draft to save - taps apply to session state immediately, closing just hides the controls
  const [editing, setEditing] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!editing) return;
    const close = () => setEditing(false);
    const outside = (e: PointerEvent) => {
      if (!cardRef.current?.contains(e.target as Node)) close();
    };
    // ponytail: capture mode catches scroll on the non-bubbling scroller element
    document.addEventListener('scroll', close, true);
    document.addEventListener('pointerdown', outside);
    return () => {
      document.removeEventListener('scroll', close, true);
      document.removeEventListener('pointerdown', outside);
    };
  }, [editing]);

  return (
    <div ref={cardRef} className="flex items-center gap-2 bg-[#2a2a2a] rounded-xl px-3 py-2">
      <span className="text-sm text-white font-medium min-w-0 flex-1 truncate">{player.name}</span>
      {/* ponytail: skill at a glance instead of matches-played minutiae - lime = graded, dim = ungraded (plays as 1) */}
      {onSkillChange && (
        <span className={`shrink-0 text-xs font-bold ${player.skill ? 'text-[#CFFF04]' : 'text-[#71717a]'}`}>
          {player.skill ?? 1}
        </span>
      )}
      {/* ponytail: max-w/opacity animate the reveal; visibility keeps hidden controls out of tap+tab order */}
      <span
        className={`flex shrink-0 items-center gap-2 overflow-hidden transition-all duration-200 ${
          editing ? 'max-w-[170px] opacity-100 visible' : 'max-w-0 opacity-0 invisible'
        }`}
      >
        {onSkillChange && (
          <span className="flex shrink-0 rounded-lg overflow-hidden border border-[#3a3a3a]">
            {([1, 2, 3] as const).map(s => (
              <button
                key={s}
                onClick={() => onSkillChange(player.skill === s ? undefined : s)}
                title={player.skill === s ? `Clear grade (was ${s})` : `Set skill to ${s}`}
                className={`w-8 h-8 text-xs font-bold ${
                  player.skill === s ? 'bg-[#CFFF04] text-black' : 'bg-[#1c1c1e] text-[#a0a0a0]'
                }`}
              >
                {s}
              </button>
            ))}
          </span>
        )}
        <button
          onClick={onRemove}
          className="shrink-0 p-1 text-red-400 hover:text-red-300 transition-colors"
          aria-label={`Remove ${player.name}`}
        >
          <X className="h-4 w-4" />
        </button>
      </span>
      <button
        onClick={() => setEditing(v => !v)}
        aria-expanded={editing}
        aria-label={`Edit ${player.name}`}
        className={`shrink-0 p-1 transition-colors ${editing ? 'text-[#CFFF04]' : 'text-[#a0a0a0] hover:text-white'}`}
      >
        <Pencil className="h-4 w-4" />
      </button>
    </div>
  );
}
