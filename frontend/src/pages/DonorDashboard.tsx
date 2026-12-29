import { useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "../api/client";
import { EuropeanDateTimePicker } from "../components/EuropeanDateTimePicker";
import { PortionStockBar } from "../components/PortionStockBar";
import type {
  FoodListing,
  PaginatedResponse,
  Reservation,
} from "../types/api";
import { FOOD_TYPES } from "../utils/categories";
import { formatEuropeanDateTime, localTimeZoneName } from "../utils/dateFormat";
import { DonorDisputes } from "../components/Disputes";
import { Alert, EmptyState, StatusBadge } from "../components/ui";

function formatIsoToEuropeanDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${day}/${month}/${year} ${hours}:${minutes}`;
}

function parseEuropeanDateTimeToISO(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})\s+([01]\d|2[0-3]):([0-5]\d)$/.exec(
    value.trim()
  );
  if (!match) {
    throw new Error(
      "Date & time must be in dd/mm/yyyy HH:mm 24-hour format (e.g. 05/12/2026 16:30)"
    );
  }
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const hours = Number(match[4]);
  const minutes = Number(match[5]);

  const parsed = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    throw new Error("Invalid calendar date");
  }
  return parsed.toISOString();
}

function parseFoodType(rawCategory: string): string {
  if (rawCategory.includes(" · ")) {
    const parts = rawCategory.split(" · ");
    const candidate = parts[parts.length - 1].trim();
    if (FOOD_TYPES.includes(candidate)) {
      return candidate;
    }
  }
  if (FOOD_TYPES.includes(rawCategory.trim())) {
    return rawCategory.trim();
  }
  return FOOD_TYPES[0];
}

function formatLocationString(
  city: string,
  district: string,
  detail: string
): string {
  return `${city.trim()} / ${district.trim()} — ${detail.trim()}`;
}

function parseLocationString(rawLocation: string): {
  city: string;
  district: string;
  detail: string;
} {
  const dashSplit = rawLocation.split(" — ");
  if (dashSplit.length === 2 && dashSplit[0].includes(" / ")) {
    const [cityPart, districtPart] = dashSplit[0].split(" / ");
    return {
      city: cityPart.trim(),
      district: districtPart.trim(),
      detail: dashSplit[1].trim(),
    };
  }
  return {
    city: "",
    district: "",
    detail: rawLocation,
  };
}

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

export function DonorDashboard() {
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    food_type: FOOD_TYPES[0],
    portion_count: "10",
    pickup_city: "",
    pickup_district: "",
    pickup_address_detail: "",
    pickup_deadline: "",
  });

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    food_type: FOOD_TYPES[0],
    portion_count: "10",
    pickup_city: "",
    pickup_district: "",
    pickup_address_detail: "",
    pickup_deadline: "",
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadListings = async () => {
    setLoading(true);
    setError(null);
    try {
      const query =
        statusFilter === "ALL"
          ? "/api/v1/listings/me?page=1&page_size=50"
          : `/api/v1/listings/me?status=${statusFilter}&page=1&page_size=50`;
      const res = await apiRequest<PaginatedResponse<FoodListing>>(query);
      setListings(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load listings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadListings();
  }, [statusFilter]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const isoDeadline = parseEuropeanDateTimeToISO(form.pickup_deadline);
      const combinedLocation = formatLocationString(
        form.pickup_city,
        form.pickup_district,
        form.pickup_address_detail
      );

      await apiRequest("/api/v1/listings", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          description: form.description,
          food_category: form.food_type,
          portion_count: parsePortionCount(form.portion_count),
          pickup_location: combinedLocation,
          pickup_deadline: isoDeadline,
        }),
      });
      setForm({
        title: "",
        description: "",
        food_type: FOOD_TYPES[0],
        portion_count: "10",
        pickup_city: "",
        pickup_district: "",
        pickup_address_detail: "",
        pickup_deadline: "",
      });
      setFeedback("Listing published.");
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create listing");
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (item: FoodListing) => {
    const foodType = parseFoodType(item.food_category);
    const { city, district, detail } = parseLocationString(item.pickup_location);
    setEditingId(item.listing_id);
    setEditForm({
      title: item.title,
      description: item.description ?? "",
      food_type: foodType,
      portion_count: String(item.portion_count),
      pickup_city: city,
      pickup_district: district,
      pickup_address_detail: detail,
      pickup_deadline: formatIsoToEuropeanDateTime(item.pickup_deadline),
    });
  };

  const handleSaveEdit = async (listingId: number) => {
    setError(null);
    setFeedback(null);
    setSavingEdit(true);
    try {
      const isoDeadline = parseEuropeanDateTimeToISO(editForm.pickup_deadline);
      const combinedLocation = formatLocationString(
        editForm.pickup_city,
        editForm.pickup_district,
        editForm.pickup_address_detail
      );

      await apiRequest(`/api/v1/listings/${listingId}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: editForm.title,
          description: editForm.description,
          food_category: editForm.food_type,
          portion_count: parsePortionCount(editForm.portion_count),
          pickup_location: combinedLocation,
          pickup_deadline: isoDeadline,
        }),
      });
      setEditingId(null);
      setFeedback(`Listing #${listingId} updated.`);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update listing");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleCancelListing = async (listingId: number) => {
    setError(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/v1/listings/${listingId}`, {
        method: "DELETE",
      });
      setFeedback(`Listing #${listingId} cancelled.`);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel listing");
    }
  };

  const handleConfirmReservation = async (reservationId: number) => {
    setError(null);
    setFeedback(null);
    try {
      await apiRequest<Reservation>(
        `/api/v1/reservations/${reservationId}/confirm`,
        { method: "POST" }
      );
      setFeedback(`Reservation #${reservationId} confirmed.`);
      await loadListings();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm reservation"
      );
    }
  };

  const handlePickedUp = async (reservationId?: number | null) => {
    if (!reservationId) {
      setError("Active reservation ID not found for this listing");
      return;
    }
    setError(null);
    setFeedback(null);
    try {
      await apiRequest<Reservation>(
        `/api/v1/reservations/${reservationId}/complete`,
        { method: "POST" }
      );
      setFeedback(`Reservation #${reservationId} marked as picked up.`);
      await loadListings();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to mark as picked up"
      );
    }
  };

  return (
    <div className="container">
      <h2 style={{ marginTop: 0 }}>Donor Dashboard</h2>
      {error && <Alert variant="error">{error}</Alert>}
      <section id="donor-disputes" aria-label="No-show disputes">
        <h3>No-show disputes</h3>
        <DonorDisputes refresh={listings} onDone={loadListings} />
      </section>
      {feedback && (
        <Alert variant="success">{feedback}</Alert>
      )}

      <div className="card" id="new-listing">
        <h3 style={{ marginTop: 0 }}>Create New Food Listing</h3>
        <form onSubmit={handleCreate}>
          <div className="grid">
            <div className="field">
              <label htmlFor="new-title">Title</label>
              <input
                id="new-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Baked Spinach Pie Trays"
              />
            </div>

            <div className="field">
              <label htmlFor="new-food-type">Food Type</label>
              <select
                id="new-food-type"
                value={form.food_type}
                onChange={(e) =>
                  setForm({ ...form, food_type: e.target.value })
                }
              >
                {FOOD_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="new-portions">Portion Count</label>
              <input
                id="new-portions"
                type="number"
                min={1}
                required
                value={form.portion_count}
                onChange={(e) =>
                  setForm({
                    ...form,
                    portion_count: sanitizePortionInput(e.target.value),
                  })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="new-deadline">Pickup Deadline (dd/mm/yyyy HH:mm), {localTimeZoneName()}</label>
              <EuropeanDateTimePicker
                id="new-deadline"
                required
                value={form.pickup_deadline}
                onChange={(val) => setForm({ ...form, pickup_deadline: val })}
              />
            </div>

            <div className="field">
              <label htmlFor="new-city">City / Province</label>
              <input
                id="new-city"
                type="text"
                required
                placeholder="e.g. İstanbul"
                value={form.pickup_city}
                onChange={(e) =>
                  setForm({ ...form, pickup_city: e.target.value })
                }
              />
            </div>

            <div className="field">
              <label htmlFor="new-district">District</label>
              <input
                id="new-district"
                type="text"
                required
                placeholder="e.g. Beşiktaş"
                value={form.pickup_district}
                onChange={(e) =>
                  setForm({ ...form, pickup_district: e.target.value })
                }
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="new-address">Pickup Street Address & Building Details</label>
            <textarea
              id="new-address"
              rows={3}
              required
              value={form.pickup_address_detail}
              onChange={(e) =>
                setForm({ ...form, pickup_address_detail: e.target.value })
              }
              placeholder="Neighborhood, street name, building number, floor, landmark..."
            />
          </div>

          <div className="field">
            <label htmlFor="new-description">Description</label>
            <textarea
              id="new-description"
              rows={2}
              required
              value={form.description}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              placeholder="Packaging details, allergens, or storage instructions"
            />
          </div>

          <button className="btn" disabled={submitting}>
            {submitting ? "Publishing..." : "Publish Listing"}
          </button>
        </form>
      </div>

      <div id="my-listings"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          margin: "24px 0 12px",
        }}
      >
        <h3 style={{ margin: 0 }}>My Organization Listings</h3>
        <label htmlFor="listing-filter">Filter by status</label>
        <select
          id="listing-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: "8px 12px",
            borderRadius: 8,
            border: "1px solid var(--border)",
          }}
        >
          <option value="ALL">ALL</option>
          <option value="OPEN">OPEN</option>
          <option value="RESERVED">RESERVED</option>
          <option value="COMPLETED">COMPLETED</option>
          <option value="EXPIRED">EXPIRED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      <span id="incoming-reservations" />
      {loading ? (
        <p style={{ color: "var(--muted)" }}>Loading listings...</p>
      ) : listings.length === 0 ? (
        <EmptyState title="No listings found for this filter." />
      ) : (
        <div className="grid">
          {listings.map((item) => {
            const isEditing = editingId === item.listing_id;

            return (
              <div key={item.listing_id} className="card">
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

                {isEditing ? (
                  <div>
                    <div className="field">
                      <label htmlFor={`edit-title-${item.listing_id}`}>Title</label>
                      <input
                        id={`edit-title-${item.listing_id}`}
                        value={editForm.title}
                        onChange={(e) =>
                          setEditForm({ ...editForm, title: e.target.value })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor={`edit-food-type-${item.listing_id}`}>Food Type</label>
                      <select
                        id={`edit-food-type-${item.listing_id}`}
                        value={editForm.food_type}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            food_type: e.target.value,
                          })
                        }
                      >
                        {FOOD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor={`edit-portions-${item.listing_id}`}>Portion Count</label>
                      <input
                        id={`edit-portions-${item.listing_id}`}
                        type="number"
                        min={1}
                        value={editForm.portion_count}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            portion_count: sanitizePortionInput(e.target.value),
                          })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor={`edit-deadline-${item.listing_id}`}>Pickup Deadline (dd/mm/yyyy HH:mm), {localTimeZoneName()}</label>
                      <EuropeanDateTimePicker
                        id={`edit-deadline-${item.listing_id}`}
                        required
                        value={editForm.pickup_deadline}
                        onChange={(val) =>
                          setEditForm({ ...editForm, pickup_deadline: val })
                        }
                      />
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 8,
                      }}
                    >
                      <div className="field">
                        <label htmlFor={`edit-city-${item.listing_id}`}>City / Province</label>
                        <input
                          id={`edit-city-${item.listing_id}`}
                          type="text"
                          required
                          value={editForm.pickup_city}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              pickup_city: e.target.value,
                            })
                          }
                        />
                      </div>
                      <div className="field">
                        <label htmlFor={`edit-district-${item.listing_id}`}>District</label>
                        <input
                          id={`edit-district-${item.listing_id}`}
                          type="text"
                          required
                          value={editForm.pickup_district}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              pickup_district: e.target.value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="field">
                      <label htmlFor={`edit-address-${item.listing_id}`}>Street Address & Details</label>
                      <textarea
                        id={`edit-address-${item.listing_id}`}
                        rows={3}
                        required
                        value={editForm.pickup_address_detail}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            pickup_address_detail: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div className="field">
                      <label htmlFor={`edit-description-${item.listing_id}`}>Description</label>
                      <textarea
                        id={`edit-description-${item.listing_id}`}
                        rows={2}
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm({
                            ...editForm,
                            description: e.target.value,
                          })
                        }
                      />
                    </div>

                    <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={savingEdit}
                        onClick={() => handleSaveEdit(item.listing_id)}
                      >
                        {savingEdit ? "Saving..." : "Save Changes"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={savingEdit}
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <h4 style={{ margin: "4px 0 8px" }}>{item.title}</h4>
                    <p style={{ fontSize: "0.9rem", color: "var(--muted)" }}>
                      {item.description}
                    </p>

                    <PortionStockBar
                      total={item.portion_count}
                      available={item.available_portions}
                      reserved={item.reserved_portions}
                      completed={item.completed_portions}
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

                    {item.active_reservations &&
                      item.active_reservations.length > 0 && (
                        <div
                          style={{
                            marginTop: 12,
                            paddingTop: 10,
                            borderTop: "1px solid var(--border)",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "0.8rem",
                              fontWeight: 600,
                              marginBottom: 6,
                            }}
                          >
                            Active Reservations ({item.active_reservations.length})
                          </div>
                          {item.active_reservations.map((r) => (
                            <div
                              key={r.reservation_id}
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 8,
                                padding: "8px",
                                marginBottom: 6,
                                borderRadius: 6,
                                background: "#f8fafc",
                                fontSize: "0.8rem",
                              }}
                            >
                              <div>
                                <div>
                                  <strong>#{r.reservation_id}</strong> ·{" "}
                                  <strong>{r.reserved_portions}</strong>{" "}
                                  portion(s)
                                </div>
                                <div style={{ color: "var(--muted)", marginTop: 2 }}>
                                  {r.is_confirmed ? (
                                    <StatusBadge status="CONFIRMED" />
                                  ) : (
                                    <span
                                      style={{
                                        display: "inline-block",
                                        padding: "2px 7px",
                                        borderRadius: 999,
                                        background: "#fef3c7",
                                        color: "#92400e",
                                        fontWeight: 600,
                                        fontSize: "0.74rem",
                                      }}
                                    >
                                      {r.confirmed_at
                                        ? "Needs Re-Confirm"
                                        : "Awaiting Confirm"}
                                    </span>
                                  )}
                                  {r.scheduled_pickup_at
                                    ? ` · Pickup: ${formatEuropeanDateTime(
                                        r.scheduled_pickup_at
                                      )}`
                                    : ""}
                                </div>
                              </div>
                              <div style={{ display: "flex", gap: 6 }}>
                                {!r.is_confirmed && (
                                  <button
                                    type="button"
                                    className="btn btn-outline"
                                    style={{
                                      padding: "5px 9px",
                                      fontSize: "0.76rem",
                                    }}
                                    onClick={() =>
                                      handleConfirmReservation(r.reservation_id)
                                    }
                                  >
                                    {r.confirmed_at ? "Re-Confirm" : "Confirm"}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn"
                                  style={{
                                    padding: "5px 9px",
                                    fontSize: "0.76rem",
                                  }}
                                  onClick={() => handlePickedUp(r.reservation_id)}
                                >
                                  Picked Up
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                    <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                      {item.status === "OPEN" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => startEditing(item)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => handleCancelListing(item.listing_id)}
                          >
                            Cancel Listing
                          </button>
                        </>
                      )}
                    </div>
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