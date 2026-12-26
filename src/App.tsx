import { useEffect, useState } from 'react';
import { Browser } from '@capacitor/browser';
import { Coffee, Download, Upload } from 'lucide-react';
import { useSocialSession, loadSettings, saveSettings } from './hooks/useSocialSession';
import SessionDashboard from './components/social-session/SessionDashboard';
import SessionAudit from './components/social-session/SessionAudit';
import { pastNames } from './lib/roster';
import { parseBackup, applyBackup } from './lib/backup';
import { exportBackupFile } from './lib/export-file';
import { availableFormats } from './formats';
import { KOFI_URL } from './config';
import { SKILL_GRADING, cachedOwned, queryAddon, buyAddon } from './lib/entitlements';

export default function App() {
  const api = useSocialSession();
  const { session, auditRecords, startSession } = api;

  const initial = loadSettings();
  const [numCourts, setNumCourts] = useState(initial.numCourts || 3);
  const [gradingEnabled, setGradingEnabled] = useState(initial.gradingEnabled);
  const [gradingOwned, setGradingOwned] = useState(cachedOwned(SKILL_GRADING));
  const [gradingPrice, setGradingPrice] = useState('');
  const [buyBusy, setBuyBusy] = useState(false);
  const [buyMsg, setBuyMsg] = useState('');
  const [backupMsg, setBackupMsg] = useState('');

  const formats = availableFormats();

  useEffect(() => {
    queryAddon(SKILL_GRADING).then(r => {
      setGradingOwned(r.owned);
      if (r.price) setGradingPrice(r.price);
    });
  }, []);

  if (session) {
    const regulars = pastNames(auditRecords, session.players.map(p => p.name));
    return <SessionDashboard api={api} pastNames={regulars} />;
  }

  const handleStart = () => {
    if (formats.length === 0) return;
    const grading = gradingOwned && gradingEnabled;
    saveSettings({ numCourts, gradingEnabled: grading });
    startSession(numCourts, grading);
  };

  const handleBuy = async () => {
    setBuyMsg('');
    setBuyBusy(true);
    try {
      const r = await buyAddon(SKILL_GRADING);
      if (r.owned) {
        setGradingOwned(true);
      } else if (r.pending) {
        setBuyMsg('Payment pending - skill grading unlocks when it completes.');
      }
    } catch {
      setBuyMsg('Could not open Google Play. Check your connection and try again.');
    } finally {
      setBuyBusy(false);
    }
  };

  const handleExport = async () => {
    setBackupMsg('');
    try {
      await exportBackupFile();
    } catch {
      setBackupMsg('Could not export the backup.');
    }
  };

  const handleImport = async (file: File) => {
    setBackupMsg('');
    try {
      const backup = parseBackup(await file.text());
      if (auditRecords.length > 0 && !window.confirm('Replace the sessions and settings on this phone with this backup?')) {
        return;
      }
      applyBackup(backup);
      // ponytail: reload is the simplest way to make every stored slice re-read the imported data
      window.location.reload();
    } catch {
      setBackupMsg('Not a valid backup file - nothing was changed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#121212] flex flex-col">
      <header
        className="sticky top-0 z-40 bg-[#121212] px-4 pb-4 border-b border-[#2a2a2a]"
        style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 16px)' }}
      >
        <h1 className="text-lg font-semibold tracking-wide text-white text-center">Net Social</h1>
      </header>

      <main
        className="flex-1 overflow-y-auto px-4"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 40px)' }}
      >
        <div className="mt-4 max-w-md mx-auto space-y-6">
          <div className="bg-[#2a2a2a] rounded-2xl p-6">
            <h2 className="text-2xl font-bold text-white mb-2">Start Social Tennis Session</h2>
            <p className="text-[#a0a0a0] text-sm mb-6">
              Set up a round of social tennis on your phone
            </p>

            <div className="space-y-4">
              <div className="space-y-2">
                <label htmlFor="numCourts" className="text-white text-sm font-medium">
                  Number of Courts
                </label>
                <input
                  id="numCourts"
                  type="number"
                  min={1}
                  max={10}
                  className="w-full h-12 rounded-xl border-2 border-[#3a3a3a] bg-[#2a2a2a] px-4 text-white placeholder-[#a0a0a0] focus:outline-none focus:border-[#CFFF04] transition-colors"
                  value={numCourts}
                  onChange={(e) => setNumCourts(Math.max(1, Math.min(10, parseInt(e.target.value) || 1)))}
                />
              </div>

              {gradingOwned ? (
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gradingEnabled}
                    onChange={(e) => setGradingEnabled(e.target.checked)}
                    className="mt-1 h-5 w-5 accent-[#CFFF04]"
                  />
                  <span className="text-white text-sm font-medium">
                    Skill grading
                    <span className="block text-[#a0a0a0] text-xs font-normal">
                      Balance courts by player level (1-3). Players without a grade count as 1.
                    </span>
                  </span>
                </label>
              ) : (
                <div className="rounded-xl border border-[#3a3a3a] p-3 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-white text-sm font-medium">
                      Skill grading
                      <span className="block text-[#a0a0a0] text-xs font-normal">
                        Balance courts by player level (1-3). One-time add-on.
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={buyBusy}
                      onClick={handleBuy}
                      className="shrink-0 h-9 px-3 rounded-lg bg-[#CFFF04] text-black text-sm font-semibold hover:bg-[#b8e600] transition-colors disabled:opacity-50"
                    >
                      {buyBusy ? 'Opening...' : `Unlock ${gradingPrice}`.trim()}
                    </button>
                  </div>
                  {buyMsg && <p className="text-xs text-[#a0a0a0]">{buyMsg}</p>}
                </div>
              )}

              {formats.length === 0 && (
                <p className="text-sm text-red-400">No formats are unlocked on this build.</p>
              )}

              <button
                type="button"
                disabled={formats.length === 0}
                className="w-full h-12 bg-[#CFFF04] text-black font-semibold rounded-xl hover:bg-[#b8e600] transition-colors disabled:opacity-50"
                onClick={handleStart}
              >
                Start Session
              </button>

              {KOFI_URL && (
                <button
                  type="button"
                  onClick={() => Browser.open({ url: KOFI_URL })}
                  className="w-full h-11 rounded-xl border-2 border-[#3a3a3a] text-white font-semibold hover:border-[#CFFF04] transition-colors flex items-center justify-center gap-2"
                >
                  <Coffee className="h-4 w-4" />
                  Support Net Social
                </button>
              )}
            </div>
          </div>

          <SessionAudit records={auditRecords} />

          <div className="bg-[#2a2a2a] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">Your data</h2>
            <p className="text-[#a0a0a0] text-sm">
              Everything stays on this phone. Export a backup before changing phones or reinstalling.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex-1 h-11 rounded-xl bg-[#CFFF04] text-black font-semibold hover:bg-[#b8e600] transition-colors flex items-center justify-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export backup
              </button>
              <label className="flex-1 h-11 rounded-xl border-2 border-[#3a3a3a] text-white font-semibold cursor-pointer hover:border-[#CFFF04] transition-colors flex items-center justify-center gap-2">
                <Upload className="h-4 w-4" />
                Import backup
                <input
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImport(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {backupMsg && <p className="text-sm text-[#a0a0a0]">{backupMsg}</p>}
          </div>

          <div className="bg-[#2a2a2a] rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold text-white">About</h2>
            <p className="text-[#a0a0a0] text-sm">
              Offline social tennis rotation. No account, no ads, no signal needed. Your sessions are stored only on this device.
            </p>
            <p className="text-[#a0a0a0] text-sm">
              Rotating doubles is the only format today - more social formats are on the way.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
