'use client';

import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  reputationService,
  type RatingDistributionData,
} from '@/services/reputationService';

interface RatingDistributionResult {
  driverId: string;
  revision: number;
  data: RatingDistributionData | null;
  error: Error | null;
}

export interface UseDriverRatingDistributionResult {
  data: RatingDistributionData | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * useDriverRatingDistribution — fetches the star-rating distribution and
 * average for one driver.
 *
 * Components consume this hook; they never call reputationService directly.
 * Aborts the in-flight request on unmount, driverId change or refetch.
 * With an empty driverId nothing is fetched and the hook reports no data.
 */
export function useDriverRatingDistribution(
  driverId: string,
): UseDriverRatingDistributionResult {
  const [revision, setRevision] = useState(0);
  const refetch = useCallback(() => setRevision((value) => value + 1), []);
  const [result, setResult] = useState<RatingDistributionResult | null>(null);

  useEffect(() => {
    if (!driverId) return;

    const controller = new AbortController();
    let cancelled = false;

    reputationService
      .getRatingDistribution(driverId, controller.signal)
      .then((data) => {
        if (cancelled) return;
        setResult({ driverId, revision, data, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled || axios.isCancel(error) || controller.signal.aborted) return;
        setResult({
          driverId,
          revision,
          data: null,
          error: error instanceof Error ? error : new Error(String(error)),
        });
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [driverId, revision]);

  const current =
    result?.driverId === driverId && result.revision === revision ? result : null;

  return {
    data: current?.data ?? null,
    error: current?.error ?? null,
    isLoading: Boolean(driverId) && current === null,
    refetch,
  };
}
