import { useEffect, useState } from 'react';
import { api } from '../services/api';
import { HomeEasterPage } from './HomeEasterPage';
import { HomeIndependencePage } from './HomeIndependencePage';
import { HomePage } from './HomePage';
import { HomeSaoJoaoPage } from './HomeSaoJoaoPage';
import { HomeYearEndPage, PublicOverviewData } from './HomeYearEndPage';

export function HomeRouterPage() {
  const [overview, setOverview] = useState<PublicOverviewData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api
      .get<PublicOverviewData>('/public/overview')
      .then(({ data }) => setOverview(data))
      .catch(() => setOverview(null))
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand-500/20 border-t-brand-500 dark:border-t-brand-400" />
      </div>
    );
  }

  if (overview?.homePageVariant === 'YEAR_END') {
    return <HomeYearEndPage initialOverview={overview} />;
  }

  if (overview?.homePageVariant === 'SAO_JOAO') {
    return <HomeSaoJoaoPage initialOverview={overview} />;
  }

  if (overview?.homePageVariant === 'INDEPENDENCE') {
    return <HomeIndependencePage initialOverview={overview} />;
  }

  if (overview?.homePageVariant === 'EASTER') {
    return <HomeEasterPage initialOverview={overview} />;
  }

  return <HomePage />;
}
