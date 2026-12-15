import { CategoryListing, categoryMetadata } from '@/features/storefront/listing';
import { parseOrientation } from '@/features/storefront/orientation-filter';

export const revalidate = 120;

export function generateMetadata() {
  return categoryMetadata('desk-calendars', 'Desk Calendars');
}

export default async function Page({ searchParams }: { searchParams: Promise<{ orientation?: string }> }) {
  const { orientation } = await searchParams;
  return <CategoryListing slug="desk-calendars" fallbackTitle="Desk Calendars" basePath="/desk-calendars" orientation={parseOrientation(orientation)} />;
}
