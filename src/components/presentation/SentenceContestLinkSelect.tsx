'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { SentenceContestListItem } from '@/lib/sentence-contest/types';

let cachedActivities: SentenceContestListItem[] | null = null;
let loadingActivities: Promise<SentenceContestListItem[]> | null = null;

function loadActivities(force = false): Promise<SentenceContestListItem[]> {
  if (!force && cachedActivities) return Promise.resolve(cachedActivities);
  if (!force && loadingActivities) return loadingActivities;
  loadingActivities = fetch('/api/sentence-contest/activities', { cache: 'no-store' })
    .then(async (response) => {
      if (!response.ok) return [];
      const data = await response.json();
      cachedActivities = (data.activities || []) as SentenceContestListItem[];
      return cachedActivities;
    })
    .catch(() => [])
    .finally(() => {
      loadingActivities = null;
    });
  return loadingActivities;
}

export function useSentenceContestActivities() {
  const [activities, setActivities] = useState<SentenceContestListItem[]>(
    cachedActivities || []
  );
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current && cachedActivities) return;
    loaded.current = true;
    void loadActivities().then(setActivities);
  }, []);

  return {
    activities,
    reload: () => loadActivities(true).then(setActivities),
  };
}

export function SentenceContestManageLink({ hasActivities }: { hasActivities: boolean }) {
  return (
    <Link
      href="/teacher-resources/sentence-contest"
      className="text-xs font-bold text-[var(--comic-secondary)] underline"
    >
      {hasActivities ? 'Manage activities' : 'Create an activity'}
    </Link>
  );
}
