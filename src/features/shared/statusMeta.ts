import type { BookingStatus, MachineryStatus } from '../../types';

type Badge = { label: string; className: string };

export const bookingStatusMeta: Record<BookingStatus, Badge> = {
  new: { label: 'New Request', className: 'bg-[#EAF1FB] text-navy border-[#B8CBE4]' },
  awaiting_confirmation: {
    label: 'Awaiting Confirmation',
    className: 'bg-[#FFF4E0] text-[#8a5400] border-[#F0CE93]',
  },
  confirmed: { label: 'Confirmed', className: 'bg-[#E8F2EA] text-green border-[#B3D3BD]' },
  scheduled: { label: 'Scheduled', className: 'bg-[#EDEFFA] text-[#3A4A9E] border-[#C3C9EE]' },
  dispatched: { label: 'Dispatched', className: 'bg-[#E6F0F7] text-[#14536E] border-[#B5D2E2]' },
  in_progress: { label: 'In Progress', className: 'bg-[#E4F2F4] text-[#0F5C63] border-[#AED7DB]' },
  completed: { label: 'Completed', className: 'bg-[#E8F2EA] text-success border-[#B3D3BD]' },
  returned: { label: 'Returned', className: 'bg-[#EDF1F5] text-slate border-[#CBD5E0]' },
  cancelled: { label: 'Cancelled', className: 'bg-[#FBEAEA] text-danger border-[#EBC1C1]' },
};

export const machineryStatusMeta: Record<MachineryStatus, Badge> = {
  available: { label: 'Available', className: 'bg-[#E8F2EA] text-green border-[#B3D3BD]' },
  reserved: { label: 'Reserved', className: 'bg-[#FFF4E0] text-[#8a5400] border-[#F0CE93]' },
  dispatched: { label: 'Dispatched', className: 'bg-[#E6F0F7] text-[#14536E] border-[#B5D2E2]' },
  in_use: { label: 'In Use', className: 'bg-[#E4F2F4] text-[#0F5C63] border-[#AED7DB]' },
  maintenance: { label: 'Maintenance', className: 'bg-[#FBEAEA] text-danger border-[#EBC1C1]' },
  inactive: { label: 'Inactive', className: 'bg-[#EDF1F5] text-slate border-[#CBD5E0]' },
};

export const sourceMeta: Record<string, { label: string }> = {
  phone: { label: 'Phone call' },
  whatsapp: { label: 'WhatsApp message' },
  walk_in: { label: 'Walk-in visit' },
  referral: { label: 'Direct referral' },
  other: { label: 'Other' },
};

export const paymentMeta: Record<string, Badge> = {
  unpaid: { label: 'Unpaid', className: 'bg-[#FBEAEA] text-danger border-[#EBC1C1]' },
  partial: { label: 'Part paid', className: 'bg-[#FFF4E0] text-[#8a5400] border-[#F0CE93]' },
  paid: { label: 'Paid', className: 'bg-[#E8F2EA] text-success border-[#B3D3BD]' },
};
