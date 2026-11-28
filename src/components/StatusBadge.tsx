import type { Booking, BookingStatus, MachineryStatus, PaymentStatus } from '../types';
import { bookingStatusMeta, machineryStatusMeta, paymentMeta } from '../features/shared/statusMeta';
import { useApp } from '../state/AppContext';
import { Badge } from './ui';

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const { t } = useApp();
  const meta = bookingStatusMeta[status];
  return (
    <Badge className={meta.className}>
      {t(`status.booking.${status}`) || meta.label}
    </Badge>
  );
}

export function MachineryStatusBadge({ status }: { status: MachineryStatus }) {
  const { t } = useApp();
  const meta = machineryStatusMeta[status];
  return <Badge className={meta.className}>{t(`status.machine.${status}`) || meta.label}</Badge>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const { t } = useApp();
  const meta = paymentMeta[status];
  return <Badge className={meta.className}>{t(`form.payment.${status}`) || meta.label}</Badge>;
}

export function ProvisionalBadge({ booking }: { booking: Booking }) {
  const { t } = useApp();
  if (!booking.provisional) return null;
  return (
    <Badge className="border-[#D5A34A] bg-[#FFFBEE] text-[#8a5400]" >
      {t('bookings.provisional')}
    </Badge>
  );
}
