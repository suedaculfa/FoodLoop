import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../api/client";
import { PortionStockBar } from "../components/PortionStockBar";
import type {
  FoodListing,
  PaginatedResponse,
  Reservation,
} from "../types/api";
import { FOOD_TYPES } from "../utils/categories";
import { formatEuropeanDateTime, localTimeZoneName } from "../utils/dateFormat";
import { DisputeButton } from "../components/Disputes";
import { Alert, Button, Card, EmptyState, Modal, Select, StatusBadge, TextField } from "../components/ui";

type ReservationFilter = "ALL" | Reservation["status"];
const reservationFilters: { value: ReservationFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "RESERVED", label: "Active" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "NO_SHOW", label: "No-show" },
];

const categoryArtwork = new Map<string, { icon: string; color: string }>([
  ["fast food", { icon: "lunch_dining", color: "#fef6d8" }],
  ["traditional food", { icon: "dinner_dining", color: "#fce8e6" }],
  ["seafood", { icon: "set_meal", color: "#e8f1fc" }],
  ["grill", { icon: "outdoor_grill", color: "#fff0e5" }],
  ["homemade food", { icon: "soup_kitchen", color: "#e6f4ea" }],
  ["street food", { icon: "takeout_dining", color: "#fef6d8" }],
  ["bakery & pastry", { icon: "bakery_dining", color: "#fff0e5" }],
  ["dessert", { icon: "icecream", color: "#fce8e6" }],
  ["meat", { icon: "kebab_dining", color: "#fce8e6" }],
  ["bakery", { icon: "bakery_dining", color: "#fff0e5" }],
  ["produce", { icon: "eco", color: "#e6f4ea" }],
  ["non-perishable", { icon: "inventory_2", color: "#fef6d8" }],
  ["dairy", { icon: "egg_alt", color: "#e8f1fc" }],
  ["prepared meals", { icon: "dinner_dining", color: "#e6f4ea" }],
]);
const fallbackArtwork = { icon: "restaurant", color: "#ebefe5" };

function artworkForCategory(category: string) {
  const parts = category.split(" · ");
  return categoryArtwork.get(parts[parts.length - 1].trim().toLowerCase()) ?? fallbackArtwork;
}

type PenaltyState =
  | { status: "loading" | "unverified" | "clear" }
  | { status: "restricted"; until: string };

function sanitizePortionInput(rawValue: string): string {
  return rawValue.replace(/^0+(?=\d)/, "");
}

function formatPickupLocation(location: string): string {
  return location.replace(/^\s*\/\s*—\s*/, "");
}

function parsePortionCount(rawValue: string): number | null {
  const parsed = Number(rawValue);
  return /^\d+$/.test(rawValue) && Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : null;
}

function ReservationPortionBoxes({
  portions,
  status,
}: {
  portions: number;
  status: Reservation["status"];
}) {
  const safeCount = Math.max(1, portions);
  const color =
    status === "COMPLETED"
      ? "#354739"
      : status === "RESERVED"
        ? "#1558b0"
        : "#11562a";

  const label =
    status === "COMPLETED"
      ? "Picked up (completed)"
      : status === "RESERVED"
        ? "Reserved"
        : "Released to stock";

  return (
    <div style={{ marginTop: 10 }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "0.78rem",
          color: "var(--muted)",
          marginBottom: 6,
        }}
      >
        <span>
          <strong>{safeCount}</strong> portion(s) · {label}
        </span>
      </div>

      <div
        style={{
          height: 12,
          width: "100%",
          borderRadius: 6,
          background: color,
        }}
      />
    </div>
  );
}

function localDateTimeValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const part = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`;
}

function localDateTimeOptions(value: string): Date[] {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return [];
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || localDateTimeValue(date.toISOString()) !== value) return [];
  const offsets = new Set<number>();
  for (let hours = -48; hours <= 48; hours += 6) {
    offsets.add(new Date(date.getTime() + hours * 3600000).getTimezoneOffset());
  }
  return [...offsets]
    .map((offset) => new Date(date.getTime() + (offset - date.getTimezoneOffset()) * 60000))
    .filter((option) => localDateTimeValue(option.toISOString()) === value)
    .sort((a, b) => a.getTime() - b.getTime());
}

function offsetLabel(date: Date): string {
  const minutes = -date.getTimezoneOffset();
  const sign = minutes >= 0 ? "+" : "-";
  const absolute = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(absolute / 60)).padStart(2, "0")}:${String(absolute % 60).padStart(2, "0")}`;
}

export function RecipientDashboard() {
  const [categoryFontLoaded, setCategoryFontLoaded] = useState(false);
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [reservationGuard, setReservationGuard] = useState<Reservation[]>([]);
  const [reservationFilter, setReservationFilter] = useState<ReservationFilter>("ALL");
  const [reservationPage, setReservationPage] = useState(1);
  const [reservationHasMore, setReservationHasMore] = useState(false);
  const [reservationsLoading, setReservationsLoading] = useState(true);
  const [reservationsLoadingMore, setReservationsLoadingMore] = useState(false);
  const [reservationReload, setReservationReload] = useState(0);
  const [reservationListings, setReservationListings] = useState<Map<number, FoodListing>>(new Map());
  const [foodTypeFilter, setFoodTypeFilter] = useState<string>("ALL");
  const [locationSearch, setLocationSearch] = useState<string>("");
  const [debouncedLocation, setDebouncedLocation] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [loadingReservations, setLoadingReservations] = useState(true);
  const [reservationsAvailable, setReservationsAvailable] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reservationError, setReservationError] = useState<string | null>(null);
  const [reservationGuardError, setReservationGuardError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [penalty, setPenalty] = useState<PenaltyState>({ status: "loading" });
  const [penaltyRefresh, setPenaltyRefresh] = useState(0);
  const [dataRefresh, setDataRefresh] = useState(0);
  const [reservationRefresh, setReservationRefresh] = useState(0);
  const requestId = useRef(0);
  const penaltyRequestId = useRef(0);
  const reservationRequestId = useRef(0);
  const pendingEligibilityRequests = useRef(0);
  const reservationListingsRef = useRef(new Map<number, FoodListing>());
  const reservationGuardListingIds = useRef(new Set<number>());
  const visibleReservationListingIds = useRef(new Set<number>());
  const listingDetailRequests = useRef(new Map<number, Promise<FoodListing>>());
  const errorRef = useRef<HTMLDivElement>(null);
  const listingsHeadingRef = useRef<HTMLHeadingElement>(null);
  const reservationsHeadingRef = useRef<HTMLHeadingElement>(null);
  const penaltyAreaRef = useRef<HTMLElement>(null);
  const focusAfterLoad = useRef(false);

  useEffect(() => {
    let active = true;
    if (!document.fonts) {
      console.warn("Material Symbols font loading is unavailable; category icons are hidden.");
      return;
    }
    document.fonts.load('24px "Material Symbols Outlined"')
      .then((fonts) => {
        if (fonts.length === 0) {
          console.warn("Material Symbols font was not found; category icons are hidden.");
        } else if (active) {
          setCategoryFontLoaded(true);
        }
      })
      .catch((error: unknown) => {
        console.warn("Material Symbols font could not load; category icons are hidden.", error);
      });
    return () => { active = false; };
  }, []);

  const [reserveListing, setReserveListing] = useState<FoodListing | null>(null);
  const [reservePortionsInput, setReservePortionsInput] =
    useState<string>("1");
  const [reserveTimeInput, setReserveTimeInput] = useState("");
  const [reserveTimeChoice, setReserveTimeChoice] = useState("");
  const [reservePortionError, setReservePortionError] = useState<string | null>(null);
  const [reserveTimeError, setReserveTimeError] = useState<string | null>(null);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [reserving, setReserving] = useState(false);

  const [editingReservationId, setEditingReservationId] = useState<
    number | null
  >(null);
  const [editPortionsInput, setEditPortionsInput] = useState<string>("1");
  const [editTimeInput, setEditTimeInput] = useState("");
  const [editTimeChoice, setEditTimeChoice] = useState("");
  const [originalEditTime, setOriginalEditTime] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const listingPath = useCallback((requestedPage: number) => {
    const params = new URLSearchParams({ page: String(requestedPage), page_size: "100" });
    if (foodTypeFilter !== "ALL") params.set("category", foodTypeFilter);
    if (debouncedLocation.trim()) params.set("location", debouncedLocation.trim());
    return `/api/v1/listings?${params}`;
  }, [foodTypeFilter, debouncedLocation]);

  const refreshPenalty = useCallback(() => {
    penaltyRequestId.current += 1;
    setPenalty({ status: "loading" });
    setPenaltyRefresh((value) => value + 1);
  }, []);

  const beginEligibilityRequest = useCallback(() => {
    pendingEligibilityRequests.current += 1;
    penaltyRequestId.current += 1;
    setPenalty({ status: "loading" });
  }, []);

  const endEligibilityRequest = useCallback(() => {
    pendingEligibilityRequests.current -= 1;
    if (pendingEligibilityRequests.current === 0) refreshPenalty();
  }, [refreshPenalty]);

  const loadReservationListingDetails = useCallback((rows: Reservation[], isCurrent: () => boolean) => {
    const ids = [...new Set(rows.map((item) => item.listing_id))];
    ids.forEach((id) => {
      if (reservationListingsRef.current.has(id)) return;
      let request = listingDetailRequests.current.get(id);
      if (!request) {
        request = apiRequest<FoodListing>(`/api/v1/listings/${id}`);
        listingDetailRequests.current.set(id, request);
        request.finally(() => {
          if (listingDetailRequests.current.get(id) === request) {
            listingDetailRequests.current.delete(id);
          }
        }).catch(() => {});
      }
      request
        .then((detail) => {
          if (!isCurrent()) return;
          reservationListingsRef.current = new Map(reservationListingsRef.current).set(id, detail);
          setReservationListings(reservationListingsRef.current);
        })
        .catch(() => {});
    });
  }, []);

  const reconcileReservationListingCache = useCallback((source: "guard" | "visible", rows: Reservation[]) => {
    const ids = new Set(rows.map((item) => item.listing_id));
    if (source === "guard") reservationGuardListingIds.current = ids;
    else visibleReservationListingIds.current = ids;
    const retainedIds = new Set([...reservationGuardListingIds.current, ...visibleReservationListingIds.current]);
    reservationListingsRef.current = new Map(
      [...reservationListingsRef.current].filter(([id]) => retainedIds.has(id))
    );
    setReservationListings(reservationListingsRef.current);
  }, []);

  useEffect(() => {
    if (locationSearch === debouncedLocation) return;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setDebouncedLocation(locationSearch);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [locationSearch, debouncedLocation]);

  const loadListings = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setListings([]);
    setPage(1);
    setHasMore(false);
    focusAfterLoad.current = false;
    beginEligibilityRequest();
    try {
      const listingsRes = await apiRequest<PaginatedResponse<FoodListing>>(listingPath(1));
      if (currentRequest !== requestId.current) return;
      setListings(listingsRes.data);
      setPage(listingsRes.page);
      setHasMore(listingsRes.page * listingsRes.page_size < listingsRes.total_records);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
      endEligibilityRequest();
    }
  }, [listingPath, beginEligibilityRequest, endEligibilityRequest]);

  useEffect(() => {
    loadListings();
    return () => { requestId.current += 1; };
  }, [loadListings, dataRefresh]);

  useEffect(() => {
    if (reservationFilter === "ALL") return;
    let active = true;
    beginEligibilityRequest();
    apiRequest<PaginatedResponse<Reservation>>("/api/v1/reservations/me?page=1&page_size=50")
      .then((result) => {
        if (!active) return;
        setReservationGuard(result.data);
        setReservationGuardError(null);
        setReservationsAvailable(true);
        setLoadingReservations(false);
        reconcileReservationListingCache("guard", result.data);
        loadReservationListingDetails(result.data, () => active);
      })
      .catch((err) => {
        if (!active) return;
        setReservationGuardError(err instanceof Error ? err.message : "Failed to verify reservations");
        setReservationsAvailable(false);
        setReservationGuard([]);
        reconcileReservationListingCache("guard", []);
        setLoadingReservations(false);
      })
      .finally(endEligibilityRequest);
    return () => { active = false; };
  }, [dataRefresh, reservationRefresh, reservationFilter, beginEligibilityRequest, endEligibilityRequest, loadReservationListingDetails, reconcileReservationListingCache]);

  useEffect(() => {
    let active = true;
    const currentRequest = ++reservationRequestId.current;
    const params = new URLSearchParams({
      page: "1",
      page_size: "50",
      status: reservationFilter,
    });
    setReservationsLoading(true);
    beginEligibilityRequest();
    apiRequest<PaginatedResponse<Reservation>>(`/api/v1/reservations/me?${params}`)
      .then((result) => {
        if (!active || currentRequest !== reservationRequestId.current) return;
        setReservations(result.data);
        setReservationPage(result.page);
        setReservationHasMore(result.page * result.page_size < result.total_records);
        setReservationError(null);
        reconcileReservationListingCache("visible", result.data);
        if (reservationFilter === "ALL") {
          setReservationGuard(result.data);
          setReservationGuardError(null);
          setReservationsAvailable(true);
          setLoadingReservations(false);
          reconcileReservationListingCache("guard", result.data);
        }
        loadReservationListingDetails(result.data, () => active && currentRequest === reservationRequestId.current);
      })
      .catch((err: unknown) => {
        if (active && currentRequest === reservationRequestId.current) {
          setReservationError(err instanceof Error ? err.message : "Failed to load reservations");
          if (reservationFilter === "ALL") {
            setReservationsAvailable(false);
            setReservationGuard([]);
            reconcileReservationListingCache("visible", []);
            reconcileReservationListingCache("guard", []);
            setLoadingReservations(false);
          }
        }
      })
      .finally(() => {
        if (currentRequest === reservationRequestId.current) setReservationsLoading(false);
        endEligibilityRequest();
      });
    return () => {
      active = false;
      reservationRequestId.current += 1;
    };
  }, [reservationFilter, dataRefresh, reservationReload, reservationRefresh, beginEligibilityRequest, endEligibilityRequest, loadReservationListingDetails, reconcileReservationListingCache]);

  useEffect(() => {
    const updated = new Map(reservationListingsRef.current);
    let changed = false;
    for (const item of listings) {
      const cached = updated.get(item.listing_id);
      if (cached && item.updated_at >= cached.updated_at && item.title !== cached.title) {
        updated.set(item.listing_id, item);
        changed = true;
      }
    }
    if (changed) {
      reservationListingsRef.current = updated;
      setReservationListings(updated);
    }
  }, [listings]);

  useEffect(() => {
    if (pendingEligibilityRequests.current > 0) return;
    const currentRequest = ++penaltyRequestId.current;
    apiRequest<{ blocked_until: string | null }>("/api/v1/reservations/me/penalty")
      .then((result) => {
        if (currentRequest !== penaltyRequestId.current) return;
        if (result.blocked_until === null) {
          setPenalty({ status: "clear" });
        } else if (typeof result.blocked_until === "string" && !Number.isNaN(Date.parse(result.blocked_until))) {
          setPenalty({ status: "restricted", until: result.blocked_until });
        } else {
          setPenalty({ status: "unverified" });
        }
      })
      .catch(() => {
        if (currentRequest === penaltyRequestId.current) setPenalty({ status: "unverified" });
      });
    return () => { penaltyRequestId.current += 1; };
  }, [penaltyRefresh]);

  useEffect(() => {
    if (error || reservationError || reservationGuardError) errorRef.current?.focus();
  }, [error, reservationError, reservationGuardError]);

  const refreshData = () => {
    reservationRequestId.current += 1;
    setReservationsLoading(true);
    setReservationsLoadingMore(false);
    setReservationError(null);
    setLoadingReservations(true);
    setReservationGuardError(null);
    setDataRefresh((value) => value + 1);
  };

  const changeReservationFilter = (filter: ReservationFilter) => {
    if (filter === reservationFilter) return;
    reservationRequestId.current += 1;
    setReservationFilter(filter);
    setReservations([]);
    reconcileReservationListingCache("visible", []);
    setReservationPage(1);
    setReservationHasMore(false);
    setReservationsLoading(true);
    setReservationsLoadingMore(false);
    setReservationError(null);
  };

  const loadMoreReservations = async () => {
    if (reservationsLoadingMore || !reservationHasMore) return;
    const currentRequest = reservationRequestId.current;
    const params = new URLSearchParams({
      page: String(reservationPage + 1),
      page_size: "50",
      status: reservationFilter,
    });
    setReservationsLoadingMore(true);
    setReservationError(null);
    beginEligibilityRequest();
    try {
      const result = await apiRequest<PaginatedResponse<Reservation>>(`/api/v1/reservations/me?${params}`);
      if (currentRequest !== reservationRequestId.current) return;
      setReservations((existing) => [...existing, ...result.data]);
      reconcileReservationListingCache("visible", [...reservations, ...result.data]);
      setReservationPage(result.page);
      const more = result.page * result.page_size < result.total_records;
      setReservationHasMore(more);
      loadReservationListingDetails(result.data, () => currentRequest === reservationRequestId.current);
      if (!more) reservationsHeadingRef.current?.focus();
    } catch (err) {
      if (currentRequest === reservationRequestId.current) {
        setReservationError(err instanceof Error ? err.message : "Failed to load more reservations");
      }
    } finally {
      if (currentRequest === reservationRequestId.current) setReservationsLoadingMore(false);
      endEligibilityRequest();
    }
  };

  const retryReservations = () => {
    reservationRequestId.current += 1;
    setReservationsLoading(true);
    setReservationError(null);
    setReservationGuardError(null);
    setLoadingReservations(true);
    setReservationReload((value) => value + 1);
    setReservationRefresh((value) => value + 1);
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const currentRequest = requestId.current;
    setLoadingMore(true);
    setError(null);
    beginEligibilityRequest();
    try {
      const result = await apiRequest<PaginatedResponse<FoodListing>>(listingPath(page + 1));
      if (currentRequest !== requestId.current) return;
      setListings((existing) => [...existing, ...result.data]);
      setPage(result.page);
      const more = result.page * result.page_size < result.total_records;
      setHasMore(more);
      focusAfterLoad.current = !more;
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err instanceof Error ? err.message : "Failed to load more donations");
      }
    } finally {
      if (currentRequest === requestId.current) setLoadingMore(false);
      endEligibilityRequest();
    }
  };

  useEffect(() => {
    if (!loadingMore && focusAfterLoad.current) {
      focusAfterLoad.current = false;
      listingsHeadingRef.current?.focus();
    }
  }, [loadingMore]);

  const activeReservationsByListing = useMemo(() => {
    const reservationsByListing = new Map<number, Reservation[]>();
    for (const r of reservationGuard) {
      if (r.status === "RESERVED") {
        const reservations = reservationsByListing.get(r.listing_id) ?? [];
        reservations.push(r);
        reservationsByListing.set(r.listing_id, reservations);
      }
    }
    return reservationsByListing;
  }, [reservationGuard]);

  const openReserveBox = (item: FoodListing) => {
    if (penalty.status !== "clear") return;
    setReserveListing(item);
    setReservePortionsInput("1");
    setReserveTimeInput("");
    setReserveTimeChoice("");
    setReservePortionError(null);
    setReserveTimeError(null);
    setReserveError(null);
  };

  const handleReserve = async () => {
    if (penalty.status !== "clear" || !reserveListing) return;
    const portions = parsePortionCount(reservePortionsInput);
    const options = localDateTimeOptions(reserveTimeInput);
    const pickup = options.length === 1 ? options[0] : options.find((option) => option.toISOString() === reserveTimeChoice);
    const deadline = new Date(reserveListing.pickup_deadline);
    const portionError = portions === null
      ? "Enter a positive whole number of portions."
      : portions > reserveListing.available_portions
        ? `Only ${reserveListing.available_portions} portion(s) left.`
        : null;
    let timeError: string | null = null;
    if (options.length > 1 && !pickup) timeError = "Choose which occurrence of this local time to use.";
    else if (!pickup) timeError = "Enter a valid pickup date and time.";
    else if (pickup.getTime() <= Date.now()) timeError = "Pickup time must be in the future.";
    else if (Number.isNaN(deadline.getTime())) timeError = "The listing deadline is invalid.";
    else if (pickup.getTime() > deadline.getTime()) timeError = "Pickup time cannot be after the listing deadline.";
    setReservePortionError(portionError);
    setReserveTimeError(timeError);
    setReserveError(null);
    if (portionError || timeError || portions === null || !pickup) return;
    setReserving(true);
    try {
      beginEligibilityRequest();
      try {
        await apiRequest("/api/v1/reservations", {
          method: "POST",
          body: JSON.stringify({
            listing_id: reserveListing.listing_id,
            reserved_portions: portions,
            scheduled_pickup_at: pickup.toISOString(),
          }),
        });
      } finally {
        endEligibilityRequest();
      }
      setReserveListing(null);
      refreshData();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reserve";
      if (message === "Scheduled pickup time must be in the future" ||
          message === "Scheduled pickup time cannot be later than the listing pickup deadline") {
        setReserveTimeError(message);
      } else if (message.startsWith("Only ") && message.endsWith(" portion(s) remaining in stock")) {
        setReservePortionError(message);
      } else {
        setReserveError(message);
      }
    } finally {
      setReserving(false);
    }
  };

  const startEditingReservation = (resItem: Reservation) => {
    setEditingReservationId(resItem.reservation_id);
    setEditPortionsInput(String(resItem.reserved_portions));
    const value = resItem.scheduled_pickup_at ? localDateTimeValue(resItem.scheduled_pickup_at) : "";
    setEditTimeInput(value);
    setEditTimeChoice("");
    setOriginalEditTime(value);
  };

  const handleSaveReservationEdit = async (reservationId: number) => {
    setError(null);
    setSavingEdit(true);
    try {
      const portions = parsePortionCount(editPortionsInput);
      if (portions === null) throw new Error("Enter a positive whole number of portions.");
      const changedTime = editTimeInput !== originalEditTime || editTimeChoice !== "";
      const options = changedTime ? localDateTimeOptions(editTimeInput) : [];
      const pickup = options.length === 1 ? options[0] : options.find((option) => option.toISOString() === editTimeChoice);
      if (changedTime && options.length > 1 && !pickup) throw new Error("Choose which occurrence of this local time to use.");
      if (changedTime && !pickup) throw new Error("Enter a valid pickup date and time.");
      beginEligibilityRequest();
      try {
        await apiRequest(`/api/v1/reservations/${reservationId}`, {
          method: "PATCH",
          body: JSON.stringify({
            reserved_portions: portions,
            ...(pickup ? { scheduled_pickup_at: pickup.toISOString() } : {}),
          }),
        });
      } finally {
        endEligibilityRequest();
      }
      setEditingReservationId(null);
      refreshData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update reservation"
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelReservation = async (reservationId: number) => {
    setError(null);
    beginEligibilityRequest();
    try {
      await apiRequest(`/api/v1/reservations/${reservationId}/cancel`, {
        method: "POST",
      });
      refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel");
    } finally {
      endEligibilityRequest();
    }
  };

  const visibleListings = useMemo(() => {
    return listings.filter((item) => {
      if ((activeReservationsByListing.get(item.listing_id)?.length ?? 0) > 1) {
        return false;
      }
      if (item.available_portions <= 0) {
        return false;
      }
      return true;
    });
  }, [listings, activeReservationsByListing]);

  const currentPortions = parsePortionCount(reservePortionsInput);
  const reserveTimeOptions = localDateTimeOptions(reserveTimeInput);
  const editTimeOptions = localDateTimeOptions(editTimeInput);

  return (
    <div className="container">
      <h2 style={{ marginTop: 0 }}>Recipient Dashboard</h2>
      {(error || (reservationGuardError && !reservationError)) && (
        <div ref={errorRef} tabIndex={-1}>
          <Alert variant="error">
            {error || reservationGuardError}
            {reservationGuardError && <>{" "}<Button variant="secondary" onClick={retryReservations}>Retry reservations</Button></>}
          </Alert>
        </div>
      )}
      <section id="recipient-disputes" aria-label="Disputes and penalties" ref={penaltyAreaRef} tabIndex={-1}>
        {penalty.status === "loading" && <p role="status">Checking reservation status...</p>}
        {penalty.status === "restricted" && (
          <Alert variant="error">
            3 no-shows in 30 days. You can reserve again after{" "}
            {formatEuropeanDateTime(penalty.until)}.{" "}
            <Button variant="secondary" onClick={() => {
              refreshPenalty();
              penaltyAreaRef.current?.focus();
            }}>Refresh status</Button>
          </Alert>
        )}
        {penalty.status === "unverified" && (
          <Alert variant="warning">
            Your reservation status cannot be verified. Reservations are unavailable until it can be checked.{" "}
            <Button variant="secondary" onClick={() => {
              refreshPenalty();
              penaltyAreaRef.current?.focus();
            }}>Try again</Button>
          </Alert>
        )}
        <p>Dispute actions are shown on eligible reservations below.</p>
      </section>

      <h3 id="available-listings" ref={listingsHeadingRef} tabIndex={-1}>Available Listings</h3>
      <p>Browse available food donations and reserve portions for pickup.</p>
      <Card className="mb-6 grid gap-4 md:grid-cols-[1fr_2fr]">
        <Select
          id="food-type-filter"
          label="Food type"
          value={foodTypeFilter}
          onChange={(e) => {
            requestId.current += 1;
            setFoodTypeFilter(e.target.value);
          }}
        >
          <option value="ALL">All Food Types</option>
          {FOOD_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </Select>
        <TextField
          id="location-filter"
          label="Location"
          type="text"
          placeholder="Search location..."
          value={locationSearch}
          onChange={(e) => {
            setLocationSearch(e.target.value);
          }}
        />
      </Card>

      {loading || loadingReservations || locationSearch !== debouncedLocation ? (
        <p role="status" aria-live="polite" style={{ color: "var(--muted)" }}>Loading donations...</p>
      ) : !reservationsAvailable ? null : visibleListings.length === 0 && !hasMore && !error ? (
        <EmptyState
          title="No available donations match your filters."
          description="Try another category or location."
          action={<Button variant="secondary" onClick={() => {
            requestId.current += 1;
            setFoodTypeFilter("ALL");
            setLocationSearch("");
          }}>Clear filters</Button>}
        />
      ) : (
        <div className="grid">
          {visibleListings.map((item) => (
              <Card key={item.listing_id}>
                <div
                  aria-hidden="true"
                  data-testid="category-artwork"
                  style={{
                    aspectRatio: "16 / 5",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: artworkForCategory(item.food_category).color,
                    borderRadius: "var(--radius-md)",
                    color: "var(--color-primary)",
                    marginBottom: 16,
                  }}
                >
                  {categoryFontLoaded && (
                    <span className="material-symbols-outlined" style={{ fontSize: 48 }}>
                      {artworkForCategory(item.food_category).icon}
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                    #{item.listing_id} · {item.food_category}
                  </span>
                  <StatusBadge status={item.status} />
                </div>

                <h4 style={{ margin: "4px 0 8px" }}>{item.title}</h4>
                {item.description?.trim() && (
                  <p style={{ fontSize: "0.9rem", color: "var(--muted)" }}>
                    {item.description}
                  </p>
                )}

                <PortionStockBar
                  total={item.portion_count}
                  available={item.available_portions}
                  reserved={item.reserved_portions}
                  completed={item.completed_portions}
                  showZeroCounts
                />

                <div style={{ fontSize: "0.85rem", marginTop: 12 }}>
                  <div>
                    <strong>Location:</strong> {formatPickupLocation(item.pickup_location)}
                  </div>
                  <div>
                    <strong>Deadline:</strong>{" "}
                    {formatEuropeanDateTime(item.pickup_deadline)}
                  </div>
                </div>

                <Button
                  style={{ marginTop: 14 }}
                  disabled={penalty.status !== "clear"}
                  onClick={() => {
                    const existingReservation =
                      activeReservationsByListing.get(item.listing_id)?.[0];
                    if (existingReservation) {
                      startEditingReservation(existingReservation);
                    } else {
                      openReserveBox(item);
                    }
                  }}
                >
                  {activeReservationsByListing.has(item.listing_id)
                    ? "Edit Reservation"
                    : "Reserve Portions"}
                </Button>
              </Card>
          ))}
        </div>
      )}
      {!loading && !loadingReservations && reservationsAvailable && locationSearch === debouncedLocation && hasMore && (
        <div className="mt-6 text-center">
          {visibleListings.length === 0 && <p role="status">No available donations on this page. More results may be available.</p>}
          <Button variant="secondary" disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading more..." : "Load more"}
          </Button>
          {loadingMore && <span className="sr-only" role="status">Loading more donations...</span>}
        </div>
      )}

      <Modal
        open={reserveListing !== null}
        onOpenChange={(open) => { if (!open && !reserving) setReserveListing(null); }}
        title="Make a Reservation"
      >
        {reserveListing && (
          <div className="grid gap-4">
            {reserveError && <Alert variant="error">{reserveError}</Alert>}
            {penalty.status !== "clear" && (
              <Alert variant="warning">
                Reservation status is not currently clear. Reservations are unavailable.
                {penalty.status === "unverified" && (
                  <Button variant="secondary" onClick={refreshPenalty}>Try again</Button>
                )}
              </Alert>
            )}
            <Card title={reserveListing.title} description={reserveListing.food_category}>
              <p>{formatPickupLocation(reserveListing.pickup_location)}</p>
              <p>Deadline: {formatEuropeanDateTime(reserveListing.pickup_deadline)}</p>
              <p>{reserveListing.available_portions} of {reserveListing.portion_count} portions available</p>
            </Card>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex items-end gap-2">
                <Button
                  variant="secondary"
                  aria-label="Decrease portions"
                  disabled={currentPortions === null || currentPortions <= 1}
                  onClick={() => {
                    if (currentPortions !== null) setReservePortionsInput(String(currentPortions - 1));
                    setReservePortionError(null);
                  }}
                >−</Button>
                <TextField
                  label={`Portions (max ${reserveListing.available_portions})`}
                  type="number"
                  min={1}
                  max={reserveListing.available_portions}
                  value={reservePortionsInput}
                  error={reservePortionError}
                  onChange={(e) => {
                    setReservePortionsInput(sanitizePortionInput(e.target.value));
                    setReservePortionError(null);
                  }}
                />
                <Button
                  variant="secondary"
                  aria-label="Increase portions"
                  disabled={currentPortions === null || currentPortions >= reserveListing.available_portions}
                  onClick={() => {
                    if (currentPortions !== null) setReservePortionsInput(String(currentPortions + 1));
                    setReservePortionError(null);
                  }}
                >+</Button>
              </div>
              <TextField
                label={`Pickup date and time (${localTimeZoneName()})`}
                type="datetime-local"
                value={reserveTimeInput}
                error={reserveTimeError}
                onChange={(e) => {
                  setReserveTimeInput(e.target.value);
                  setReserveTimeChoice("");
                  setReserveTimeError(null);
                }}
              />
              {reserveTimeOptions.length > 1 && (
                <Select label="Pickup time occurrence" value={reserveTimeChoice} onChange={(e) => {
                  setReserveTimeChoice(e.target.value);
                  setReserveTimeError(null);
                }}>
                  <option value="">{editTimeInput === originalEditTime ? "Keep original time" : "Choose an occurrence"}</option>
                  {reserveTimeOptions.map((option) => <option key={option.toISOString()} value={option.toISOString()}>{offsetLabel(option)}</option>)}
                </Select>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={reserving} onClick={() => setReserveListing(null)}>Cancel</Button>
              <Button disabled={reserving || penalty.status !== "clear"} onClick={handleReserve}>
                {reserving ? "Reserving..." : "Confirm Reserve"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <section aria-labelledby="my-reservations">
      <h3 id="my-reservations" ref={reservationsHeadingRef} tabIndex={-1} style={{ marginTop: 28 }}>My Reservations</h3>
      <Select
        label="Reservation status"
        value={reservationFilter}
        onChange={(event) => {
          const selected = reservationFilters.find((filter) => filter.value === event.target.value);
          if (selected) changeReservationFilter(selected.value);
        }}
      >
        {reservationFilters.map((filter) => (
          <option key={filter.value} value={filter.value}>{filter.label}</option>
        ))}
      </Select>
      {reservationError && (
        <Alert variant="error">
          {reservationError}
          <Button variant="secondary" onClick={retryReservations}>Retry reservations</Button>
        </Alert>
      )}
      {reservationsLoading ? (
        <p role="status">Loading reservations...</p>
      ) : reservations.length === 0 && !reservationError ? (
        <EmptyState title={reservationFilter === "ALL" ? "You have no reservations yet." : "No reservations match this status."} />
      ) : (
        <div className="grid">
          {reservations.map((r) => {
            const isEditing = editingReservationId === r.reservation_id;
            const relatedListing = reservationListings.get(r.listing_id);

            return (
              <div key={r.reservation_id} className="card">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <span style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                    Reservation #{r.reservation_id} · Listing #{r.listing_id}
                    {relatedListing ? ` (${relatedListing.title})` : ""}
                  </span>
                  <StatusBadge status={r.status} />
                </div>

                {isEditing ? (
                  <div>
                    <div className="field">
                      <label htmlFor={`edit-portions-${r.reservation_id}`}>Portions</label>
                      <input
                        id={`edit-portions-${r.reservation_id}`}
                        type="number"
                        min={1}
                        value={editPortionsInput}
                        onChange={(e) =>
                          setEditPortionsInput(
                            sanitizePortionInput(e.target.value)
                          )
                        }
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`edit-time-${r.reservation_id}`}>Pickup date and time ({localTimeZoneName()})</label>
                      <input
                        id={`edit-time-${r.reservation_id}`}
                        type="datetime-local"
                        value={editTimeInput}
                        onChange={(e) => {
                          setEditTimeInput(e.target.value);
                          setEditTimeChoice("");
                        }}
                      />
                    </div>
                    {editTimeOptions.length > 1 && (
                      <Select label="Pickup time occurrence" value={editTimeChoice} onChange={(e) => setEditTimeChoice(e.target.value)}>
                        <option value="">Choose an occurrence</option>
                        {editTimeOptions.map((option) => <option key={option.toISOString()} value={option.toISOString()}>{offsetLabel(option)}</option>)}
                      </Select>
                    )}
                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={savingEdit}
                        onClick={() =>
                          handleSaveReservationEdit(r.reservation_id)
                        }
                      >
                        {savingEdit ? "Saving..." : "Update Reservation"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={savingEdit}
                        onClick={() => setEditingReservationId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ fontSize: "0.9rem" }}>
                      <strong>Portions:</strong> {r.reserved_portions}
                    </div>
                    <ReservationPortionBoxes
                      portions={r.reserved_portions}
                      status={r.status}
                    />
                    {r.scheduled_pickup_at && (
                      <div style={{ fontSize: "0.85rem", marginTop: 8 }}>
                        <strong>Scheduled Pickup:</strong>{" "}
                        {formatEuropeanDateTime(r.scheduled_pickup_at)}
                      </div>
                    )}
                    <div
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--muted)",
                        marginTop: 4,
                      }}
                    >
                      {r.status === "RESERVED"
                        ? r.is_confirmed
                          ? "Confirmed by donor"
                          : "Awaiting donor confirmation"
                        : `Reserved: ${formatEuropeanDateTime(r.reserved_at)}`}
                    </div>
                    
                    <DisputeButton r={r} onDone={refreshData} onRequestStart={beginEligibilityRequest} onRequestEnd={endEligibilityRequest} />
                    {r.status === "RESERVED" && (
                      <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => startEditingReservation(r)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() =>
                            handleCancelReservation(r.reservation_id)
                          }
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
      {!reservationsLoading && reservationHasMore && (
        <div className="mt-6 text-center">
          <Button
            variant="secondary"
            aria-label="Load more reservations"
            disabled={reservationsLoadingMore}
            onClick={loadMoreReservations}
          >
            {reservationsLoadingMore ? "Loading more..." : "Load more"}
          </Button>
        </div>
      )}
      </section>
    </div>
  );
}