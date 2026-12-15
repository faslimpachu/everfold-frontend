/**
 * Gifting guides: one page per distinct search intent. Product-category intents (family, couple, corporate
 * calendars) already have collection pages, so they are linked from here rather than duplicated.
 * Copy is editorial and only describes what the studio and products actually do.
 */
export interface GiftGuide {
  slug: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  lead: string;
  sections: { heading: string; body: string }[];
  ideas: { heading: string; items: string[] };
  products: string[];
  related: { href: string; label: string }[];
}

export const GIFT_GUIDES: GiftGuide[] = [
  {
    slug: 'gifts-for-parents',
    title: 'Personalised Gifts for Parents: a Photo Calendar for the Year',
    description: 'A thoughtful gift for Amma and Achan: a personalised 2027 desk calendar with family photographs, every birthday and anniversary marked, and the holidays they follow.',
    eyebrow: 'Gift guide · Parents',
    h1: 'A gift for your parents that stays on the table all year',
    lead:
      'Parents rarely ask for anything. What they do keep close is family: the grandchildren’s photos on the phone, the dates they never want to forget. A personalised desk calendar puts both where they look every morning.',
    sections: [
      {
        heading: 'Why a calendar works for parents',
        body:
          'It is useful from the first day, so it is not put away in a cupboard. Every month turns to a new photograph, and every birthday in the family is already marked on the right date: no more calls asking when someone’s birthday is.',
      },
      {
        heading: 'Make it theirs',
        body:
          'Choose twelve photographs that tell the year: a wedding, a trip home, the grandchildren, a festival at the tharavad. Add every birthday and anniversary in the family, and switch on the Kerala holiday list if they follow it.',
      },
    ],
    ideas: {
      heading: 'What to put on each month',
      items: [
        'An old photograph from their wedding, paired with a recent one',
        'Each grandchild’s birthday, marked with their name',
        'Their own wedding anniversary on the right date',
        'A family group photo for the cover',
        'Festival photographs in the months they fall',
      ],
    },
    products: ['family-desk-calendar', 'premium-desk-calendar'],
    related: [
      { href: '/collections/family-desk-calendars', label: 'Family desk calendars' },
      { href: '/gifts/anniversary-gifts', label: 'Anniversary gifts' },
    ],
  },
  {
    slug: 'anniversary-gifts',
    title: 'Personalised Anniversary Gifts: a Calendar of Your Year Together',
    description: 'An anniversary gift you design together or as a surprise: a desk calendar with your photographs, your anniversary and the dates that matter to the two of you.',
    eyebrow: 'Gift guide · Anniversaries',
    h1: 'An anniversary gift made of your own year together',
    lead:
      'The best anniversary gifts remember something. A calendar of your photographs, with your anniversary marked on the right day and the small dates only the two of you know, does exactly that, for twelve months.',
    sections: [
      {
        heading: 'For a partner, or for a couple you love',
        body:
          'Design one for your husband or wife with photographs from your years together, or make one for parents or friends celebrating a milestone anniversary: a 25th or a 50th is a year worth filling with pictures.',
      },
      {
        heading: 'Keep the surprise',
        body:
          'You can design without an account, preview every page, and come back to it later. Nothing is printed until you check the full preview and order.',
      },
    ],
    ideas: {
      heading: 'Dates worth marking',
      items: ['The wedding anniversary', 'The day you met', 'Both birthdays', 'A first trip together', 'Your children’s birthdays, if you have them'],
    },
    products: ['couple-desk-calendar', 'premium-desk-calendar'],
    related: [
      { href: '/collections/couple-desk-calendars', label: 'Couple desk calendars' },
      { href: '/gifts/gifts-for-parents', label: 'Gifts for parents' },
    ],
  },
  {
    slug: 'birthday-gifts',
    title: 'Personalised Birthday Gifts: Photo Desk Calendars',
    description: 'A personalised birthday gift they will use every day: a photo desk calendar designed around them, with their own dates marked and twelve months of memories.',
    eyebrow: 'Gift guide · Birthdays',
    h1: 'A birthday gift that keeps arriving, month after month',
    lead:
      'Flowers last a week. A desk calendar made for one person, with their photographs and their dates, is opened again on the first of every month.',
    sections: [
      {
        heading: 'Start the year on their birthday',
        body:
          'Put the best photograph on their birthday month, mark the day itself, and fill the rest of the year with memories you share: trips, friends, family.',
      },
      {
        heading: 'Portrait or landscape',
        body:
          'Pick the A5 portrait format for tall photographs and a smaller footprint, or A5 landscape for group photos and wider views. Every design shows which formats it comes in.',
      },
    ],
    ideas: {
      heading: 'Ideas for a birthday calendar',
      items: ['A photograph from each year of their life, one per month', 'Friends’ birthdays, so they never miss one', 'Their favourite places', 'A short note on the cover'],
    },
    products: ['desk-calendar', 'family-desk-calendar', 'premium-desk-calendar'],
    related: [
      { href: '/templates', label: 'All calendar designs' },
      { href: '/gifts/new-year-gifts-2027', label: 'New Year gifts 2027' },
    ],
  },
  {
    slug: 'new-year-gifts-2027',
    title: 'New Year Gifts 2027: Personalised Desk Calendars',
    description: 'A New Year gift that is used all of 2027: a personalised desk calendar with your photographs and the year’s important dates for family, friends or colleagues.',
    eyebrow: 'Gift guide · New Year',
    h1: 'New Year gifts for 2027 that last the whole year',
    lead:
      'A calendar is the one New Year gift with a reason to exist: everyone needs one in January. Make it personal and it becomes the thing on the desk people talk about.',
    sections: [
      {
        heading: 'One design, several people',
        body:
          'Start each calendar from the same design and change the photographs and dates for each person. Grandparents, siblings and friends can each get their own version of the same year.',
      },
      {
        heading: 'For teams and clients',
        body:
          'Corporate desk calendars carry your logo, colours and company dates, and work well as New Year gifts for clients and employees.',
      },
    ],
    ideas: {
      heading: 'Before you design',
      items: ['Collect twelve to thirteen photographs per calendar', 'Note every birthday and anniversary you want marked', 'Decide on portrait or landscape', 'Check the delivery time below so it arrives before January'],
    },
    products: ['family-desk-calendar', 'couple-desk-calendar', 'premium-desk-calendar'],
    related: [
      { href: '/collections/corporate-desk-calendars', label: 'Corporate desk calendars' },
      { href: '/calendar-2027', label: 'Free 2027 calendar with holidays' },
    ],
  },
];

export const giftGuide = (slug: string) => GIFT_GUIDES.find((g) => g.slug === slug) ?? null;
