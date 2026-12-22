import type { OrderLineItem } from '../types/api.types';
import type { StatusTone } from '../ui/motion';
import type { TimelineStep } from '../ui/Timeline';

function hasRealValue(val?: string | null): boolean {
  if (!val) return false;
  const normalized = String(val).trim().toLowerCase();
  return (
    normalized.length > 0 &&
    normalized !== 'null' &&
    normalized !== 'n/a' &&
    normalized !== 'na' &&
    normalized !== 'none' &&
    normalized !== 'pending' &&
    normalized !== 'no' &&
    normalized !== 'false' &&
    normalized !== '0'
  );
}

function isPositivePacked(packingStatus?: string | null, packingDate?: string | null): boolean {
  if (hasRealValue(packingDate)) return true;
  if (!packingStatus) return false;
  const lower = String(packingStatus).trim().toLowerCase();
  if (lower.includes('not') || lower.includes('un') || lower.includes('pending')) return false;
  return (
    lower.includes('pack') ||
    lower.includes('ready') ||
    lower.includes('yes') ||
    lower.includes('done') ||
    lower.includes('complete')
  );
}

function isFailedText(val?: string | null): boolean {
  if (!val) return false;
  const lower = String(val).trim().toLowerCase();
  return (
    lower.includes('fail') ||
    lower.includes('cancel') ||
    lower.includes('reject') ||
    lower.includes('declin')
  );
}

function isPaidStatus(paymentStatus?: string | null): boolean {
  if (!paymentStatus) return false;
  const lower = String(paymentStatus).trim().toLowerCase();
  return (
    lower.includes('paid') ||
    lower.includes('success') ||
    lower.includes('confirm') ||
    lower.includes('complete')
  );
}

export function buildOrderTimeline(order: OrderLineItem): {
  steps: TimelineStep[];
  statusLabel: string;
  statusTone: StatusTone;
} {
  const paymentFailed = isFailedText(order.paymentStatus);
  const verificationFailed = isFailedText(order.orderVerification);
  const paid = isPaidStatus(order.paymentStatus);
  const isCod = (order.paymentMode || '').trim().toLowerCase() === 'cash';

  const packed = isPositivePacked(order.packingStatus, order.packingDate);
  const dispatched = hasRealValue(order.orderSendDate);
  const verified =
    !verificationFailed &&
    (hasRealValue(order.orderVerification) || packed || dispatched);

  const steps: TimelineStep[] = [
    {
      key: 'placed',
      title: 'Order Placed',
      subtitle: `Order #${order.orderId} · Qty ${order.quantity}`,
      timestamp: order.createdOn,
      status: 'done',
      icon: 'bag-check-outline',
    },
    {
      key: 'payment',
      title: paymentFailed ? 'Payment Issue' : paid ? 'Payment Confirmed' : isCod ? 'Cash on Delivery' : 'Payment Pending',
      subtitle: `${order.paymentMode || 'Standard'} (${order.paymentStatus || 'Pending'})`,
      status: paymentFailed ? 'failed' : paid || isCod ? 'done' : 'current',
      icon: paymentFailed ? 'alert-circle-outline' : 'card-outline',
    },
    {
      key: 'verified',
      title: verificationFailed ? 'Verification Issue' : 'Order Verification',
      subtitle: hasRealValue(order.orderVerification)
        ? String(order.orderVerification)
        : verified
        ? 'Verified by seller'
        : 'Awaiting seller confirmation',
      status: verificationFailed
        ? 'failed'
        : verified
        ? 'done'
        : paymentFailed
        ? 'upcoming'
        : paid || isCod
        ? 'current'
        : 'upcoming',
      icon: 'shield-checkmark-outline',
    },
    {
      key: 'packed',
      title: 'Packed & Ready',
      subtitle: hasRealValue(order.packingStatus)
        ? String(order.packingStatus)
        : packed
        ? 'Item packed for dispatch'
        : 'Waiting for seller packing',
      timestamp: order.packingDate,
      status: packed
        ? 'done'
        : verificationFailed || paymentFailed
        ? 'upcoming'
        : verified
        ? 'current'
        : 'upcoming',
      icon: 'cube-outline',
    },
    {
      key: 'dispatched',
      title: 'Dispatched',
      subtitle: dispatched
        ? `Sent toward ${order.deliveryAddress?.city || 'delivery address'}`
        : 'Shipment date will appear once dispatched',
      timestamp: order.orderSendDate,
      status: dispatched
        ? 'done'
        : packed
        ? 'current'
        : 'upcoming',
      icon: 'car-outline',
    },
  ];

  let statusLabel = order.paymentStatus || 'Placed';
  let statusTone: StatusTone = 'neutral';

  if (verificationFailed || paymentFailed) {
    statusLabel = verificationFailed ? 'Attention Needed' : 'Payment Issue';
    statusTone = 'danger';
  } else if (dispatched) {
    statusLabel = 'Dispatched';
    statusTone = 'success';
  } else if (packed) {
    statusLabel = 'Packed';
    statusTone = 'info';
  } else if (verified) {
    statusLabel = 'Verified';
    statusTone = 'info';
  } else if (paid) {
    statusLabel = 'Confirmed';
    statusTone = 'amber';
  } else if (isCod) {
    statusLabel = 'COD Placed';
    statusTone = 'amber';
  } else {
    statusLabel = order.paymentStatus || 'Pending';
    statusTone = 'warning';
  }

  return { steps, statusLabel, statusTone };
}
