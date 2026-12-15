import { CmsPage, cmsMetadata } from '@/features/storefront/cms-page';

export const revalidate = 300;

export function generateMetadata() {
  return cmsMetadata('terms');
}

export default function Page() {
  return <CmsPage slug="terms" />;
}
