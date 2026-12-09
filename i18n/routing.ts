import {defineRouting} from 'next-intl/routing';

export const routing = defineRouting({
  locales: ['de', 'fr', 'en'],
  defaultLocale: 'de',
  // Remember the visitor's language choice (card #68, specs § 9).
  // next-intl sets the NEXT_LOCALE cookie, but by default it is a session
  // cookie: it disappears when the browser is closed. maxAge keeps it 1 year.
  // Technical cookie (no tracking): no consent banner needed, but it must be
  // listed in the privacy notice (Datenschutz).
  localeCookie: {
    maxAge: 60 * 60 * 24 * 365
  }
});
