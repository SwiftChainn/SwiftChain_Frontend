import api from '@/lib/api';
import { readSorobanReputation } from './sorobanReputationService';

export interface DriverReputationData {
  driverId: string;
  onChainScore: number;
  walletAddress: string;
  network: 'testnet' | 'mainnet';
  ledgerSequence?: number;
  verifiedAt: string;
}

/**
 * reputationService — fetches a driver's tokenized on-chain reputation.
 *
 * The backend owns the driver-to-wallet mapping. The on-chain score is read
 * from the configured Soroban node; an API-supplied score is never presented
 * as a verified ledger value.
 *
 * Hooks call this; components never call this directly.
 */

export interface RatingDistributionData {
  counts: Array<{ star: number; count: number }>;
  average: number;
}

export const reputationService = {
  async getDriverReputation(
    driverId: string,
    signal?: AbortSignal,
  ): Promise<DriverReputationData> {
    const { data: response } = await api.get<unknown>(
      `/fleet/drivers/${encodeURIComponent(driverId)}/reputation`,
      { signal },
    );
    signal?.throwIfAborted();
    if (response && typeof response === 'object' && 'success' in response && response.success !== true) {
      throw new Error('The backend reputation request was not successful');
    }
    const body = response && typeof response === 'object' && 'data' in response
      ? response.data : response;
    if (!body || typeof body !== 'object' || !('walletAddress' in body) ||
      typeof body.walletAddress !== 'string' || !body.walletAddress.trim() ||
      ('driverId' in body && body.driverId !== driverId)) {
      throw new Error('The backend did not provide a matching driver wallet');
    }
    const walletAddress = body.walletAddress.trim();
    const verified = await readSorobanReputation(walletAddress, signal);
    return {
      driverId, walletAddress, onChainScore: verified.score,
      network: verified.network, ledgerSequence: verified.ledgerSequence,
      verifiedAt: new Date().toISOString(),
    };
  },

  async getRatingDistribution(
    driverId: string,
    signal?: AbortSignal,
  ): Promise<RatingDistributionData> {
    const { data: response } = await api.get<unknown>(
      `/fleet/drivers/${encodeURIComponent(driverId)}/ratings/distribution`,
      { signal },
    );
    signal?.throwIfAborted();

    if (response && typeof response === 'object' && 'success' in response && response.success !== true) {
      throw new Error('The backend rating distribution request was not successful');
    }

    const body = response && typeof response === 'object' && 'data' in response
      ? response.data : response;
    if (!body || typeof body !== 'object' || !('counts' in body) ||
      !Array.isArray(body.counts) || !('average' in body) ||
      typeof body.average !== 'number' || !Number.isFinite(body.average)) {
      throw new Error('The backend did not provide a valid rating distribution');
    }

    const counts = body.counts.map((item) => {
      if (!item || typeof item !== 'object' || !('star' in item) ||
        typeof item.star !== 'number' || !Number.isInteger(item.star) ||
        item.star < 1 || item.star > 5 || !('count' in item) ||
        typeof item.count !== 'number' || !Number.isInteger(item.count) || item.count < 0) {
        throw new Error('The backend did not provide a valid rating distribution');
      }
      return { star: item.star, count: item.count };
    });

    return { counts, average: body.average };
  },
};
