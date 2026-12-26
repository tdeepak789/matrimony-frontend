import { TicketCategory } from '../../api/models/ticket-category';
import { TicketStatus } from '../../api/models/ticket-status';

export const CATEGORY_LABELS: Record<TicketCategory, string> = {
  PhoneChange: 'Change my mobile number',
  DobChange: 'Correct my date of birth',
  Account: 'Account or profile problem',
  ReportProblem: 'Report a problem',
  Other: 'Something else',
};

export const CATEGORY_OPTIONS = Object.keys(CATEGORY_LABELS) as TicketCategory[];

export const STATUS_LABELS: Record<TicketStatus, string> = {
  Open: 'Open',
  WaitingOnMember: 'Waiting for you',
  Resolved: 'Resolved',
  Closed: 'Closed',
};
