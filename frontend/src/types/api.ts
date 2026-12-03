export interface ActiveReservationSummary {
  reservation_id: number;
  recipient_organization_id: number;
  reserved_portions: number;
  scheduled_pickup_at?: string | null;
  is_confirmed?: boolean;
  confirmed_at?: string | null;
  reserved_at: string;
}

export interface FoodListing {
  listing_id: number;
  donor_organization_id: number;
  created_by_user_id: number;
  title: string;
  description: string | null;
  food_category: string;
  portion_count: number;
  available_portions: number;
  reserved_portions: number;
  completed_portions: number;
  pickup_location: string;
  pickup_deadline: string;
  status: "OPEN" | "RESERVED" | "COMPLETED" | "EXPIRED" | "CANCELLED";
  created_at: string;
  updated_at: string;
  active_reservations?: ActiveReservationSummary[];
}

export interface Reservation {
  reservation_id: number;
  listing_id: number;
  recipient_organization_id: number;
  reserved_by_user_id: number;
  reserved_portions: number;
  scheduled_pickup_at?: string | null;
  status: "RESERVED" | "COMPLETED" | "CANCELLED" | "NO_SHOW";
  is_confirmed?: boolean;
  confirmed_at?: string | null;
  reserved_at: string;
  completed_at: string | null;
  cancelled_at: string | null;
  no_show_at?: string | null;
}

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  page_size: number;
  total_records: number;
}