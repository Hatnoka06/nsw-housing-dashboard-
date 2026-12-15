# Lotline — product

**Lotline** · NSW suburb screening. Subtitle in the README: NSW Housing Dashboard.

## Who
A Sydney or regional NSW buyer or small investor with a budget and a goal (live in it, or invest), who wants a defensible shortlist of
suburbs before spending weekends at open homes. Comfortable with numbers, suspicious of hype, often on a phone on the train and on an
iPad or laptop at home.

## The job
Arrive with a budget and a goal; leave with a shortlist and a rent-or-buy answer. Every screen moves one step along:
**Budget → Finder → Suburb → Compare → Rent vs buy.** Insights, Map and Method answer the side questions ("what does the market look
like", "where are they", "can I trust this").

## What it is not
Not a listing site, not a valuation, not a forecast, not financial advice. It never shows an individual sale or address, never ranks a
figure built on fewer than 20 sales or bonds, and never draws a trend line: the data has windows, not monthly history.

## Product truths that the UI must keep visible
- Every median shows its n; below 20 it is not shown.
- Missing is never 0 and is never plotted at 0.
- Gross yield always says "before costs".
- Weak figures are never ranked or highlighted, by any element or animation.
- No chart implies a time series, trend or forecast.
- Every number is traceable: hover or tap gives median, n, basis and window.

## Voice
A sharp local analyst: short, specific, numbers first, Australian spelling, AUD. Says what a figure can't tell you. No
"Welcome back", no "unlock", no exclamation marks, no emoji.

## Data
`web/public/data/suburbs.json` (3,020 suburb × segment rows), `meta.json`, `amenities.json`. Contract in `src/types/data.ts` and
`docs/DATA_DICTIONARY.md`. Built from NSW Valuer General sales and NSW Fair Trading rental bonds.
