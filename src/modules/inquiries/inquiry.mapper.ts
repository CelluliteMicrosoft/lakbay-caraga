import { InquiryStatus, InquiryTopic, Prisma } from '@prisma/client';
import { formatDateOnly } from '../../common/utils/dates';

/** Public topic labels (the Nuxt contact form values plus the original midterm topics). */
export enum InquiryTopicLabel {
  TRIP_PLANNING = 'Trip planning',
  GROUP_RATES = 'Group rates',
  ACCESSIBILITY = 'Accessibility',
  GENERAL_INQUIRY = 'General inquiry',
  FEES = 'Fees',
  HOURS = 'Hours',
  TRANSPORT = 'Transport',
  GUIDE = 'Guide',
  OTHER = 'Other',
}

/** Public status labels. The database enum values are open / answered / closed. */
export enum InquiryStatusLabel {
  PENDING = 'Pending',
  ANSWERED = 'Answered',
  CLOSED = 'Closed',
}

const TOPIC_TO_PRISMA: Record<InquiryTopicLabel, InquiryTopic> = {
  [InquiryTopicLabel.TRIP_PLANNING]: InquiryTopic.TripPlanning,
  [InquiryTopicLabel.GROUP_RATES]: InquiryTopic.GroupRates,
  [InquiryTopicLabel.ACCESSIBILITY]: InquiryTopic.Accessibility,
  [InquiryTopicLabel.GENERAL_INQUIRY]: InquiryTopic.GeneralInquiry,
  [InquiryTopicLabel.FEES]: InquiryTopic.Fees,
  [InquiryTopicLabel.HOURS]: InquiryTopic.Hours,
  [InquiryTopicLabel.TRANSPORT]: InquiryTopic.Transport,
  [InquiryTopicLabel.GUIDE]: InquiryTopic.Guide,
  [InquiryTopicLabel.OTHER]: InquiryTopic.Other,
};

const TOPIC_FROM_PRISMA: Record<InquiryTopic, InquiryTopicLabel> = {
  [InquiryTopic.TripPlanning]: InquiryTopicLabel.TRIP_PLANNING,
  [InquiryTopic.GroupRates]: InquiryTopicLabel.GROUP_RATES,
  [InquiryTopic.Accessibility]: InquiryTopicLabel.ACCESSIBILITY,
  [InquiryTopic.GeneralInquiry]: InquiryTopicLabel.GENERAL_INQUIRY,
  [InquiryTopic.Fees]: InquiryTopicLabel.FEES,
  [InquiryTopic.Hours]: InquiryTopicLabel.HOURS,
  [InquiryTopic.Transport]: InquiryTopicLabel.TRANSPORT,
  [InquiryTopic.Guide]: InquiryTopicLabel.GUIDE,
  [InquiryTopic.Other]: InquiryTopicLabel.OTHER,
};

const STATUS_TO_PRISMA: Record<InquiryStatusLabel, InquiryStatus> = {
  [InquiryStatusLabel.PENDING]: InquiryStatus.open,
  [InquiryStatusLabel.ANSWERED]: InquiryStatus.answered,
  [InquiryStatusLabel.CLOSED]: InquiryStatus.closed,
};

const STATUS_FROM_PRISMA: Record<InquiryStatus, InquiryStatusLabel> = {
  [InquiryStatus.open]: InquiryStatusLabel.PENDING,
  [InquiryStatus.answered]: InquiryStatusLabel.ANSWERED,
  [InquiryStatus.closed]: InquiryStatusLabel.CLOSED,
};

export const toPrismaTopic = (label: InquiryTopicLabel): InquiryTopic => TOPIC_TO_PRISMA[label];
export const toPrismaStatus = (label: InquiryStatusLabel): InquiryStatus => STATUS_TO_PRISMA[label];
export const fromPrismaStatus = (status: InquiryStatus): InquiryStatusLabel => STATUS_FROM_PRISMA[status];

export const INQUIRY_INCLUDE = {
  destination: { select: { destinationId: true, slug: true, name: true } },
  respondedBy: { select: { userId: true, name: true } },
} satisfies Prisma.InquiryInclude;

export type InquiryRow = Prisma.InquiryGetPayload<{ include: typeof INQUIRY_INCLUDE }>;

/**
 * 'staff'     -> everything, including the linked account id and which staff member replied.
 * 'owner'     -> the sender's own view (no staff identity, no account id).
 * 'submitter' -> same as owner; returned right after a (possibly anonymous) submission.
 */
export function toInquiryResponse(row: InquiryRow, view: 'staff' | 'owner' | 'submitter') {
  const base = {
    id: row.inquiryId,
    senderName: row.name,
    senderEmail: row.email,
    destinationId: row.destinationId,
    destination: row.destination
      ? { id: row.destination.destinationId, slug: row.destination.slug, name: row.destination.name }
      : null,
    topic: TOPIC_FROM_PRISMA[row.topic],
    visitDate: row.visitDate ? formatDateOnly(row.visitDate) : null,
    message: row.message,
    status: STATUS_FROM_PRISMA[row.status],
    replyMessage: row.response,
    respondedAt: row.respondedAt,
    createdAt: row.createdAt,
  };

  if (view !== 'staff') return base;
  return {
    ...base,
    userId: row.userId,
    responder: row.respondedBy ? { id: row.respondedBy.userId, name: row.respondedBy.name } : null,
  };
}
