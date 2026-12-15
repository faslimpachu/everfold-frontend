import { HOLIDAY_PAGES, HolidayResourcePage } from '@/features/calendar-resource/holiday-page';
import { pageMetadata } from '@/lib/seo';

export const revalidate = 3600;

const page = HOLIDAY_PAGES.india;

export const metadata = pageMetadata({ title: page.title, description: page.description, path: page.path, ogEyebrow: page.crumb });

export default function Page() {
  return <HolidayResourcePage scope="india" />;
}
