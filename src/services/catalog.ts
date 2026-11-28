import type { Database, MachineryCategory } from '../types';

/** The centre starts empty; only the machinery category catalogue is predefined. */
export const CATEGORIES: MachineryCategory[] = [
  { id: 'tractor', name: 'Tractor', nameHi: 'ट्रैक्टर' },
  { id: 'super_seeder', name: 'Super Seeder', nameHi: 'सुपर सीडर' },
  { id: 'happy_seeder', name: 'Happy Seeder', nameHi: 'हैप्पी सीडर' },
  { id: 'rotavator', name: 'Rotavator', nameHi: 'रोटावेटर' },
  { id: 'combine_harvester', name: 'Combine Harvester', nameHi: 'कंबाइन हार्वेस्टर' },
  { id: 'thresher', name: 'Thresher', nameHi: 'थ्रेशर' },
  { id: 'cultivator', name: 'Cultivator', nameHi: 'कल्टीवेटर' },
  { id: 'power_tiller', name: 'Power Tiller', nameHi: 'पावर टिलर' },
  { id: 'sprayer', name: 'Sprayer', nameHi: 'स्प्रेयर' },
  { id: 'other', name: 'Other Implement', nameHi: 'अन्य उपकरण' },
];

export function categoryName(categories: { id: string; name: string }[], id?: string): string {
  return categories.find((c) => c.id === id)?.name ?? 'Implement';
}

export function emptyDatabase(): Database {
  return {
    version: 2,
    users: [],
    centres: [],
    memberships: [],
    customers: [],
    categories: CATEGORIES,
    machinery: [],
    operators: [],
    bookings: [],
    dispatches: [],
    returns: [],
    maintenance: [],
    activity: [],
    notifications: [],
    aiLogs: [],
    syncQueue: [],
    vendors: [],
    requests: [],
    quotes: [],
    reviews: [],
  };
}
