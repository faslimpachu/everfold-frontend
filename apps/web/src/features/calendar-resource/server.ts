import 'server-only';
import { serverApi } from '@/lib/server-api';
import { RESOURCE_YEAR, type ResourceHoliday } from './data';

interface HolidayResponse {
  holidays: ResourceHoliday[];
  sets: { region: string; name: string; source_note: string }[];
}

export interface HolidayData {
  holidays: ResourceHoliday[];
  sources: { region: string; name: string; note: string }[];
}

/**
 * Verified holidays from the published holiday sets (Admin → Holidays). Unverified entries never reach this
 * list: the API filters them out, so the public pages only show dates checked against the official notifications.
 * scope: "india" = Government of India (national + gazetted + restricted), "kerala" = Government of Kerala,
 * "all" = both, with duplicates of the same occasion on the same date removed.
 */
export async function loadHolidays(scope: 'india' | 'kerala' | 'all'): Promise<HolidayData> {
  const q = new URLSearchParams({
    year: String(RESOURCE_YEAR),
    india: scope === 'kerala' ? '0' : '1',
    kerala: scope === 'india' ? '0' : '1',
    restricted: scope === 'kerala' ? '0' : '1',
  });
  const data = await serverApi<HolidayResponse>(`/calendars/holidays/?${q.toString()}`, 3600);
  return {
    holidays: data?.holidays ?? [],
    sources: (data?.sets ?? [])
      .filter((s) => (scope === 'india' ? s.region === 'IN' : scope === 'kerala' ? s.region === 'IN-KL' : true))
      .map((s) => ({ region: s.region, name: s.name, note: s.source_note })),
  };
}
