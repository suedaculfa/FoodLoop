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
import { Alert, Button, Card, EmptyState, Select, StatusBadge, TextField } from "../components/ui";

type PenaltyState =
  | { status: "loading" | "unverified" | "clear" }
  | { status: "restricted"; until: string };

function sanitizePortionInput(rawValue: string): string {
  return rawValue.replace(/^0+(?=\d)/, "");
}

function parsePortionCount(rawValue: string): number {
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  return Math.floor(parsed);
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

function buildTodayPickupIso(hhmm: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!match) {
    throw new Error("Pickup time must be in 24-hour HH:mm format (e.g. 16:00)");
  }
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Number(match[1]),
    Number(match[2]),
    0,
    0
  );
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.toISOString();
}

function isoToHhMm(iso?: string | null): string {
  if (!iso) return "16:00";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "16:00";
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export function RecipientDashboard() {
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [foodTypeFilter, setFoodTypeFilter] = useState<string>("ALL");
  const [locationSearch, setLocationSearch] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [penalty, setPenalty] = useState<PenaltyState>({ status: "loading" });
  const [penaltyRefresh, setPenaltyRefresh] = useState(0);
  const [dataRefresh, setDataRefresh] = useState(0);
  const requestId = useRef(0);
  const penaltyRequestId = useRef(0);
  const errorRef = useRef<HTMLDivElement>(null);
  const listingsHeadingRef = useRef<HTMLHeadingElement>(null);
  const penaltyAreaRef = useRef<HTMLElement>(null);
  const focusAfterLoad = useRef(false);

  const [reserveFormListingId, setReserveFormListingId] = useState<
    number | null
  >(null);
  const [reservePortionsInput, setReservePortionsInput] =
    useState<string>("1");
  const [reserveTimeInput, setReserveTimeInput] = useState<string>("16:00");
  const [reserving, setReserving] = useState(false);

  const [editingReservationId, setEditingReservationId] = useState<
    number | null
  >(null);
  const [editPortionsInput, setEditPortionsInput] = useState<string>("1");
  const [editTimeInput, setEditTimeInput] = useState<string>("16:00");
  const [savingEdit, setSavingEdit] = useState(false);

  const listingPath = useCallback((requestedPage: number) => {
    const params = new URLSearchParams({ page: String(requestedPage), page_size: "100" });
    if (foodTypeFilter !== "ALL") params.set("category", foodTypeFilter);
    if (locationSearch.trim()) params.set("location", locationSearch.trim());
    return `/api/v1/listings?${params}`;
  }, [foodTypeFilter, locationSearch]);

  const loadData = useCallback(async () => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    setLoadingMore(false);
    setError(null);
    setListings([]);
    setPage(1);
    setHasMore(false);
    focusAfterLoad.current = false;
    try {
      const [listingsRes, reservationsRes] = await Promise.all([
        apiRequest<PaginatedResponse<FoodListing>>(listingPath(1)),
        apiRequest<PaginatedResponse<Reservation>>(
          "/api/v1/reservations/me?page=1&page_size=50"
        ),
      ]);
      if (currentRequest !== requestId.current) return;
      setListings(listingsRes.data);
      setReservations(reservationsRes.data);
      setPage(listingsRes.page);
      setHasMore(listingsRes.page * listingsRes.page_size < listingsRes.total_records);
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(err instanceof Error ? err.message : "Failed to load data");
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false);
    }
  }, [listingPath]);

  useEffect(() => {
    loadData();
    return () => { requestId.current += 1; };
  }, [loadData, dataRefresh]);

  useEffect(() => {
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
    if (error) errorRef.current?.focus();
  }, [error]);

  const refreshPenalty = () => {
    penaltyRequestId.current += 1;
    setPenalty({ status: "loading" });
    setPenaltyRefresh((value) => value + 1);
  };

  const refreshData = () => {
    refreshPenalty();
    setDataRefresh((value) => value + 1);
  };

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    const currentRequest = requestId.current;
    setLoadingMore(true);
    setError(null);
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
    }
  };

  useEffect(() => {
    if (!loadingMore && focusAfterLoad.current) {
      focusAfterLoad.current = false;
      listingsHeadingRef.current?.focus();
    }
  }, [loadingMore]);

  const listingById = useMemo(() => {
    const map = new Map<number, FoodListing>();
    for (const item of listings) {
      map.set(item.listing_id, item);
    }
    return map;
  }, [listings]);

  const activeReservedListingIds = useMemo(() => {
    const ids = new Set<number>();
    for (const r of reservations) {
      if (r.status === "RESERVED") {
        ids.add(r.listing_id);
      }
    }
    return ids;
  }, [reservations]);

  const openReserveBox = (item: FoodListing) => {
    if (penalty.status !== "clear") return;
    setReserveFormListingId(item.listing_id);
    setReservePortionsInput("1");
    setReserveTimeInput("16:00");
  };

  const handleReserve = async (listingId: number) => {
    if (penalty.status !== "clear") return;
    setError(null);
    setReserving(true);
    try {
      const portions = parsePortionCount(reservePortionsInput);
      const scheduledIso = buildTodayPickupIso(reserveTimeInput);
      await apiRequest("/api/v1/reservations", {
        method: "POST",
        body: JSON.stringify({
          listing_id: listingId,
          reserved_portions: portions,
          scheduled_pickup_at: scheduledIso,
        }),
      });
      setReserveFormListingId(null);
      refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reserve");
    } finally {
      setReserving(false);
    }
  };

  const startEditingReservation = (resItem: Reservation) => {
    setEditingReservationId(resItem.reservation_id);
    setEditPortionsInput(String(resItem.reserved_portions));
    setEditTimeInput(isoToHhMm(resItem.scheduled_pickup_at));
  };

  const handleSaveReservationEdit = async (reservationId: number) => {
    setError(null);
    setSavingEdit(true);
    try {
      const portions = parsePortionCount(editPortionsInput);
      const scheduledIso = buildTodayPickupIso(editTimeInput);
      await apiRequest(`/api/v1/reservations/${reservationId}`, {
        method: "PATCH",
        body: JSON.stringify({
          reserved_portions: portions,
          scheduled_pickup_at: scheduledIso,
        }),
      });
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
    try {
      await apiRequest(`/api/v1/reservations/${reservationId}/cancel`, {
        method: "POST",
      });
      refreshData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel");
    }
  };

  const visibleListings = useMemo(() => {
    return listings.filter((item) => {
      if (activeReservedListingIds.has(item.listing_id)) {
        return false;
      }
      if (item.available_portions <= 0) {
        return false;
      }
      return true;
    });
  }, [listings, activeReservedListingIds]);

  return (
    <div className="container">
      <h2 style={{ marginTop: 0 }}>Recipient Dashboard</h2>
      {error && <div ref={errorRef} tabIndex={-1}><Alert variant="error">{error}</Alert></div>}
      <section id="recipient-disputes" aria-label="Disputes and penalties" ref={penaltyAreaRef} tabIndex={-1}>
        {penalty.status === "loading" && <p role="status">Checking reservation status...</p>}
        {penalty.status === "restricted" && (
          <Alert variant="error">
            3 no-shows in 30 days. You can reserve again after{" "}
            {formatEuropeanDateTime(penalty.until)}.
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
            requestId.current += 1;
            setLocationSearch(e.target.value);
          }}
        />
      </Card>

      {loading ? (
        <p role="status" aria-live="polite" style={{ color: "var(--muted)" }}>Loading donations...</p>
      ) : visibleListings.length === 0 && !hasMore && !error ? (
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
          {visibleListings.map((item) => {
            const isFormOpen = reserveFormListingId === item.listing_id;

            return (
              <Card key={item.listing_id}>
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
                <p style={{ fontSize: "0.9rem", color: "var(--muted)" }}>
                  {item.description}
                </p>

                <PortionStockBar
                  total={item.portion_count}
                  available={item.available_portions}
                  reserved={item.reserved_portions}
                  completed={item.completed_portions}
                  showZeroCounts
                />

                <div style={{ fontSize: "0.85rem", marginTop: 12 }}>
                  <div>
                    <strong>Location:</strong> {item.pickup_location}
                  </div>
                  <div>
                    <strong>Deadline:</strong>{" "}
                    {formatEuropeanDateTime(item.pickup_deadline)}
                  </div>
                </div>

                {isFormOpen ? (
                  <div
                    style={{
                      marginTop: 12,
                      padding: 10,
                      borderRadius: 8,
                      background: "#f8fafc",
                      border: "1px solid var(--border)",
                    }}
                  >
                    <div className="field">
                      <label htmlFor={`reserve-portions-${item.listing_id}`}>Portions (max {item.available_portions})</label>
                      <input
                        id={`reserve-portions-${item.listing_id}`}
                        aria-invalid={Number(reservePortionsInput) > item.available_portions}
                        aria-describedby={Number(reservePortionsInput) > item.available_portions ? `reserve-error-${item.listing_id}` : undefined}
                        type="number"
                        min={1}
                        max={item.available_portions}
                        value={reservePortionsInput}
                        onChange={(e) =>
                          setReservePortionsInput(
                            sanitizePortionInput(e.target.value)
                          )
                        }
                      />
                      {Number(reservePortionsInput) > item.available_portions && (
                        <div id={`reserve-error-${item.listing_id}`} className="alert-error" role="alert">
                          Only {item.available_portions} portion(s) left.
                        </div>
                      )}
                    </div>
                    <div className="field">
                      <label htmlFor={`reserve-time-${item.listing_id}`}>Pickup Time (24h HH:mm), {localTimeZoneName()}</label>
                      <input
                        id={`reserve-time-${item.listing_id}`}
                        type="text"
                        value={reserveTimeInput}
                        onChange={(e) => setReserveTimeInput(e.target.value)}
                        placeholder="16:00"
                      />
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={reserving || penalty.status !== "clear"}
                        onClick={() => handleReserve(item.listing_id)}
                      >
                        {reserving ? "Reserving..." : "Confirm Reserve"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={
                          reserving || Number(reservePortionsInput) > item.available_portions
                        }
                        onClick={() => setReserveFormListingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <Button
                    style={{ marginTop: 14 }}
                    disabled={penalty.status !== "clear"}
                    onClick={() => openReserveBox(item)}
                  >
                    Reserve Portions
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}
      {!loading && hasMore && (
        <div className="mt-6 text-center">
          {visibleListings.length === 0 && <p role="status">No available donations on this page. More results may be available.</p>}
          <Button variant="secondary" disabled={loadingMore} onClick={loadMore}>
            {loadingMore ? "Loading more..." : "Load more"}
          </Button>
          {loadingMore && <span className="sr-only" role="status">Loading more donations...</span>}
        </div>
      )}

      <h3 id="my-reservations" style={{ marginTop: 28 }}>My Reservations</h3>
      {reservations.length === 0 ? (
        <EmptyState title="You have no reservations yet." />
      ) : (
        <div className="grid">
          {reservations.map((r) => {
            const isEditing = editingReservationId === r.reservation_id;
            const relatedListing = listingById.get(r.listing_id);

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
                      <label htmlFor={`edit-time-${r.reservation_id}`}>Pickup Time (24h HH:mm), {localTimeZoneName()}</label>
                      <input
                        id={`edit-time-${r.reservation_id}`}
                        type="text"
                        value={editTimeInput}
                        onChange={(e) => setEditTimeInput(e.target.value)}
                      />
                    </div>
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
                    
                    <DisputeButton r={r} onDone={refreshData} />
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
    </div>
  );
}