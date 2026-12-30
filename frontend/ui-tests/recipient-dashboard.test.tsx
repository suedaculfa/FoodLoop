import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { apiRequest } from "../src/api/client";
import { RecipientDashboard } from "../src/pages/RecipientDashboard";
import type { FoodListing, Reservation } from "../src/types/api";
import { listing, page, reservation } from "./fixtures";

vi.mock("../src/api/client", () => ({ apiRequest: vi.fn() }));

function mockRecipientRequests(listings: FoodListing[], reservations: Reservation[]) {
  vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
    if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
    if (path.startsWith("/api/v1/listings?")) {
      const params = new URLSearchParams(path.split("?")[1]);
      const category = params.get("category")?.toLowerCase() ?? "";
      const location = params.get("location")?.toLowerCase() ?? "";
      return page(listings.filter((item) =>
        item.status === "OPEN" &&
        item.food_category.toLowerCase().includes(category) &&
        item.pickup_location.toLowerCase().includes(location)
      )) as T;
    }
    if (path.startsWith("/api/v1/listings/")) {
      const item = listings.find((entry) => entry.listing_id === Number(path.split("/").pop()));
      if (item) return item as T;
    }
    if (path.startsWith("/api/v1/reservations/me?")) return page(reservations) as T;
    throw new Error(`Unexpected request: ${path}`);
  });
}

describe("recipient dashboard", () => {
  it("filters listings through the category and location API parameters", async () => {
    const user = userEvent.setup();
    mockRecipientRequests(
      [
        listing(1, "North bread", "Legacy · Bakery & Pastry", "North Hub"),
        listing(2, "South bread", "Bakery & Pastry", "South Hub"),
        listing(3, "North seafood", "Seafood", "North Hub"),
      ],
      []
    );
    render(<RecipientDashboard />);

    expect(await screen.findByRole("heading", { name: "North bread" })).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Food type"), "Bakery & Pastry");
    expect(await screen.findByRole("heading", { name: "South bread" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "North seafood" })).toBeNull();

    await user.type(screen.getByLabelText("Location"), "north");
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path]) => {
      const params = new URLSearchParams(path.split("?")[1]);
      return path.startsWith("/api/v1/listings?") &&
        params.get("category") === "Bakery & Pastry" && params.get("location") === "north";
    })).toBe(true));
    expect(await screen.findByRole("heading", { name: "North bread" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "South bread" })).toBeNull();

    await user.clear(screen.getByLabelText("Location"));
    await user.type(screen.getByLabelText("Location"), "nowhere");
    expect(await screen.findByRole("heading", { name: "No available donations match your filters." })).toBeTruthy();
  });

  it("shows reservation statuses and only active reservation actions", async () => {
    mockRecipientRequests(
      [
        listing(1, "Already reserved", "Seafood", "North Hub"),
        listing(2, "Available listing", "Seafood", "South Hub"),
      ],
      [reservation(11, 1, "RESERVED"), reservation(12, 2, "COMPLETED")]
    );
    render(<RecipientDashboard />);

    expect(await screen.findByRole("heading", { name: "Available listing" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Already reserved" })).toBeNull();
    const activeCard = screen.getByText(/Reservation #11/).closest(".card");
    const completedCard = screen.getByText(/Reservation #12/).closest(".card");
    expect(activeCard).not.toBeNull();
    expect(completedCard).not.toBeNull();
    if (!(activeCard instanceof HTMLElement) || !(completedCard instanceof HTMLElement)) {
      throw new Error("Reservation cards not found");
    }
    expect(within(activeCard).getByText("Reserved")).toBeTruthy();
    expect(within(activeCard).getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(within(activeCard).getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(within(completedCard).getByText("Completed")).toBeTruthy();
    expect(within(completedCard).queryByRole("button", { name: "Edit" })).toBeNull();
    expect(within(completedCard).queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("retains reservation details across filters, including listings outside browse results", async () => {
    const user = userEvent.setup();
    const reserved = listing(1, "Reserved bread", "Bakery & Pastry", "North Hub");
    const unavailable = listing(2, "Past donation", "Seafood", "South Hub");
    unavailable.status = "COMPLETED";
    mockRecipientRequests([reserved, unavailable], [
      reservation(11, 1, "RESERVED"),
      reservation(12, 2, "COMPLETED"),
    ]);
    render(<RecipientDashboard />);

    expect(await screen.findByText(/Reservation #11.*Reserved bread/)).toBeTruthy();
    expect(await screen.findByText(/Reservation #12.*Past donation/)).toBeTruthy();
    await user.selectOptions(screen.getByLabelText("Food type"), "Grill");
    await user.type(screen.getByLabelText("Location"), "elsewhere");
    await screen.findByRole("heading", { name: "No available donations match your filters." });
    const card = screen.getByText(/Reservation #11.*Reserved bread/).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found");
    expect(within(card).getByText(/Portions:/)).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Edit" })).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.getByText(/Reservation #12.*Past donation/)).toBeTruthy();
  });

  it("debounces location requests without refreshing reservations on filter changes", async () => {
    const user = userEvent.setup();
    mockRecipientRequests([listing(1, "Bread", "Seafood", "North Hub")], []);
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Bread" });
    await user.selectOptions(screen.getByLabelText("Food type"), "Seafood");
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/listings?")
    )).toHaveLength(2));
    const location = screen.getByLabelText("Location");
    const penaltyCalls = vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path === "/api/v1/reservations/me/penalty"
    ).length;
    fireEvent.change(location, { target: { value: "N" } });
    fireEvent.change(location, { target: { value: "No" } });
    fireEvent.change(location, { target: { value: "North" } });
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path === "/api/v1/reservations/me/penalty"
    )).toHaveLength(penaltyCalls);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/listings?")
    )).toHaveLength(2);
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/listings?")
    )).toHaveLength(3));
    const paths = vi.mocked(apiRequest).mock.calls.map(([path]) => path);
    expect(paths.filter((path) => path.startsWith("/api/v1/reservations/me?"))).toHaveLength(1);
    const listingPaths = paths.filter((path) => path.startsWith("/api/v1/listings?"));
    expect(new URLSearchParams(listingPaths[listingPaths.length - 1].split("?")[1]).get("location")).toBe("North");
  });

  it("reuses reservation details, fetches new IDs, and invalidates removed or inaccessible reservations", async () => {
    const user = userEvent.setup();
    const first = listing(1, "First donation", "Seafood", "North");
    const second = listing(2, "Second donation", "Seafood", "North");
    let rows = [reservation(11, 1, "RESERVED")];
    let fail = false;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path === "/api/v1/listings/1") return first as T;
      if (path === "/api/v1/listings/2") return second as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        if (fail) throw new Error("Reservations unavailable");
        return page(rows) as T;
      }
      if (path.endsWith("/cancel")) return {} as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #11.*First donation/);
    rows = [reservation(11, 1, "RESERVED"), reservation(12, 2, "RESERVED")];
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByText(/Reservation #12.*Second donation/);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/listings/1")).toHaveLength(1);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/listings/2")).toHaveLength(1);

    rows = [reservation(12, 2, "RESERVED")];
    await user.click(within(screen.getByText(/Reservation #12/).closest(".card") as HTMLElement).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByText(/Reservation #11/)).toBeNull());
    fail = true;
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await screen.findByText(/Reservations unavailable/);
    expect(screen.queryByText(/Second donation/)).toBeNull();
    rows = [reservation(11, 1, "RESERVED"), reservation(12, 2, "RESERVED")];
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry reservations" }));
    await screen.findByText(/Reservation #11.*First donation/);
    await screen.findByText(/Reservation #12.*Second donation/);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/listings/1")).toHaveLength(2);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/listings/2")).toHaveLength(2);
  });

  it("reuses an in-flight listing detail request across reservation refreshes", async () => {
    const user = userEvent.setup();
    let finishDetail: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([reservation(11, 1, "RESERVED")]) as T;
      if (path === "/api/v1/listings/1") return new Promise<T>((resolve) => { finishDetail = (value) => resolve(value as T); });
      if (path.endsWith("/cancel")) return {} as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #11/);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/reservations/me?")
    )).toHaveLength(2));
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/listings/1")).toHaveLength(1);
    await act(async () => { finishDetail?.(listing(1, "First donation", "Seafood", "North")); });
    expect(await screen.findByText(/Reservation #11.*First donation/)).toBeTruthy();
  });

  it("revalidates eligibility after retrying a failed reservation read", async () => {
    const user = userEvent.setup();
    let fail = true;
    let checks = 0;
    let finishPenalty: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: null } as T;
        return new Promise<T>((resolve) => { finishPenalty = (value) => resolve(value as T); });
      }
      if (path.startsWith("/api/v1/reservations/me?")) {
        if (fail) throw new Error("Reservations unavailable");
        return page([]) as T;
      }
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText("Reservations unavailable");
    await waitFor(() => expect(checks).toBe(1));
    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry reservations" }));
    await waitFor(() => expect(finishPenalty).toBeDefined());
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    expect(reserve.disabled).toBe(true);
    await act(async () => { finishPenalty?.({ blocked_until: "2030-01-02T10:00:00Z" }); });
    expect(await screen.findByText(/3 no-shows in 30 days/)).toBeTruthy();
    expect(reserve.disabled).toBe(true);
  });

  it("waits for superseded listing reads before rechecking eligibility", async () => {
    const user = userEvent.setup();
    let finishPage: ((value: unknown) => void) | undefined;
    let finishPenalty: ((value: unknown) => void) | undefined;
    let checks = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: null } as T;
        return new Promise<T>((resolve) => { finishPenalty = (value) => resolve(value as T); });
      }
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (params.get("page") === "2") return new Promise<T>((resolve) => { finishPage = (value) => resolve(value as T); });
        return { ...page([listing(1, "Available", "Seafood", "North")]), page_size: 1, total_records: 2 } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    await waitFor(() => expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(false));
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await user.selectOptions(screen.getByLabelText("Food type"), "Seafood");
    await screen.findByRole("heading", { name: "Available" });
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
    expect(checks).toBe(1);
    await act(async () => { finishPage?.(page([])); });
    await waitFor(() => expect(finishPenalty).toBeDefined());
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { finishPenalty?.({ blocked_until: "2030-01-02T10:00:00Z" }); });
    expect(await screen.findByText(/3 no-shows in 30 days/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("rechecks eligibility after a rejected reservation", async () => {
    const user = userEvent.setup();
    let checks = 0;
    let finishPenalty: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: null } as T;
        return new Promise<T>((resolve) => { finishPenalty = (value) => resolve(value as T); });
      }
      if (path === "/api/v1/reservations") throw new Error("Reservation rejected");
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    await user.click(screen.getByRole("button", { name: "Confirm Reserve" }));
    expect(await screen.findByText("Reservation rejected")).toBeTruthy();
    await waitFor(() => expect(finishPenalty).toBeDefined());
    expect((screen.getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { finishPenalty?.({ blocked_until: "2030-01-02T10:00:00Z" }); });
    expect(await screen.findByText(/3 no-shows in 30 days/)).toBeTruthy();
  });

  it("shows all stock counts including zero reserved and completed portions", async () => {
    const item = listing(1, "Available listing", "Seafood", "North Hub");
    item.reserved_portions = 0;
    item.completed_portions = 0;
    mockRecipientRequests([item], []);
    render(<RecipientDashboard />);
    const heading = await screen.findByRole("heading", { name: "Available listing" });
    const card = heading.closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Listing card not found");
    expect(card.textContent).toContain("3 / 5 portions available");
    expect(within(card).getByText(/0 picked up/)).toBeTruthy();
    expect(within(card).getByText(/0 reserved/)).toBeTruthy();
  });

  it("shows an API loading failure to the recipient", async () => {
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      throw new Error("Listings temporarily unavailable");
    });
    render(<RecipientDashboard />);

    expect((await screen.findByRole("alert")).textContent).toContain("Listings temporarily unavailable");
  });

  it("does not offer reservations when the reservation list fails to load", async () => {
    const user = userEvent.setup();
    let reservationsAvailable = false;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        if (!reservationsAvailable) throw new Error("Reservations unavailable");
        return page([]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    expect((await screen.findByRole("alert")).textContent).toContain("Reservations unavailable");
    await user.selectOptions(screen.getByLabelText("Food type"), "Seafood");
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/listings?")
    )).toHaveLength(2));
    expect(screen.getByRole("alert").textContent).toContain("Reservations unavailable");
    expect(screen.queryByRole("button", { name: "Reserve Portions" })).toBeNull();
    reservationsAvailable = true;
    await user.click(screen.getByRole("button", { name: "Retry reservations" }));
    expect(await screen.findByRole("button", { name: "Reserve Portions" })).toBeTruthy();
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) =>
      path.startsWith("/api/v1/listings?")
    )).toHaveLength(2);
  });

  it("loads the next filtered page without duplicating or omitting listings", async () => {
    const user = userEvent.setup();
    const items = [
      listing(1, "First", "Seafood", "North"),
      listing(2, "Second", "Seafood", "North"),
      listing(3, "Third", "Seafood", "North"),
    ];
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        const requested = Number(params.get("page"));
        return {
          data: requested === 1 ? items.slice(0, 2) : items.slice(2),
          page: requested, page_size: 2, total_records: 3,
        } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "First" });
    await user.selectOptions(screen.getByLabelText("Food type"), "Seafood");
    await user.type(screen.getByLabelText("Location"), "North");
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path]) => {
      const params = new URLSearchParams(path.split("?")[1]);
      return path.startsWith("/api/v1/listings?") && params.get("page") === "1" &&
        params.get("category") === "Seafood" && params.get("location") === "North";
    })).toBe(true));
    await screen.findByRole("heading", { name: "First" });
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("heading", { name: "Third" })).toBeTruthy();
    for (const title of ["First", "Second", "Third"]) {
      expect(screen.getAllByRole("heading", { name: title })).toHaveLength(1);
    }
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(vi.mocked(apiRequest).mock.calls.some(([path]) => {
      const params = new URLSearchParams(path.split("?")[1]);
      return path.startsWith("/api/v1/listings?") && params.get("page") === "2" &&
        params.get("category") === "Seafood" && params.get("location") === "North";
    })).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Available Listings" }));
  });

  it("ignores an older filter response arriving after a newer one", async () => {
    const user = userEvent.setup();
    let resolveOld: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const category = new URLSearchParams(path.split("?")[1]).get("category");
        if (category === "Seafood") return new Promise<T>((resolve) => { resolveOld = (value) => resolve(value as T); });
        return page([listing(2, category === "Grill" ? "New result" : "Initial", category ?? "Seafood", "North")]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Initial" });
    await user.selectOptions(screen.getByLabelText("Food type"), "Seafood");
    await waitFor(() => expect(resolveOld).toBeDefined());
    await user.selectOptions(screen.getByLabelText("Food type"), "Grill");
    await screen.findByRole("heading", { name: "New result" });
    await act(async () => { resolveOld?.(page([listing(1, "Stale result", "Seafood", "North")])); });
    expect(screen.queryByRole("heading", { name: "Stale result" })).toBeNull();
    expect(screen.getByRole("heading", { name: "New result" })).toBeTruthy();
  });

  it("discards a pending load-more response after the filter changes", async () => {
    const user = userEvent.setup();
    let resolveMore: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (params.get("page") === "2") return new Promise<T>((resolve) => {
          resolveMore = (value) => resolve(value as T);
        });
        if (params.get("category") === "Grill") return page([listing(3, "Filtered", "Grill", "North")]) as T;
        return { data: [listing(1, "First", "Seafood", "North")], page: 1, page_size: 1, total_records: 2 } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "First" });
    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => expect(resolveMore).toBeDefined());
    await user.selectOptions(screen.getByLabelText("Food type"), "Grill");
    await screen.findByRole("heading", { name: "Filtered" });
    await act(async () => { resolveMore?.({ data: [listing(2, "Old page", "Seafood", "North")], page: 2, page_size: 1, total_records: 2 }); });
    expect(screen.queryByRole("heading", { name: "Old page" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Filtered" })).toBeTruthy();
  });

  it("retains loaded listings and allows retry when loading another page fails", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const requested = Number(new URLSearchParams(path.split("?")[1]).get("page"));
        if (requested === 2 && attempts++ === 0) throw new Error("Page failed");
        return { data: [listing(requested, requested === 1 ? "First" : "Second", "Seafood", "North")],
          page: requested, page_size: 1, total_records: 2 } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "First" });
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Page failed");
    expect(screen.getByRole("heading", { name: "First" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByRole("heading", { name: "Second" })).toBeTruthy();
  });

  it("offers the next page rather than a false empty state when this page has no available stock", async () => {
    const user = userEvent.setup();
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) {
        const requested = Number(new URLSearchParams(path.split("?")[1]).get("page"));
        const item = listing(requested, requested === 1 ? "Full" : "Available", "Seafood", "North");
        if (requested === 1) item.available_portions = 0;
        return { data: [item], page: requested, page_size: 1, total_records: 2 } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    const loadMore = await screen.findByRole("button", { name: "Load more" });
    expect(screen.queryByRole("heading", { name: "No available donations match your filters." })).toBeNull();
    await user.click(loadMore);
    expect(await screen.findByRole("heading", { name: "Available" })).toBeTruthy();
  });

  it("keeps reservations disabled during penalty loading, failure, and retry", async () => {
    const user = userEvent.setup();
    let resolvePenalty: ((value: unknown) => void) | undefined;
    let calls = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        calls += 1;
        if (calls === 1) return new Promise<T>((_resolve, reject) => {
          resolvePenalty = () => reject(new Error("Penalty unavailable"));
        });
        return { blocked_until: null } as T;
      }
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    expect(reserve.disabled).toBe(true);
    await act(async () => { resolvePenalty?.(null); });
    expect(await screen.findByText(/reservation status cannot be verified/i)).toBeTruthy();
    expect(reserve.disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(reserve.disabled).toBe(false));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Disputes and penalties" }));
    await user.click(reserve);
    expect(screen.getByRole("button", { name: "Confirm Reserve" })).toBeTruthy();
  });

  it("shows the restriction end time and disables reservation", async () => {
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: "2030-01-02T10:00:00Z" } as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    expect((await screen.findByRole("alert")).textContent).toContain("02/01/2030");
    await screen.findByRole("heading", { name: "Available" });
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("rechecks an expired restriction and remains disabled until a successful response", async () => {
    const user = userEvent.setup();
    let checks = 0;
    let rejectRefresh: ((reason: Error) => void) | undefined;
    let resolveRefresh: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: "2020-01-02T10:00:00Z" } as T;
        if (checks === 2) return new Promise<T>((_resolve, reject) => { rejectRefresh = reject; });
        return new Promise<T>((resolve) => { resolveRefresh = (value) => resolve(value as T); });
      }
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    expect(reserve.disabled).toBe(true);
    await user.click(await screen.findByRole("button", { name: "Refresh status" }));
    await waitFor(() => expect(rejectRefresh).toBeDefined());
    expect(reserve.disabled).toBe(true);
    await act(async () => { rejectRefresh?.(new Error("Unavailable")); });
    expect(await screen.findByText(/reservation status cannot be verified/i)).toBeTruthy();
    expect(reserve.disabled).toBe(true);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(resolveRefresh).toBeDefined());
    expect(reserve.disabled).toBe(true);
    await act(async () => { resolveRefresh?.({ blocked_until: null }); });
    await waitFor(() => expect(reserve.disabled).toBe(false));
  });

  it("treats a malformed penalty response as unverified", async () => {
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return {} as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    expect(await screen.findByText(/reservation status cannot be verified/i)).toBeTruthy();
    await screen.findByRole("heading", { name: "Available" });
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("ignores an older penalty response after a refresh starts", async () => {
    const user = userEvent.setup();
    const pending: Array<(value: unknown) => void> = [];
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return new Promise<T>((resolve) => {
        pending.push((value) => resolve(value as T));
      });
      if (path === "/api/v1/reservations/12/cancel") return {} as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([reservation(12, 2, "RESERVED")]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const card = screen.getByText(/Reservation #12/).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found");
    await user.click(within(card).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(pending).toHaveLength(2));
    await act(async () => { pending[0]({ blocked_until: null }); });
    await screen.findByRole("heading", { name: "Available" });
    expect((screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { pending[1]({ blocked_until: "2030-01-02T10:00:00Z" }); });
    expect(await screen.findByRole("alert")).toBeTruthy();
  });

  it("disables an open reservation form while a refreshed penalty check is pending or restricted", async () => {
    const user = userEvent.setup();
    let checks = 0;
    let resolveRefresh: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: null } as T;
        return new Promise<T>((resolve) => { resolveRefresh = (value) => resolve(value as T); });
      }
      if (path === "/api/v1/reservations/12/cancel") return {} as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([reservation(12, 2, "RESERVED")]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Available", "Seafood", "North")]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    const reservationCard = screen.getByText(/Reservation #12/).closest(".card");
    if (!(reservationCard instanceof HTMLElement)) throw new Error("Reservation card not found");
    await user.click(within(reservationCard).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(resolveRefresh).toBeDefined());
    await screen.findByRole("heading", { name: "Available" });
    let confirm = screen.getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await act(async () => { resolveRefresh?.({ blocked_until: "2030-01-02T10:00:00Z" }); });
    await screen.findByRole("alert");
    confirm = screen.getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    expect(vi.mocked(apiRequest).mock.calls.some(([path]) => path === "/api/v1/reservations")).toBe(false);
  });
});
