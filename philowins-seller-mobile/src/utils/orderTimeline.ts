import type { OrderLineItem } from '../types/api.types';
import type { StatusTone } from '../ui/motion';
import type { TimelineStep } from '../ui/Timeline';

const hasValue = (v?: string | null) => {
  if (!v) return false;
  const s = String(v).trim().toLowerCase();
  return (
    s.length > 0 &&
    s !== 'null' &&
    s !== 'pending' &&
    s !== 'none' &&
    s !== 'na' &&
    s !== 'n/a' &&
    s !== 'no' &&
    s !== 'false' &&
    s !== '0'
  );
};

function isPositivePacked(packingStatus?: string | null, packingDate?: string | null): boolean {
  if (hasValue(packingDate)) return true;
  if (!packingStatus) return false;
  const lower = String(packingStatus).trim().toLowerCase();
  return lower === 'packed' || lower === 'yes' || (lower.includes('pack') && !lower.includes('not'));
}

function isCodPaymentMode(paymentMode?: string | null): boolean {
  const mode = String(paymentMode || '').trim().toLowerCase();
  return (
    mode === 'cash' ||
    mode === 'cod' ||
    mode === 'cash on delivery' ||
    mode === 'cashondelivery' ||
    mode === 'cash_on_delivery'
  );
}

export function buildOrderTimeline(o: OrderLineItem): TimelineStep[] {
  const pay = (o.paymentStatus || '').toUpperCase();
  const paid = pay === 'PAID' || pay === 'SUCCESS' || pay === 'CONFIRMED';
  const payFailed = pay.includes('FAIL') || pay.includes('CANCEL');
  const isCod = isCodPaymentMode(o.paymentMode);
  const verified = hasValue(o.orderVerification);
  const packed = isPositivePacked(o.packingStatus, o.packingDate);
  const sent = hasValue(o.orderSendDate);

  const raw: Array<{
    key: string;
    title: string;
    subtitle?: string;
    timestamp?: string | null;
    done: boolean;
    failed?: boolean;
  }> = [
    {
      key: 'placed',
      title: 'Order Placed',
      subtitle: `Order #${o.orderId} · Qty ${o.quantity}`,
      timestamp: o.createdOn,
      done: true,
    },
    {
      key: 'payment',
      title: payFailed
        ? 'Payment Failed'
        : isCod
          ? 'Cash on Delivery (COD)'
          : paid
            ? 'Payment Confirmed'
            : 'Payment Pending',
      subtitle: isCod
        ? paid
          ? 'COD Order (Collect on delivery)'
          : 'COD Pending Confirmation'
        : `${o.paymentMode || ''} (${o.paymentStatus || 'Pending'})`.trim(),
      done: paid || isCod,
      failed: payFailed,
    },
    {
      key: 'verified',
      title: 'Order Verification',
      subtitle: verified ? String(o.orderVerification) : 'Awaiting verification',
      done: verified || packed || sent,
    },
    {
      key: 'packed',
      title: 'Packed',
      subtitle: packed ? o.packingStatus || 'Packed' : 'Not packed yet',
      timestamp: o.packingDate,
      done: packed,
    },
    {
      key: 'dispatched',
      title: 'Dispatched',
      subtitle: sent ? `Dispatched to ${o.deliveryAddress?.city || 'customer'}` : 'Not dispatched yet',
      timestamp: o.orderSendDate,
      done: sent,
    },
  ];

  let assignedCurrent = false;
  return raw.map((s) => {
    let status: TimelineStep['status'];
    if (s.failed) status = 'failed';
    else if (s.done) status = 'done';
    else if (!assignedCurrent && !payFailed) {
      status = 'current';
      assignedCurrent = true;
    } else {
      status = 'upcoming';
    }
    return {
      key: s.key,
      title: s.title,
      subtitle: s.subtitle,
      timestamp: s.timestamp,
      status,
    };
  });
}

export function getOrderStatusChip(o: OrderLineItem): { tone: StatusTone; label: string } {
  const pay = (o.paymentStatus || '').toUpperCase();
  if (pay.includes('FAIL') || pay.includes('CANCEL')) return { tone: 'danger', label: 'Payment Issue' };
  if (hasValue(o.orderSendDate)) return { tone: 'success', label: 'Dispatched' };
  if (isPositivePacked(o.packingStatus, o.packingDate)) {
    return { tone: 'info', label: 'Packed' };
  }
  if (isCodPaymentMode(o.paymentMode)) {
    return { tone: 'amber', label: pay === 'PAID' || pay === 'CONFIRMED' ? 'COD' : 'COD Pending Pack' };
  }
  if (pay === 'PAID' || pay === 'SUCCESS' || pay === 'CONFIRMED') {
    return { tone: 'amber', label: 'Paid' };
  }
  return { tone: 'warning', label: o.paymentStatus || 'Pending' };
}
