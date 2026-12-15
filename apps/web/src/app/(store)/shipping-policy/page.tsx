import { CmsPage, cmsMetadata } from '@/features/storefront/cms-page';

export const revalidate = 300;

export function generateMetadata() {
  return cmsMetadata('shipping-policy');
}

export default function Page() {
  return <CmsPage slug="shipping-policy" />;
}
