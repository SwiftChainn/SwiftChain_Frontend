import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RatingDistributionDialog } from '../RatingDistributionDialog';
import { useDriverRatingDistribution } from '@/hooks/useDriverRatingDistribution';

jest.mock('@/hooks/useDriverRatingDistribution', () => ({
  useDriverRatingDistribution: jest.fn(),
}));

// jsdom has no layout, so ResponsiveContainer would render nothing.
jest.mock('recharts', () => {
  const actual = jest.requireActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="chart">{children}</div>
    ),
  };
});

const mockedHook = useDriverRatingDistribution as jest.Mock;
const refetch = jest.fn();
const onClose = jest.fn();

const fixture = {
  counts: [
    { star: 3, count: 1 },
    { star: 5, count: 6 },
    { star: 4, count: 3 },
    { star: 2, count: 0 },
    { star: 1, count: 0 },
  ],
  average: 4.5,
};

function setHook(value: Partial<ReturnType<typeof useDriverRatingDistribution>>) {
  mockedHook.mockReturnValue({ data: null, isLoading: false, error: null, refetch, ...value });
}

function renderDialog(open = true) {
  return render(<RatingDistributionDialog driverId="driver-a" open={open} onClose={onClose} />);
}

afterEach(() => jest.clearAllMocks());

describe('RatingDistributionDialog', () => {
  describe('loading', () => {
    beforeEach(() => setHook({ isLoading: true }));

    it('shows a status and nothing else', () => {
      renderDialog();
      expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
      expect(refetch).not.toHaveBeenCalled();
    });

    it('still lets the user close the dialog', async () => {
      renderDialog();
      expect(screen.getByRole('dialog', { name: 'Rating distribution' })).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('error', () => {
    beforeEach(() => setHook({ error: new Error('Rating service unavailable') }));

    it('shows the message and a retry button that refetches', async () => {
      renderDialog();
      expect(screen.getByRole('alert')).toHaveTextContent('Rating service unavailable');
      await userEvent.click(screen.getByRole('button', { name: /retry/i }));
      expect(refetch).toHaveBeenCalledTimes(1);
    });

    it('hides the other states', () => {
      renderDialog();
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/out of 5/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
    });

    it('still lets the user close the dialog', async () => {
      renderDialog();
      await userEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe('null data', () => {
    it('does not claim there are no ratings', () => {
      setHook({ data: null });
      renderDialog();
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent(/unavailable/i);
      expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
    });
  });

  describe('empty', () => {
    it.each([
      ['all-zero counts', { counts: [1, 2, 3, 4, 5].map((star) => ({ star, count: 0 })), average: 0 }],
      ['an empty counts array', { counts: [], average: 0 }],
    ])('shows "No ratings yet" for %s', (_name, data) => {
      setHook({ data });
      renderDialog();
      expect(screen.getByText(/no ratings yet/i)).toBeInTheDocument();
      expect(screen.queryByRole('list')).not.toBeInTheDocument();
      expect(screen.queryByText(/out of 5/i)).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
    });

    it('decides emptiness from the counts, not the backend average', () => {
      setHook({ data: { counts: [], average: 4.2 } });
      renderDialog();
      expect(screen.getByText(/no ratings yet/i)).toBeInTheDocument();
      expect(screen.queryByText('4.2')).not.toBeInTheDocument();
    });
  });

  describe('success', () => {
    beforeEach(() => setHook({ data: fixture }));

    it('shows the backend average and the total', () => {
      renderDialog();
      expect(screen.getByText('4.5')).toBeInTheDocument();
      expect(screen.getByText(/out of 5/i)).toBeInTheDocument();
      expect(screen.getByText('10 ratings')).toBeInTheDocument();
    });

    it('uses the backend average even when it disagrees with the counts', () => {
      setHook({ data: { ...fixture, average: 3.2 } });
      renderDialog();
      expect(screen.getByText('3.2')).toBeInTheDocument();
      expect(screen.queryByText('4.5')).not.toBeInTheDocument();
    });

    it('renders the chart', () => {
      renderDialog();
      expect(screen.getByTestId('chart')).toBeInTheDocument();
    });

    it('exposes an accessible list of all five stars, ordered 5 to 1', () => {
      renderDialog();
      const items = within(screen.getByRole('list', { name: 'Rating distribution' })).getAllByRole('listitem');
      expect(items.map((item) => item.textContent)).toEqual([
        '5 stars: 6 ratings (60.0%)',
        '4 stars: 3 ratings (30.0%)',
        '3 stars: 1 rating (10.0%)',
        '2 stars: 0 ratings (0.0%)',
        '1 star: 0 ratings (0.0%)',
      ]);
    });

    it('shows missing star buckets as 0', () => {
      setHook({ data: { counts: [{ star: 5, count: 3 }], average: 5 } });
      renderDialog();
      const items = within(screen.getByRole('list', { name: 'Rating distribution' })).getAllByRole('listitem');
      expect(items).toHaveLength(5);
      expect(items[0]).toHaveTextContent('5 stars: 3 ratings (100.0%)');
      expect(items[4]).toHaveTextContent('1 star: 0 ratings (0.0%)');
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
    });

    it('is not hidden from the accessibility tree', () => {
      renderDialog();
      // getByRole only matches accessible elements, so aria-hidden would fail this.
      expect(screen.getByRole('list', { name: 'Rating distribution' })).toBeInTheDocument();
    });

    it('does not show loading, error or empty content', () => {
      renderDialog();
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(/no ratings yet/i)).not.toBeInTheDocument();
    });
  });

  describe('transitions', () => {
    it('moves from loading to loaded on rerender', () => {
      setHook({ isLoading: true });
      const { rerender } = renderDialog();
      expect(screen.getByRole('status')).toBeInTheDocument();
      setHook({ data: fixture });
      rerender(<RatingDistributionDialog driverId="driver-a" open onClose={onClose} />);
      expect(screen.queryByRole('status')).not.toBeInTheDocument();
      expect(screen.getByText('4.5')).toBeInTheDocument();
    });
  });

  describe('closing', () => {
    beforeEach(() => setHook({ data: fixture }));

    it('is unmounted and does not fetch while closed', () => {
      renderDialog(false);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(mockedHook).not.toHaveBeenCalled();
    });

    it('fetches for the given driver when opened', () => {
      renderDialog();
      expect(mockedHook).toHaveBeenCalledWith('driver-a');
    });

    it('is a named dialog', () => {
      renderDialog();
      expect(screen.getByRole('dialog')).toHaveAccessibleName(/rating distribution/i);
    });

    it('closes with the close button', async () => {
      renderDialog();
      await userEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes with Escape', async () => {
      renderDialog();
      await userEvent.keyboard('{Escape}');
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('does not close when clicking inside the panel', async () => {
      renderDialog();
      await userEvent.click(screen.getByText(/out of 5/i));
      expect(onClose).not.toHaveBeenCalled();
    });

    it('moves focus into the dialog', async () => {
      renderDialog();
      await waitFor(() =>
        expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement),
      );
    });
  });
});
