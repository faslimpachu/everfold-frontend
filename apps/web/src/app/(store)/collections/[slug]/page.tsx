import { CategoryListing, categoryMetadata } from '@/features/storefront/listing';
import { parseOrientation } from '@/features/storefront/orientation-filter';

export const revalidate = 120;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return categoryMetadata(slug, 'Desk calendars');
}

/** Any collection managed in the dashboard (Catalogue → Collections) gets a page at /collections/{slug}. */
export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ orientation?: string }> }) {
  const [{ slug }, { orientation }] = await Promise.all([params, searchParams]);
  return <CategoryListing slug={slug} fallbackTitle="Desk calendars" orientation={parseOrientation(orientation)} />;
}
