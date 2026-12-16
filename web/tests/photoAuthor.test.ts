import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanAuthor } from '../scripts/photo-author.mjs';

describe('photo authors', () => {
  it.each([
    ['Sardaka 02:05, 8 November 2010 (UTC)', 'Sardaka'],
    ['<a href="//commons.wikimedia.org/wiki/User:Sardaka" title="User:Sardaka">Sardaka</a> (<a href="/wiki/User_talk:Sardaka">talk</a>) 07:44, 5 March 2009 (UTC)', 'Sardaka'],
    ['Own (KaiAdin 04:00, 4 June 2006 (UTC))', 'KaiAdin'],
    ['Maksym Kozlenko (talk · contribs)', 'Maksym Kozlenko'],
    ['Mattinbgn/talk', 'Mattinbgn'],
    ["en:User:DO&#39;Neil", "DO'Neil"],
    ['Smith &amp; Sons', 'Smith & Sons'],
    ['<span style="display: none;">Unknown author</span>Anonymous', 'Anonymous'],
    ['Unknown authorUnknown author', 'Unknown author'],
    ['No machine-readable author provided. Superjub~commonswiki assumed (based on copyright claims).', 'Superjub (assumed author)'],
    ['The original uploader was Len W at English Wikipedia.', 'Len W at English Wikipedia (uploader)'],
    ['https://www.flickr.com/photos/jzb/ JZB', 'JZB'],
    ['', 'Unknown author'],
  ])('%s', (raw, clean) => {
    expect(cleanAuthor(raw)).toBe(clean);
    expect(cleanAuthor(clean)).toBe(clean);
  });

  it('leaves ordinary names alone', () => {
    for (const name of ['J Bar at English Wikipedia', 'Doug Beckers from Avoca Beach, Australia', 'Nick Pitsas, CSIRO', 'Talkington Smith']) expect(cleanAuthor(name)).toBe(name);
  });

  it('every published credit is clean and still names someone', () => {
    const credits = JSON.parse(readFileSync('public/photos/credits.json', 'utf8')) as Record<string, { author: string }>;
    for (const [slug, c] of Object.entries(credits)) {
      expect(c.author, slug).toBe(cleanAuthor(c.author));
      expect(c.author, slug).not.toMatch(/\d{1,2}:\d{2}|\(UTC\)|[<>]|\btalk\b|https?:/i);
      expect(c.author.length, slug).toBeGreaterThan(1);
    }
  });
});
