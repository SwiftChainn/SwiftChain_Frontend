import { act, renderHook, waitFor } from '@testing-library/react';
import { useDriverRatingDistribution } from '../useDriverRatingDistribution';
import { reputationService } from '@/services/reputationService';

jest.mock('@/services/reputationService', () => ({
  reputationService: { getRatingDistribution: jest.fn() },
}));

const fetchDistribution = jest.mocked(reputationService.getRatingDistribution);
const distribution = { counts: [{ star: 5, count: 3 }], average: 5 };

beforeEach(() => jest.clearAllMocks());

describe('useDriverRatingDistribution', () => {
  it('is loading, then returns the distribution', async () => {
    fetchDistribution.mockResolvedValue(distribution);
    const { result } = renderHook(() => useDriverRatingDistribution('driver-a'));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(distribution));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
    expect(fetchDistribution).toHaveBeenCalledWith('driver-a', expect.any(AbortSignal));
  });

  it('settles an error and retries the same driver', async () => {
    fetchDistribution.mockRejectedValueOnce(new Error('Ratings unavailable'));
    const { result } = renderHook(() => useDriverRatingDistribution('driver-a'));
    await waitFor(() => expect(result.current.error?.message).toBe('Ratings unavailable'));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.data).toBeNull();

    fetchDistribution.mockResolvedValueOnce(distribution);
    act(() => result.current.refetch());
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toEqual(distribution));
    expect(result.current.error).toBeNull();
  });

  it('wraps a non-Error rejection in an Error', async () => {
    fetchDistribution.mockRejectedValueOnce('boom');
    const { result } = renderHook(() => useDriverRatingDistribution('driver-a'));
    await waitFor(() => expect(result.current.error).toBeInstanceOf(Error));
    expect(result.current.error?.message).toBe('boom');
  });

  describe('with an empty driverId', () => {
    it('does not fetch and reports no data, no error and not loading', async () => {
      const { result } = renderHook(() => useDriverRatingDistribution(''));
      await act(async () => {});
      expect(fetchDistribution).not.toHaveBeenCalled();
      expect(result.current).toMatchObject({ data: null, error: null, isLoading: false });
    });

    it('does not fetch on refetch either', async () => {
      const { result } = renderHook(() => useDriverRatingDistribution(''));
      act(() => result.current.refetch());
      await act(async () => {});
      expect(fetchDistribution).not.toHaveBeenCalled();
    });

    it('fetches once a real id is supplied', async () => {
      fetchDistribution.mockResolvedValue(distribution);
      const { result, rerender } = renderHook(({ id }) => useDriverRatingDistribution(id), {
        initialProps: { id: '' },
      });
      expect(fetchDistribution).not.toHaveBeenCalled();
      rerender({ id: 'driver-a' });
      await waitFor(() => expect(result.current.data).toEqual(distribution));
      expect(fetchDistribution).toHaveBeenCalledTimes(1);
    });

    it('does not return the previous driver data after the id is cleared', async () => {
      fetchDistribution.mockResolvedValue(distribution);
      const { result, rerender } = renderHook(({ id }) => useDriverRatingDistribution(id), {
        initialProps: { id: 'driver-a' },
      });
      await waitFor(() => expect(result.current.data).toEqual(distribution));
      rerender({ id: '' });
      expect(result.current.data).toBeNull();
      expect(result.current.isLoading).toBe(false);
    });
  });

  describe('aborting', () => {
    it('aborts the in-flight request on unmount', () => {
      fetchDistribution.mockReturnValue(new Promise(() => {}));
      const { unmount } = renderHook(() => useDriverRatingDistribution('driver-a'));
      const signal = fetchDistribution.mock.calls[0][1] as AbortSignal;
      expect(signal).toBeInstanceOf(AbortSignal);
      expect(signal.aborted).toBe(false);
      unmount();
      expect(signal.aborted).toBe(true);
    });

    it('aborts the previous request when the driver changes', () => {
      fetchDistribution.mockReturnValue(new Promise(() => {}));
      const { rerender } = renderHook(({ id }) => useDriverRatingDistribution(id), {
        initialProps: { id: 'driver-a' },
      });
      const first = fetchDistribution.mock.calls[0][1] as AbortSignal;
      rerender({ id: 'driver-b' });
      expect(first.aborted).toBe(true);
      expect(fetchDistribution).toHaveBeenLastCalledWith('driver-b', expect.any(AbortSignal));
    });

    it('aborts the previous request on refetch', () => {
      fetchDistribution.mockReturnValue(new Promise(() => {}));
      const { result } = renderHook(() => useDriverRatingDistribution('driver-a'));
      const first = fetchDistribution.mock.calls[0][1] as AbortSignal;
      act(() => result.current.refetch());
      expect(first.aborted).toBe(true);
      expect(fetchDistribution).toHaveBeenCalledTimes(2);
    });

    it('ignores a late response after unmount', async () => {
      let resolve!: (value: typeof distribution) => void;
      fetchDistribution.mockReturnValue(new Promise((r) => { resolve = r; }));
      const { result, unmount } = renderHook(() => useDriverRatingDistribution('driver-a'));
      unmount();
      await act(async () => resolve(distribution));
      expect(result.current.data).toBeNull();
    });
  });
});
