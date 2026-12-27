const stamp = (seconds: number): string => new Date(seconds * 1000).toISOString().replace(/[-:]|\.\d{3}/g, '')

/** The planned day where the visitor lives. */
function localDay(seconds: number): string {
  const day = new Date(seconds * 1000)
  return `${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}`
}

/**
 * All-day reminders for the dates of a plan. Calendars sync to other companies, so an entry names no amount, token
 * or wallet: it only leads back to the plan in this browser.
 */
export function calendarFile(dates: readonly number[], address: string, now: number): string {
  const events = dates.flatMap((date) => [
    'BEGIN:VEVENT',
    `UID:${crypto.randomUUID()}@blendcheck`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART;VALUE=DATE:${localDay(date)}`,
    'SUMMARY:Open your Blendcheck plan',
    'DESCRIPTION:Your next step is ready to look at. Open it in the browser where you saved the plan.',
    `URL:${address}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Open your Blendcheck plan',
    'TRIGGER:PT9H',
    'END:VALARM',
    'END:VEVENT',
  ])
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Blendcheck//Plan//EN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}
