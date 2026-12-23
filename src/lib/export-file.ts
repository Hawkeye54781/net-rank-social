import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { buildBackup } from './backup';

export async function exportBackupFile(): Promise<void> {
  const json = JSON.stringify(buildBackup(), null, 2);
  const fileName = `social-tennis-backup-${new Date().toISOString().slice(0, 10)}.json`;

  // ponytail: browser download only for `npm run dev`; the shipped app is the Capacitor shell
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const { uri } = await Filesystem.writeFile({
    path: fileName,
    data: json,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });
  await Share.share({ title: 'Social Tennis backup', url: uri });
}
