/**
 * Keyword clusters → the ONE page that targets each (prevents two pages competing for the same query).
 * Intent: C = commercial, T = transactional, I = informational, N = navigational, S = seasonal, R = regional.
 * No search volumes or difficulty scores are recorded here: none were measured. Validate in Search Console
 * (Performance → Queries) and a keyword tool before re-prioritising.
 */
export interface KeywordCluster {
  cluster: string;
  intent: string;
  page: string;
  keywords: string[];
  note?: string;
}

export const KEYWORD_MAP: KeywordCluster[] = [
  {
    cluster: 'Personalised calendars (head term)',
    intent: 'C/T',
    page: '/products',
    keywords: ['personalized calendar 2027', 'personalised calendar 2027', 'customized calendar 2027', 'custom calendar online India', 'photo calendar 2027', 'make your own calendar'],
  },
  {
    cluster: 'Desk calendars',
    intent: 'C/T',
    page: '/products',
    keywords: ['custom desk calendar', 'personalized desk calendar India', 'photo desk calendar', 'A5 desk calendar'],
    note: 'Same page as the head term on purpose: the whole range is desk calendars. Split only when non-desk products launch.',
  },
  { cluster: 'Family calendars / family gifts', intent: 'C/T', page: '/collections/family-desk-calendars', keywords: ['family calendar 2027', 'family photo calendar', 'family gifts', 'personalised family gift'] },
  { cluster: 'Couple calendars / couple gifts', intent: 'C/T', page: '/collections/couple-desk-calendars', keywords: ['couple calendar', 'couple gifts', 'photo calendar for couples', 'romantic calendar gift'] },
  { cluster: 'Corporate calendars & gifting', intent: 'C/T', page: '/collections/corporate-desk-calendars', keywords: ['corporate calendars 2027', 'corporate desk calendar with logo', 'corporate gifting India', 'company calendar printing'] },
  { cluster: 'Premium gift calendars', intent: 'C', page: '/collections/premium-gift-desk-calendars', keywords: ['premium personalised gift', 'luxury desk calendar gift'] },
  { cluster: 'Gifts for parents', intent: 'C', page: '/gifts/gifts-for-parents', keywords: ['gifts for parents', 'gift for amma', 'gift for parents India', 'personalised gift for mom and dad'] },
  { cluster: 'Anniversary gifts', intent: 'C', page: '/gifts/anniversary-gifts', keywords: ['anniversary gifts', 'personalised anniversary gift', 'anniversary gift for wife', 'anniversary gift for parents'] },
  { cluster: 'Birthday gifts', intent: 'C', page: '/gifts/birthday-gifts', keywords: ['personalised birthday gifts', 'birthday gift ideas India', 'photo gift for birthday'] },
  { cluster: 'New Year gifts', intent: 'C/S', page: '/gifts/new-year-gifts-2027', keywords: ['new year gifts 2027', 'new year gift ideas', 'new year calendar gift'] },
  { cluster: 'Gift ideas hub', intent: 'C/N', page: '/gifts', keywords: ['personalized gifts India', 'customized gifts India', 'personalised gifts Kerala'] },
  {
    cluster: '2027 calendar (informational head term)',
    intent: 'I/S',
    page: '/calendar-2027',
    keywords: ['calendar 2027', '2027 calendar India', 'calendar 2027 with holidays', 'printable calendar 2027', '2027 calendar pdf'],
  },
  { cluster: 'Monthly 2027 calendars', intent: 'I', page: '/calendar-2027/{month}', keywords: ['january 2027 calendar', 'march 2027 calendar with holidays', '{month} 2027 calendar'] },
  { cluster: 'India holidays', intent: 'I', page: '/calendar-2027/india-holidays', keywords: ['holidays 2027 India', 'government holidays 2027', 'gazetted holidays 2027', 'restricted holidays 2027'] },
  { cluster: 'Kerala holidays', intent: 'I/R', page: '/calendar-2027/kerala-holidays', keywords: ['Kerala calendar 2027', 'Kerala holidays 2027', 'Kerala government holidays 2027', 'Onam 2027 date'] },
  {
    cluster: 'Malayalam calendar',
    intent: 'I/R',
    page: '/ml/calendar-2027',
    keywords: ['Malayalam calendar 2027', '2027 കലണ്ടർ', 'മലയാളം കലണ്ടർ 2027'],
    note: 'Gregorian dates in Malayalam. Searches for Kollavarsham/nakshatram dates are NOT served: that data is not computed or verified.',
  },
  { cluster: 'Calendar designs', intent: 'C/N', page: '/templates', keywords: ['calendar design templates', 'desk calendar designs', 'minimal calendar design'] },
  { cluster: 'Brand', intent: 'N', page: '/', keywords: ['everfold', 'everfold calendar', 'everfold india'] },
];
