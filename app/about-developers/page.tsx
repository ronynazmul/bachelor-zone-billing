import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { AboutDevelopersView } from '@/features/developers/AboutDevelopersView';
import { DEVELOPER_TEAM } from '@/lib/constants/app';

export default function AboutDevelopersPage() {
  const existingPhotos: Record<string, boolean> = {};
  for (const dev of DEVELOPER_TEAM) {
    const diskPath = path.join(process.cwd(), 'public', dev.photoPath.replace(/^\//, ''));
    existingPhotos[dev.id] = fs.existsSync(diskPath);
  }

  return <AboutDevelopersView existingPhotos={existingPhotos} />;
}
