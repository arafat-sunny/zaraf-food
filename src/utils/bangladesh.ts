import type { ShippingZone } from '../types/ecommerce';

export const BOOTSTRAP_ADMIN_EMAILS = [
  'arafatsunnythree@gmail.com',
  'aliasraf0162@gmail.com',
];

export const BD_DIVISIONS: Record<string, string[]> = {
  Dhaka: [
    'Dhaka',
    'Gazipur',
    'Narayanganj',
    'Tangail',
    'Narsingdi',
    'Manikganj',
    'Munshiganj',
    'Kishoreganj',
    'Faridpur',
    'Gopalganj',
    'Madaripur',
    'Rajbari',
    'Shariatpur',
  ],
  Chattogram: [
    'Chattogram',
    "Cox's Bazar",
    'Cumilla',
    'Brahmanbaria',
    'Chandpur',
    'Noakhali',
    'Feni',
    'Lakshmipur',
    'Rangamati',
    'Bandarban',
    'Khagrachhari',
  ],
  Rajshahi: [
    'Rajshahi',
    'Bogura',
    'Pabna',
    'Sirajganj',
    'Natore',
    'Naogaon',
    'Chapainawabganj',
    'Joypurhat',
  ],
  Khulna: [
    'Khulna',
    'Jashore',
    'Satkhira',
    'Bagerhat',
    'Kushtia',
    'Jhenaidah',
    'Chuadanga',
    'Meherpur',
    'Magura',
    'Narail',
  ],
  Sylhet: ['Sylhet', 'Moulvibazar', 'Habiganj', 'Sunamganj'],
  Rangpur: [
    'Rangpur',
    'Dinajpur',
    'Gaibandha',
    'Kurigram',
    'Lalmonirhat',
    'Nilphamari',
    'Panchagarh',
    'Thakurgaon',
  ],
  Barishal: ['Barishal', 'Patuakhali', 'Bhola', 'Pirojpur', 'Jhalokathi', 'Barguna'],
  Mymensingh: ['Mymensingh', 'Jamalpur', 'Netrokona', 'Sherpur'],
};

export const DHAKA_UPAZILAS = [
  'Savar',
  'Dhamrai',
  'Keraniganj',
  'Dohar',
  'Nawabganj',
  'Dhanmondi',
  'Gulshan',
  'Banani',
  'Mirpur',
  'Uttara',
  'Mohammadpur',
  'Motijheel',
  'Badda',
  'Bashundhara',
  'Khilgaon',
  'Jatrabari',
  'Tejgaon',
];

export function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[\s\-()]/g, '');
  if (digits.startsWith('+880')) return digits;
  if (digits.startsWith('880')) return `+${digits}`;
  if (digits.startsWith('01') && digits.length === 11) return `+88${digits}`;
  return digits;
}

export function isValidBdPhone(raw: string): boolean {
  const normalized = normalizeBdPhone(raw);
  return /^\+8801[3-9]\d{8}$/.test(normalized);
}

export function formatLocalBdPhone(raw: string): string {
  const norm = normalizeBdPhone(raw);
  if (/^\+8801[3-9]\d{8}$/.test(norm)) {
    const local = `0${norm.slice(4)}`;
    return `${local.slice(0, 5)}-${local.slice(5)}`;
  }
  return raw;
}

export function formatBDT(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳${new Intl.NumberFormat('en-BD', {
    maximumFractionDigits: 0,
  }).format(Math.round(safe))}`;
}

export function formatDhakaDateTime(value: unknown): string {
  try {
    let date: Date;
    if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      date = (value as { toDate: () => Date }).toDate();
    } else if (typeof value === 'string' || typeof value === 'number') {
      date = new Date(value);
    } else if (value instanceof Date) {
      date = value;
    } else {
      return '—';
    }
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return '—';
  }
}

export function getSimpleDeliveryCharge(
  areaType: 'inside_dhaka' | 'outside_dhaka',
  zones: ShippingZone[]
): { charge: number; label: string; estimatedDays: string } {
  const insideZone = zones.find((z) => z.active && z.code === 'inside_dhaka');
  const outsideZone = zones.find(
    (z) => z.active && z.code === 'outside_dhaka' && z.name.includes('ঢাকা সিটির বাইরে')
  );
  if (areaType === 'inside_dhaka') {
    return {
      charge: insideZone ? insideZone.baseCharge : 60,
      label: 'ঢাকা সিটির ভেতরে',
      estimatedDays: insideZone?.estimatedDays || '১–২ দিন',
    };
  }
  return {
    charge: outsideZone ? outsideZone.baseCharge : 120,
    label: 'ঢাকা সিটির বাইরে (সারা বাংলাদেশ)',
    estimatedDays: outsideZone?.estimatedDays || '২–৪ দিন',
  };
}

export function calculateDeliveryCharge(params: {
  district: string;
  upazila: string;
  subtotal: number;
  totalWeightGrams: number;
  zones: ShippingZone[];
}): { charge: number; zone: ShippingZone | null; codAvailable: boolean; freeShippingApplied: boolean } {
  const { district, upazila, subtotal, totalWeightGrams, zones } = params;
  const activeZones = zones.filter((z) => z.active);
  const dLower = district.trim().toLowerCase();
  const uLower = upazila.trim().toLowerCase();

  let matched =
    activeZones.find((z) => z.code === 'inside_dhaka' && (dLower === 'dhaka' || dLower.includes('ঢাকা'))) ||
    activeZones.find((z) => z.code === 'savar' && uLower === 'savar' && dLower === 'dhaka') ||
    activeZones.find(
      (z) =>
        z.code !== 'outside_dhaka' &&
        z.districts.some((d) => d.toLowerCase() === dLower)
    ) ||
    activeZones.find((z) => z.code === 'outside_dhaka') ||
    activeZones[0] ||
    null;

  if (!matched) {
    const isDhaka = dLower === 'dhaka' || dLower.includes('ঢাকা');
    return { charge: isDhaka ? 60 : 120, zone: null, codAvailable: true, freeShippingApplied: false };
  }

  if (matched.freeShippingThreshold && matched.freeShippingThreshold > 0 && subtotal >= matched.freeShippingThreshold) {
    return { charge: 0, zone: matched, codAvailable: matched.codAvailable, freeShippingApplied: true };
  }

  const extraKg = Math.max(0, Math.ceil(totalWeightGrams / 1000) - 1);
  const perKg = matched.perKgCharge || 0;
  const charge = matched.baseCharge + extraKg * perKg;

  return {
    charge,
    zone: matched,
    codAvailable: matched.codAvailable,
    freeShippingApplied: false,
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}
