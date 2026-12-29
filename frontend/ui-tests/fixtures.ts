import type { FoodListing, PaginatedResponse, Reservation, UserProfile } from "../src/types/api";

export function profile(role: UserProfile["role"]): UserProfile {
  return {
    user_id: 1,
    full_name: "Test User",
    email: "user@example.test",
    role,
    is_active: true,
    organization_id: 1,
    organization_name: "Test Organization",
    organization_type: role === "ADMIN" ? null : role,
    verification_status: role === "ADMIN" ? null : "APPROVED",
  };
}

export function listing(
  listingId: number,
  title: string,
  foodCategory: string,
  pickupLocation: string
): FoodListing {
  return {
    listing_id: listingId,
    donor_organization_id: 2,
    created_by_user_id: 2,
    title,
    description: null,
    food_category: foodCategory,
    portion_count: 5,
    available_portions: 3,
    reserved_portions: 1,
    completed_portions: 1,
    pickup_location: pickupLocation,
    pickup_deadline: "2030-01-02T10:00:00Z",
    status: "OPEN",
    created_at: "2026-01-01T10:00:00Z",
    updated_at: "2026-01-01T10:00:00Z",
  };
}

export function reservation(
  reservationId: number,
  listingId: number,
  status: Reservation["status"]
): Reservation {
  return {
    reservation_id: reservationId,
    listing_id: listingId,
    recipient_organization_id: 1,
    reserved_by_user_id: 1,
    reserved_portions: 1,
    scheduled_pickup_at: null,
    status,
    is_confirmed: false,
    reserved_at: "2026-01-01T10:00:00Z",
    completed_at: null,
    cancelled_at: null,
  };
}

export function page<T>(data: T[]): PaginatedResponse<T> {
  return { data, page: 1, page_size: 100, total_records: data.length };
}
