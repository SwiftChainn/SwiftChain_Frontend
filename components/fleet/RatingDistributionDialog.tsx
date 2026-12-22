'use client';

import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { XMarkIcon } from '@heroicons/react/24/solid';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useDriverRatingDistribution } from '@/hooks/useDriverRatingDistribution';
import { formatRatingShare } from '@/lib/ratingFormatters';

interface RatingDistributionDialogProps {
  driverId: string;
  open: boolean;
  onClose: () => void;
}

const STARS_DESCENDING = [5, 4, 3, 2, 1] as const;
const BAR_COLOR = '#f59e0b';

function RatingContent({ driverId }: { driverId: string }) {
  const { data, isLoading, error, refetch } = useDriverRatingDistribution(driverId);

  if (isLoading) {
    return (
      <p role="status" className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
        Loading ratings…
      </p>
    );
  }

  if (error) {
    return (
      <div role="alert" className="py-8 text-center text-sm text-red-600 dark:text-red-400">
        <p>{error.message}</p>
        <button
          type="button"
          onClick={refetch}
          className="mt-2 rounded underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <p role="status" className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
        Rating distribution is unavailable.
      </p>
    );
  }

  // Missing star buckets are shown as 0 for display only.
  const rows = STARS_DESCENDING.map((star) => ({
    star,
    label: `${star} ${star === 1 ? 'star' : 'stars'}`,
    count: data.counts.find((item) => item.star === star)?.count ?? 0,
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  if (total === 0) {
    return (
      <p className="py-8 text-center text-sm text-gray-500 dark:text-gray-400">
        No ratings yet
      </p>
    );
  }

  return (
    <div className="mt-4">
      <p className="text-3xl font-semibold text-gray-900 dark:text-white">
        {data.average.toFixed(1)}
        <span className="ml-1 text-base font-normal text-gray-500 dark:text-gray-400">
          out of 5
        </span>
      </p>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {total.toLocaleString('en-US')} {total === 1 ? 'rating' : 'ratings'}
      </p>

      {/* The SVG chart is decorative; the list below carries the same data. */}
      <div className="mt-4 h-56 w-full" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="label" width={64} />
            <Tooltip formatter={(value) => formatRatingShare(Number(value), total)} />
            <Bar dataKey="count" name="Ratings" fill={BAR_COLOR} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <ul aria-label="Rating distribution" className="sr-only">
        {rows.map((row) => (
          <li key={row.star}>
            {row.label}: {formatRatingShare(row.count, total)}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RatingDistributionDialog({
  driverId,
  open,
  onClose,
}: RatingDistributionDialogProps) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      <div className="fixed inset-0 bg-black/50" aria-hidden="true" />
      <div className="fixed inset-0 flex items-center justify-center overflow-y-auto p-4">
        <DialogPanel className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl dark:bg-gray-900">
          <div className="flex items-start justify-between gap-4">
            <DialogTitle className="text-lg font-semibold text-gray-900 dark:text-white">
              Rating distribution
            </DialogTitle>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded p-1 text-gray-500 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300"
            >
              <XMarkIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <RatingContent driverId={driverId} />
        </DialogPanel>
      </div>
    </Dialog>
  );
}
