import { FOOTER_CREDIT, FOOTER_DISCLAIMER } from '../lib/constants';
import { formatDate, formatMonth } from '../lib/format';
import type { Meta } from '../types/data';

export function Footer({ meta }: { meta: Meta | null }) {
  return (
    <footer className="mt-6 px-2 pb-2 text-sm">
      <p className="font-semibold">{FOOTER_DISCLAIMER}</p>
      <p className="mt-1 text-muted">
        {meta ? (
          <>
            Sales {formatDate(meta.sales_window.start)} to {formatDate(meta.sales_window.end)}. Rental bonds{' '}
            {formatMonth(meta.rent_window.start)} to {formatMonth(meta.rent_window.end)}.
          </>
        ) : (
          'Data window dates are shown once the data has loaded.'
        )}
      </p>
      <p className="mt-1 text-muted">{FOOTER_CREDIT}</p>
    </footer>
  );
}
