import type { ReactNode } from 'react';
import { FOOTER_CREDIT, FOOTER_DISCLAIMER } from '../lib/constants';
import { formatDate, formatMonth } from '../lib/format';
import type { Meta } from '../types/data';

/** The foot of the plan, on the field: what the data is, where it came from, what it is not. */
export function Footer({ meta, children }: { meta: Meta | null; children?: ReactNode }) {
  return (
    <footer className="app-footer on-field survey-grid">
      <div className="grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <p className="font-semibold measure">{FOOTER_DISCLAIMER}</p>
          <p className="mt-3 text-sm text-muted measure">{FOOTER_CREDIT}</p>
        </div>
        <p className="code text-sm">
          {meta ? (
            <>
              Sales {formatDate(meta.sales_window.start)} to {formatDate(meta.sales_window.end)}. Rental bonds{' '}
              {formatMonth(meta.rent_window.start)} to {formatMonth(meta.rent_window.end)}.
            </>
          ) : (
            'Data window dates are shown once the data has loaded.'
          )}
        </p>
      </div>
      {children && <div className="mt-6 border-t border-line pt-4">{children}</div>}
    </footer>
  );
}
