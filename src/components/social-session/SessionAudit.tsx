import { useState } from 'react';
import { History, X } from 'lucide-react';
import type { AuditRecord } from '../../types/social-session';

interface SessionAuditProps {
  records: AuditRecord[];
}

export default function SessionAudit({ records }: SessionAuditProps) {
  const [isOpen, setIsOpen] = useState(false);

  const formatDuration = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    const diffMs = endDate.getTime() - startDate.getTime();
    const diffMins = Math.round(diffMs / 60000);
    const hours = Math.floor(diffMins / 60);
    const mins = diffMins % 60;
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString();
  };

  const newestFirst = [...records].reverse();

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full h-12 border-2 border-[#CFFF04] text-[#CFFF04] font-semibold rounded-xl hover:bg-[#CFFF04]/10 transition-colors flex items-center justify-center gap-2"
      >
        <History className="h-5 w-5" />
        View Session History
      </button>

      {isOpen && (
        <div className="bg-[#2a2a2a] rounded-2xl p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-white">Past Sessions</h3>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-2 text-[#a0a0a0] hover:text-white transition-colors"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {newestFirst.length === 0 ? (
            <p className="text-[#a0a0a0] text-sm">No past sessions found.</p>
          ) : (
            <div className="space-y-4">
              {newestFirst.map((record) => (
                <div key={record.id} className="border-b border-[#3a3a3a] pb-4 last:border-b-0 last:pb-0">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-white">Runner: {record.runnerName}</p>
                      <p className="text-sm text-[#a0a0a0]">
                        {formatDate(record.startTime)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-white">
                        {formatDuration(record.startTime, record.endTime)}
                      </p>
                      <p className="text-sm text-[#a0a0a0]">
                        {record.totalMatches} matches
                      </p>
                    </div>
                  </div>
                  <p className="text-sm mt-2 text-[#a0a0a0]">
                    Players: {record.playerNames.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
