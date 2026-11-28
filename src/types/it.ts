export type TicketCategory =
  | 'Hardware'
  | 'Software'
  | 'Network'
  | 'Email'
  | 'Account Access'
  | 'Other';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TicketStatus =
  | 'Open'
  | 'Assigned'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export interface TicketComment {
  id: string;
  author_user_id: string;
  author_name: string;
  author_role: string;
  comment: string;
  created_at: string;
}

export interface ItTicket {
  id: string;
  organization_id: string;
  ticket_code: string;
  title: string;
  category: TicketCategory;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_by_user_id: string;
  created_by_name: string;
  created_by_email: string;
  assigned_to_user_id?: string | null;
  assigned_to_name?: string | null;
  attachment_file_name?: string | null;
  resolution_notes?: string | null;
  reopen_reason?: string | null;
  comments: TicketComment[];
  created_at: string;
  updated_at: string;
  resolved_at?: string | null;
  closed_at?: string | null;
}
