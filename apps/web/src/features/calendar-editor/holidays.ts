'use client';

import { holidayOptions, type DesignDocument, type HolidayMark, type HolidayTone } from '@cal/design-core';
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api } from '@/lib/api';
import { useEditor } from './store/editor-store';

export interface ResolvedHoliday extends HolidayMark {
  fullName: string;
  kind: 'india' | 'kerala' | 'other';
  category: string;
  notes: string;
  source: string;
  tone: HolidayTone;
}

export interface HolidayCalendar {
  year: number;
  options: { india: boolean; kerala: boolean; restricted: boolean };
  sets: { region: string; name: string; source_note: string; tone: HolidayTone; default_enabled: boolean }[];
  holidays: ResolvedHoliday[];
}

/** The holidays a design will print, same resolution as the PDF renderer (apps/calendars/services.py). */
export function useHolidayCalendar(doc: DesignDocument | null) {
  const cal = doc?.calendar;
  const legacySet = cal && !cal.holidays && cal.holidaySetId ? cal.holidaySetId : null;
  const opts = cal ? holidayOptions(cal) : null;
  const resolved = useQuery({
    queryKey: ['holiday-calendar', cal?.year, opts?.india, opts?.kerala, opts?.restricted],
    queryFn: () =>
      api<HolidayCalendar>(`/calendars/holidays/?year=${cal!.year}&india=${opts!.india ? 1 : 0}&kerala=${opts!.kerala ? 1 : 0}&restricted=${opts!.restricted ? 1 : 0}`),
    enabled: Boolean(cal) && !legacySet,
    staleTime: 5 * 60_000,
  });
  const legacy = useQuery({
    queryKey: ['holiday-set', legacySet],
    queryFn: () => api<{ holidays: { date: string; name: string }[] }>(`/calendars/holiday-sets/${legacySet}/`),
    enabled: Boolean(legacySet),
  });
  const marks: HolidayMark[] = legacySet ? (legacy.data?.holidays.map((h) => ({ date: h.date, name: h.name })) ?? []) : (resolved.data?.holidays ?? []);
  return { marks, data: legacySet ? null : (resolved.data ?? null), isLoading: resolved.isLoading || legacy.isLoading };
}

/** Keeps the editor store's holiday marks in step with the design's holiday settings. */
export function useSyncHolidays(doc: DesignDocument | null) {
  const { marks } = useHolidayCalendar(doc);
  const key = marks.map((m) => `${m.date}:${m.name}:${m.tone?.fill ?? ''}`).join('|');
  useEffect(() => {
    useEditor.getState().setHolidays(marks);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
