import * as rootParams from 'next/root-params';
import {notFound} from 'next/navigation';
import {getRequestConfig} from 'next-intl/server';
import {hasLocale} from 'next-intl';
import {routing} from './routing';

export default getRequestConfig(async ({locale}) => {
  if (!locale) {
    const paramValue = await rootParams.locale();
    if (hasLocale(routing.locales, paramValue)) {
      locale = paramValue;
    } else {
      notFound();
    }
  }

  // Also when the locale is passed in (getTranslations({locale})): a request
  // such as /robots.txt or /foo.json lands in [locale] with that "locale", and
  // must answer 404, not try to load messages/robots.txt.json (500).
  if (!hasLocale(routing.locales, locale)) notFound();

  return {
    locale,
    // Dates and times are shown in the association's time zone, whatever the
    // server's or the visitor's (same text on the server and in the browser).
    timeZone: 'Europe/Berlin',
    messages: (await import(`../messages/${locale}.json`)).default
  };
});
