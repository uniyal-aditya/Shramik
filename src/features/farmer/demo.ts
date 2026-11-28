/**
 * Demo data for the farmer screens.
 *
 * This is NOT the product's data source. The report requires quotes to be
 * computed from real vendor rate cards in the database; until the Supabase
 * wiring lands (Section 21, P0), these fixtures let the flows be built and
 * demonstrated. Every vendor below is invented.
 */
import type { LucideIcon } from 'lucide-react';
import { Droplets, Layers, Package, Sprout, Tractor, Truck, Waves, Wheat } from 'lucide-react';

export type OperationId =
  | 'tillage'
  | 'sowing'
  | 'harvest'
  | 'spray'
  | 'thresh'
  | 'transport'
  | 'baling'
  | 'irrigation';

export interface Operation {
  id: OperationId;
  hi: string;
  en: string;
  image: string;
  Icon: LucideIcon;
}

export const OPERATIONS: Operation[] = [
  { id: 'tillage', hi: 'खेत जोतना', en: 'Tillage', image: '/images/work/tillage.jpg', Icon: Tractor },
  { id: 'sowing', hi: 'बीज बोना', en: 'Sowing', image: '/images/work/sowing.jpg', Icon: Sprout },
  { id: 'harvest', hi: 'फसल कटाई', en: 'Harvesting', image: '/images/work/harvest.jpg', Icon: Wheat },
  { id: 'spray', hi: 'दवा छिड़काव', en: 'Spraying', image: '/images/work/spray.jpg', Icon: Droplets },
  { id: 'thresh', hi: 'दाना निकालना', en: 'Threshing', image: '/images/work/thresh.jpg', Icon: Layers },
  { id: 'transport', hi: 'माल ढुलाई', en: 'Transport', image: '/images/work/transport.jpg', Icon: Truck },
  { id: 'baling', hi: 'पराली की गांठ', en: 'Baling', image: '/images/work/baling.jpg', Icon: Package },
  { id: 'irrigation', hi: 'पानी देना', en: 'Irrigation', image: '/images/work/irrigation.jpg', Icon: Waves },
];

export function findOperation(id: string | null | undefined): Operation | undefined {
  return OPERATIONS.find((o) => o.id === id);
}

export interface Vendor {
  id: string;
  name: string;
  village: string;
  distanceKm: number;
  machine: string;
  jobs: number;
  perAcre: number;
  transport: number;
  operatorIncluded: boolean;
  fuelIncluded: boolean;
  ops: OperationId[];
}

export const VENDORS: Vendor[] = [
  {
    id: 'v1',
    name: 'सिंह कृषि यंत्र',
    village: 'रायपुर',
    distanceKm: 4,
    machine: 'Mahindra 45 HP + रोटावेटर',
    jobs: 128,
    perAcre: 1150,
    transport: 400,
    operatorIncluded: true,
    fuelIncluded: true,
    ops: ['tillage', 'sowing', 'baling', 'transport'],
  },
  {
    id: 'v2',
    name: 'डोईवाला कस्टम हायरिंग सेंटर',
    village: 'डोईवाला',
    distanceKm: 7,
    machine: 'Swaraj 55 HP + सुपर सीडर',
    jobs: 94,
    perAcre: 980,
    transport: 600,
    operatorIncluded: true,
    fuelIncluded: false,
    ops: ['tillage', 'sowing', 'harvest', 'thresh', 'baling'],
  },
  {
    id: 'v3',
    name: 'हरि फार्म मशीनरी',
    village: 'विकासनगर',
    distanceKm: 11,
    machine: 'John Deere 50 HP + हैप्पी सीडर',
    jobs: 61,
    perAcre: 1050,
    transport: 350,
    operatorIncluded: false,
    fuelIncluded: true,
    ops: ['tillage', 'sowing', 'spray', 'irrigation'],
  },
  {
    id: 'v4',
    name: 'उत्तराखंड यंत्र सेवा',
    village: 'सहसपुर',
    distanceKm: 16,
    machine: 'Sonalika 42 HP + कल्टीवेटर',
    jobs: 37,
    perAcre: 820,
    transport: 900,
    operatorIncluded: true,
    fuelIncluded: true,
    ops: ['tillage', 'sowing', 'spray', 'harvest', 'thresh', 'transport', 'baling', 'irrigation'],
  },
];

export interface QuoteLine {
  hi: string;
  en: string;
  detail: string;
  amount: number;
}

export interface Quote {
  vendor: Vendor;
  acres: number;
  lines: QuoteLine[];
  total: number;
  perAcre: number;
}

const OPERATOR_FEE_PER_ACRE = 260;
const DIESEL_PER_ACRE = 340;

/**
 * Price is arithmetic over the vendor's rate card — never a model estimate.
 * This mirrors what the server must do in Section 19.4.
 */
export function buildQuote(vendor: Vendor, acres: number): Quote {
  const area = Math.max(acres, 0.5);
  const lines: QuoteLine[] = [
    {
      hi: 'मशीन',
      en: 'Machine',
      detail: `${area} एकड़ × ₹${vendor.perAcre.toLocaleString('en-IN')}`,
      amount: Math.round(area * vendor.perAcre),
    },
  ];

  if (!vendor.operatorIncluded) {
    lines.push({
      hi: 'ऑपरेटर',
      en: 'Operator',
      detail: `${area} एकड़ × ₹${OPERATOR_FEE_PER_ACRE}`,
      amount: Math.round(area * OPERATOR_FEE_PER_ACRE),
    });
  }

  if (!vendor.fuelIncluded) {
    lines.push({
      hi: 'डीज़ल',
      en: 'Diesel',
      detail: `${area} एकड़ × ₹${DIESEL_PER_ACRE}`,
      amount: Math.round(area * DIESEL_PER_ACRE),
    });
  }

  lines.push({
    hi: 'ढुलाई',
    en: 'Transport',
    detail: `${vendor.distanceKm} किमी`,
    amount: vendor.transport,
  });

  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  return { vendor, acres: area, lines, total, perAcre: Math.round(total / area) };
}

export function quotesFor(operationId: string | null, acres: number): Quote[] {
  return VENDORS.filter((v) => (operationId ? v.ops.includes(operationId as OperationId) : true))
    .map((v) => buildQuote(v, acres))
    .sort((a, b) => a.total - b.total);
}

export function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}
