import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLogsCsv, buildNeutralIcsReminder, buildPlainTextSummary, escapeCsvCell } from './exports';
import { createDefaultSettings, createInitialData } from './storage';
import { validateAndSanitizeData } from './sanitize';

test('buildNeutralIcsReminder generates valid neutral CRLF calendar reminder', () => {
  const ics = buildNeutralIcsReminder('21:30', new Date(2026, 10, 20, 12, 0, 0));
  assert.ok(ics.includes('\r\n'));
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('DTSTART:20261120T213000'));
  assert.ok(ics.includes('RRULE:FREQ=DAILY'));
  assert.ok(ics.includes('SUMMARY:Steady check-in'));
});

test('escapeCsvCell prevents spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('-123'), "'-123");
  assert.equal(escapeCsvCell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvCell('hello, world'), '"hello, world"');
});

test('buildLogsCsv and buildPlainTextSummary export cleanly without throwing', () => {
  const data = createInitialData(new Date(2026, 10, 20));
  data.journal[0].text = '=HYPERLINK("http://evil")';
  const csv = buildLogsCsv(data);
  assert.ok(csv.includes('Type,DateTime,Habit'));
  assert.ok(csv.includes(`"'=HYPERLINK(""http://evil"")"`));

  const withJournal = buildPlainTextSummary(data, data.habits[0], true);
  assert.ok(withJournal.includes('RECENT JOURNAL REFLECTIONS'));
  const withoutJournal = buildPlainTextSummary(data, data.habits[0], false);
  assert.ok(!withoutJournal.includes('RECENT JOURNAL REFLECTIONS'));
});

test('validateAndSanitizeData safely upgrades older v1 records without new fields', () => {
  const legacyData = {
    version: 1,
    habits: [
      {
        id: 'legacy-1',
        name: 'Legacy habit',
        type: 'build',
        startDate: '2026-11-01',
        checkinQuestion: 'Checked in?',
        archived: false,
        checkins: ['2026-11-10'],
      },
    ],
    urges: [],
    setbacks: [],
    journal: [],
    settings: {
      theme: 'dark',
    },
  };
  const sanitized = validateAndSanitizeData(legacyData, createDefaultSettings());
  assert.equal(sanitized.habits[0].weeklyTarget, 7);
  assert.deepEqual(sanitized.habits[0].ifThenPlans, []);
  assert.deepEqual(sanitized.settings.customDistractions, []);
});
