import api from '@/lib/api';
import { reputationService } from '../reputationService';
import { readSorobanReputation } from '../sorobanReputationService';

jest.mock('@/lib/api', () => ({ __esModule: true, default: { get: jest.fn() } }));
jest.mock('../sorobanReputationService', () => ({ readSorobanReputation: jest.fn() }));

beforeEach(() => { jest.resetAllMocks(); });

it('uses backend wallet ownership metadata and displays the RPC score instead of an API score', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { success: true, data: {
    driverId: 'driver/a', walletAddress: 'synthetic-testnet-wallet', onChainScore: 9999,
  } } });
  (readSorobanReputation as jest.Mock).mockResolvedValue({ score: 80, network: 'testnet', ledgerSequence: 123 });
  const signal = new AbortController().signal;
  const value = await reputationService.getDriverReputation('driver/a', signal);
  expect(api.get).toHaveBeenCalledWith('/fleet/drivers/driver%2Fa/reputation', { signal });
  expect(readSorobanReputation).toHaveBeenCalledWith('synthetic-testnet-wallet', signal);
  expect(value).toMatchObject({ driverId: 'driver/a', onChainScore: 80, network: 'testnet', ledgerSequence: 123 });
});

it.each([
  { driverId: 'another-driver', walletAddress: 'synthetic-testnet-wallet' },
  { driverId: 'driver-a', onChainScore: 80 },
])('rejects missing or mismatched backend wallet metadata', async body => {
  (api.get as jest.Mock).mockResolvedValue({ data: body });
  await expect(reputationService.getDriverReputation('driver-a')).rejects.toThrow('matching driver wallet');
  expect(readSorobanReputation).not.toHaveBeenCalled();
});

it('does not render a cached API score when the node read fails', async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { driverId: 'driver-a', walletAddress: 'synthetic-testnet-wallet', onChainScore: 80 } });
  (readSorobanReputation as jest.Mock).mockRejectedValue(new Error('Node unavailable'));
  await expect(reputationService.getDriverReputation('driver-a')).rejects.toThrow('Node unavailable');
});

describe('getRatingDistribution', () => {
  const valid = { counts: [{ star: 5, count: 6 }, { star: 4, count: 3 }], average: 4.5 };

  it('requests the encoded driver path and returns the validated distribution', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { success: true, data: valid } });
    const signal = new AbortController().signal;
    await expect(reputationService.getRatingDistribution('driver/a b', signal)).resolves.toEqual(valid);
    expect(api.get).toHaveBeenCalledWith('/fleet/drivers/driver%2Fa%20b/ratings/distribution', { signal });
  });

  it('accepts an unwrapped body', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: valid });
    await expect(reputationService.getRatingDistribution('driver-a')).resolves.toEqual(valid);
  });

  it('rejects an unsuccessful response', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: { success: false } });
    await expect(reputationService.getRatingDistribution('driver-a')).rejects.toThrow('not successful');
  });

  it.each([
    ['missing counts', { average: 4 }],
    ['non-array counts', { counts: 'x', average: 4 }],
    ['missing average', { counts: [] }],
    ['NaN average', { counts: [], average: NaN }],
    ['star below 1', { counts: [{ star: 0, count: 1 }], average: 4 }],
    ['star above 5', { counts: [{ star: 6, count: 1 }], average: 4 }],
    ['fractional star', { counts: [{ star: 2.5, count: 1 }], average: 4 }],
    ['negative count', { counts: [{ star: 3, count: -1 }], average: 4 }],
    ['fractional count', { counts: [{ star: 3, count: 1.5 }], average: 4 }],
    ['non-object item', { counts: [null], average: 4 }],
  ])('rejects a malformed body: %s', async (_name, body) => {
    (api.get as jest.Mock).mockResolvedValue({ data: body });
    await expect(reputationService.getRatingDistribution('driver-a')).rejects.toThrow('valid rating distribution');
  });

  it('rejects when the request signal is already aborted', async () => {
    (api.get as jest.Mock).mockResolvedValue({ data: valid });
    const controller = new AbortController();
    controller.abort();
    await expect(reputationService.getRatingDistribution('driver-a', controller.signal)).rejects.toBeDefined();
  });
});
