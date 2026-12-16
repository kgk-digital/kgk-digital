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

  return {
    locale,
    // Dates and times are shown in the association's time zone, whatever the
    // server's or the visitor's (same text on the server and in the browser).
    timeZone: 'Europe/Berlin',
    messages: (await import(`../messages/${locale}.json`)).default
  };
});
