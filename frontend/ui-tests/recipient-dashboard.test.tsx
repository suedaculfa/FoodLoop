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

function localInput(date: Date): string {
  const part = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T${part(date.getHours())}:${part(date.getMinutes())}`;
}

describe("recipient dashboard", () => {
  it("shows decorative category bands for known, legacy, and unknown categories", async () => {
    const categories = [
      ["Fast Food", "lunch_dining"],
      ["Traditional Food", "dinner_dining"],
      ["Seafood", "set_meal"],
      ["Grill", "outdoor_grill"],
      ["Homemade Food", "soup_kitchen"],
      ["Street Food", "takeout_dining"],
      ["Legacy · Bakery & Pastry", "bakery_dining"],
      [" dessert ", "icecream"],
      ["Meat", "kebab_dining"],
      ["Bakery", "bakery_dining"],
      ["Produce", "eco"],
      ["Non-perishable", "inventory_2"],
      ["Dairy", "egg_alt"],
      ["Prepared meals", "dinner_dining"],
      ["Other cuisine", "restaurant"],
      ["", "restaurant"],
    ];
    mockRecipientRequests(categories.map(([category], index) =>
      listing(index + 1, `Item ${index + 1}`, category, "North")
    ), []);
    render(<RecipientDashboard />);

    await screen.findByRole("heading", { name: "Item 1" });
    await waitFor(() => {
      categories.forEach(([category, icon], index) => {
        const card = screen.getByRole("heading", { name: `Item ${index + 1}` }).closest(".card");
        if (!(card instanceof HTMLElement)) throw new Error("Listing card not found");
        const artwork = within(card).getByTestId("category-artwork");
        expect(artwork.getAttribute("aria-hidden")).toBe("true");
        expect(artwork.textContent?.trim()).toBe(icon);
        if (category.trim()) expect(card.textContent).toContain(category);
      });
    });
  });

  it("keeps the category band but hides icon text until the font loads and if loading fails", async () => {
    let rejectFont: (reason: Error) => void = () => { throw new Error("Font request was not started"); };
    vi.mocked(document.fonts.load).mockReturnValue(new Promise((_, reject) => { rejectFont = reject; }));
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockRecipientRequests([listing(1, "Bread", "Bakery", "North")], []);
    render(<RecipientDashboard />);

    const artwork = await screen.findByTestId("category-artwork");
    expect(artwork.textContent).toBe("");
    await act(async () => { rejectFont(new Error("Font unavailable")); });
    expect(artwork.textContent).toBe("");
    expect(artwork.style.backgroundColor).not.toBe("");
    const card = artwork.closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Listing card not found");
    expect(within(card).getByText(/Bakery/)).toBeTruthy();
    expect(warning).toHaveBeenCalledWith(
      "Material Symbols font could not load; category icons are hidden.", expect.any(Error)
    );
    warning.mockRestore();
  });

  it.each(["missing font", "missing font API"])("keeps icon text hidden with %s", async (failure) => {
    if (failure === "missing font") {
      vi.mocked(document.fonts.load).mockResolvedValue([]);
    } else {
      Object.defineProperty(document, "fonts", { configurable: true, value: undefined });
    }
    const warning = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockRecipientRequests([listing(1, "Bread", "Bakery", "North")], []);
    render(<RecipientDashboard />);

    const artwork = await screen.findByTestId("category-artwork");
    await waitFor(() => expect(warning).toHaveBeenCalled());
    expect(artwork.textContent).toBe("");
    expect(artwork.style.backgroundColor).not.toBe("");
    warning.mockRestore();
  });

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

  it("removes empty location prefixes from cards and the reservation modal", async () => {
    const user = userEvent.setup();
    mockRecipientRequests([
      listing(1, "Bread", "Bakery", " /  — Acibadem Mah. 12"),
      listing(2, "Soup", "Homemade Food", "Istanbul / Kadikoy — Market Street"),
    ], []);
    render(<RecipientDashboard />);

    const card = (await screen.findByRole("heading", { name: "Bread" })).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Listing card not found");
    expect(within(card).getByText("Location:").parentElement?.textContent).toBe("Location: Acibadem Mah. 12");
    expect(screen.getByText("Istanbul / Kadikoy — Market Street")).toBeTruthy();
    const reserve = within(card).getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
    expect(within(dialog).getByText("Acibadem Mah. 12")).toBeTruthy();
    expect(within(dialog).queryByText(/\/\s*—/)).toBeNull();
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
    expect(screen.getByRole("heading", { name: "Already reserved" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Reservation" })).toBeTruthy();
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
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Date.now() + 2 * 86400000);
    item.pickup_deadline = deadline.toISOString();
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
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    fireEvent.change(screen.getByLabelText(/Pickup date and time/), {
      target: { value: localInput(deadline) },
    });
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
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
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
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Date.now() + 2 * 86400000);
    item.pickup_deadline = deadline.toISOString();
    let checks = 0;
    let resolveRefresh: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 1) return { blocked_until: null } as T;
        return new Promise<T>((resolve) => { resolveRefresh = (value) => resolve(value as T); });
      }
      if (path === "/api/v1/reservations") throw new Error("Reservation rejected");
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByRole("heading", { name: "Available" });
    const reserve = screen.getByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    fireEvent.change(screen.getByLabelText(/Pickup date and time/), {
      target: { value: localInput(deadline) },
    });
    await user.click(screen.getByRole("button", { name: "Confirm Reserve" }));
    expect(await screen.findByText("Reservation rejected")).toBeTruthy();
    await waitFor(() => expect(resolveRefresh).toBeDefined());
    await screen.findByRole("heading", { name: "Available", level: 4 });
    let confirm = screen.getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    await act(async () => { resolveRefresh?.({ blocked_until: "2030-01-02T10:00:00Z" }); });
    await screen.findByText(/3 no-shows in 30 days/i);
    confirm = screen.getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    expect(vi.mocked(apiRequest).mock.calls.filter(([path]) => path === "/api/v1/reservations")).toHaveLength(1);
  });

  it("validates partial reservation fields inline and submits a deadline-equal UTC pickup", async () => {
    const user = userEvent.setup();
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Math.floor((Date.now() + 2 * 86400000) / 60000) * 60000);
    item.pickup_deadline = deadline.toISOString();
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      if (path === "/api/v1/reservations") return {} as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    const reserve = await screen.findByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
    expect(within(dialog).getByText(item.pickup_location)).toBeTruthy();
    expect(within(dialog).getByText(/UTC[+-]\d\d:\d\d/)).toBeTruthy();
    const portions = within(dialog).getByLabelText(/Portions \(max/);
    const time = within(dialog).getByLabelText(/Pickup date and time/);
    expect((within(dialog).getByRole("button", { name: "Decrease portions" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(within(dialog).getByRole("button", { name: "Increase portions" }));
    expect((portions as HTMLInputElement).value).toBe("2");
    fireEvent.change(portions, { target: { value: "0" } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    expect(within(dialog).getByText("Enter a positive whole number of portions.")).toBeTruthy();
    expect(within(dialog).getByText("Enter a valid pickup date and time.")).toBeTruthy();
    fireEvent.change(portions, { target: { value: "4" } });
    fireEvent.change(time, { target: { value: localInput(new Date(Date.now() - 600000)) } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    expect(within(dialog).getByText("Only 3 portion(s) left.")).toBeTruthy();
    expect(within(dialog).getByText("Pickup time must be in the future.")).toBeTruthy();
    expect(portions.getAttribute("aria-invalid")).toBe("true");
    expect(time.getAttribute("aria-invalid")).toBe("true");
    fireEvent.change(portions, { target: { value: "2" } });
    fireEvent.change(time, { target: { value: localInput(new Date(deadline.getTime() + 60000)) } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    expect(within(dialog).getByText("Pickup time cannot be after the listing deadline.")).toBeTruthy();
    expect(vi.mocked(apiRequest).mock.calls.some(([path]) => path === "/api/v1/reservations")).toBe(false);
    fireEvent.change(time, { target: { value: localInput(deadline) } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
      path === "/api/v1/reservations" && options?.method === "POST" &&
      options.body === JSON.stringify({ listing_id: 1, reserved_portions: 2, scheduled_pickup_at: deadline.toISOString() })
    )).toBe(true));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps server errors inside the modal and returns focus on close", async () => {
    const user = userEvent.setup();
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Math.floor((Date.now() + 2 * 86400000) / 60000) * 60000);
    item.pickup_deadline = deadline.toISOString();
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      if (path === "/api/v1/reservations") throw new Error("Stock changed");
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    const reserve = await screen.findByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
    fireEvent.change(within(dialog).getByLabelText(/Pickup date and time/), { target: { value: localInput(deadline) } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    expect((await within(dialog).findByRole("alert")).textContent).toContain("Stock changed");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(reserve);
  });

  it("associates a server pickup validation error with the pickup field", async () => {
    const user = userEvent.setup();
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Math.floor((Date.now() + 2 * 86400000) / 60000) * 60000);
    item.pickup_deadline = deadline.toISOString();
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      if (path === "/api/v1/reservations") throw new Error("Scheduled pickup time must be in the future");
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    const reserve = await screen.findByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
    const time = within(dialog).getByLabelText(/Pickup date and time/);
    fireEvent.change(time, { target: { value: localInput(deadline) } });
    await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
    const error = await within(dialog).findByText("Scheduled pickup time must be in the future");
    expect(time.getAttribute("aria-invalid")).toBe("true");
    expect(time.getAttribute("aria-describedby")).toContain(error.id);
  });

  it("retains the pickup date on portion-only edits and sends an explicitly changed date", async () => {
    const user = userEvent.setup();
    const original = reservation(11, 1, "RESERVED");
    original.scheduled_pickup_at = "2030-01-05T10:15:00Z";
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/reservations/me?")) return page([original]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path === "/api/v1/reservations/11") return original as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    let card = (await screen.findByText(/Reservation #11/)).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found");
    await user.click(within(card).getByRole("button", { name: "Edit" }));
    const originalLocal = localInput(new Date(original.scheduled_pickup_at));
    expect((within(card).getByLabelText(/Pickup date and time/) as HTMLInputElement).value).toBe(originalLocal);
    fireEvent.change(within(card).getByLabelText("Portions"), { target: { value: "2" } });
    await user.click(within(card).getByRole("button", { name: "Update Reservation" }));
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
      path === "/api/v1/reservations/11" && options?.body === JSON.stringify({ reserved_portions: 2 })
    )).toBe(true));
    card = (await screen.findByText(/Reservation #11/)).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found after refresh");
    await user.click(within(card).getByRole("button", { name: "Edit" }));
    const changed = "2030-01-07T13:30";
    fireEvent.change(within(card).getByLabelText(/Pickup date and time/), { target: { value: changed } });
    await user.click(within(card).getByRole("button", { name: "Update Reservation" }));
    await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
      path === "/api/v1/reservations/11" && options?.body === JSON.stringify({
        reserved_portions: 1, scheduled_pickup_at: new Date(changed).toISOString(),
      })
    )).toBe(true));
  });

  it("routes an available listing with an active reservation to its editor", async () => {
    const user = userEvent.setup();
    const active = reservation(11, 1, "RESERVED");
    const item = listing(1, "Already reserved", "Seafood", "North");
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      if (path === "/api/v1/listings/1") return item as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        return page([active]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #11/);
    await user.click(await screen.findByRole("button", { name: "Edit Reservation" }));
    expect(await screen.findByRole("button", { name: "Update Reservation" })).toBeTruthy();
    expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
      path === "/api/v1/reservations" && options?.method === "POST"
    )).toBe(false);
  });

  it("filters and loads reservation pages while retaining listing edit access", async () => {
    const user = userEvent.setup();
    const active = reservation(11, 1, "RESERVED");
    const completed = [reservation(12, 2, "COMPLETED"), reservation(13, 3, "COMPLETED")];
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([listing(1, "Already reserved", "Seafood", "North")]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (params.get("status") === "COMPLETED") {
          const current = Number(params.get("page"));
          return { data: [completed[current - 1]], page: current, page_size: 1, total_records: 2 } as T;
        }
        return page([active]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #11/);
    await user.selectOptions(screen.getByLabelText("Reservation status"), "COMPLETED");
    expect(await screen.findByText(/Reservation #12/)).toBeTruthy();
    expect(screen.queryByText(/Reservation #11/)).toBeNull();
    expect(screen.getByRole("button", { name: "Edit Reservation" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Load more reservations" }));
    expect(await screen.findByText(/Reservation #13/)).toBeTruthy();
    expect(screen.getAllByText(/Reservation #12/)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Load more reservations" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "My Reservations" }));
    expect(vi.mocked(apiRequest).mock.calls.some(([path]) => {
      const params = new URLSearchParams(path.split("?")[1]);
      return path.startsWith("/api/v1/reservations/me?") && params.get("status") === "COMPLETED" && params.get("page") === "2";
    })).toBe(true);
  });

  it("keeps visible reservation details when the later guard response excludes them", async () => {
    const user = userEvent.setup();
    let resolveGuard: ((value: unknown) => void) | undefined;
    const completed = reservation(22, 2, "COMPLETED");
    const detail = listing(2, "Completed listing", "Seafood", "North");
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path === "/api/v1/listings/2") return detail as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (!params.has("status")) return new Promise<T>((resolve) => {
          resolveGuard = (value) => resolve(value as T);
        });
        if (params.get("status") === "COMPLETED") return page([completed]) as T;
        return page([]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText("You have no reservations yet.");
    await user.selectOptions(screen.getByLabelText("Reservation status"), "COMPLETED");
    expect(await screen.findByText(/Reservation #22.*Completed listing/)).toBeTruthy();
    await act(async () => { resolveGuard?.(page([])); });
    expect(screen.getByText(/Reservation #22.*Completed listing/)).toBeTruthy();
  });

  it("ignores stale reservation pages after a status filter change", async () => {
    const user = userEvent.setup();
    let resolveMore: ((value: unknown) => void) | undefined;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (params.get("status") === "ALL" && params.get("page") === "2") {
          return new Promise<T>((resolve) => { resolveMore = (value) => resolve(value as T); });
        }
        if (params.get("status") === "ALL") return { data: [reservation(11, 1, "RESERVED")], page: 1, page_size: 1, total_records: 2 } as T;
        if (params.get("status") === "COMPLETED") return page([reservation(12, 2, "COMPLETED")]) as T;
        return page([]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #11/);
    await user.click(screen.getByRole("button", { name: "Load more reservations" }));
    await waitFor(() => expect(resolveMore).toBeDefined());
    await user.selectOptions(screen.getByLabelText("Reservation status"), "COMPLETED");
    await screen.findByText(/Reservation #12/);
    await act(async () => { resolveMore?.({ data: [reservation(13, 3, "RESERVED")], page: 2, page_size: 1, total_records: 2 }); });
    expect(screen.queryByText(/Reservation #13/)).toBeNull();
    expect(screen.getByText(/Reservation #12/)).toBeTruthy();
  });

  it("retains reservations and retries a failed next-page request", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (!params.has("status")) return page([]) as T;
        const current = Number(params.get("page"));
        if (current === 2 && attempts++ === 0) throw new Error("Reservations page failed");
        return { data: [reservation(current, current, "RESERVED")], page: current, page_size: 1, total_records: 2 } as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #1/);
    await user.click(screen.getByRole("button", { name: "Load more reservations" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Reservations page failed");
    expect(screen.getByText(/Reservation #1/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Load more reservations" }));
    expect(await screen.findByText(/Reservation #2/)).toBeTruthy();
  });

  it("allows retry when the initial reservation list fails", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        const params = new URLSearchParams(path.split("?")[1]);
        if (!params.has("status")) return page([]) as T;
        if (attempts++ === 0) throw new Error("Reservation list unavailable");
        return page([reservation(12, 1, "RESERVED")]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    expect((await screen.findByRole("alert")).textContent).toContain("Reservation list unavailable");
    await user.click(screen.getByRole("button", { name: "Retry reservations" }));
    expect(await screen.findByText(/Reservation #12/)).toBeTruthy();
  });

  it("retries a failed first-page refresh after a cancellation", async () => {
    const user = userEvent.setup();
    let attempts = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      if (path.startsWith("/api/v1/listings?")) return page([]) as T;
      if (path === "/api/v1/reservations/12/cancel") return {} as T;
      if (path.startsWith("/api/v1/reservations/me?")) {
        if (!new URLSearchParams(path.split("?")[1]).has("status")) return page([]) as T;
        attempts += 1;
        if (attempts === 2) throw new Error("Refresh failed");
        return page([reservation(12, 1, attempts === 1 ? "RESERVED" : "CANCELLED")]) as T;
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    await screen.findByText(/Reservation #12/);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Refresh failed");
    await user.click(screen.getByRole("button", { name: "Retry reservations" }));
    const card = screen.getByText(/Reservation #12/).closest(".card");
    if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found");
    expect(await within(card).findByText("Cancelled")).toBeTruthy();
  });

  it("requires an explicit offset for repeated local pickup times", async () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = "America/New_York";
    const now = vi.spyOn(Date, "now").mockReturnValue(new Date("2029-01-01T00:00:00Z").getTime());
    try {
      const user = userEvent.setup();
      const item = listing(1, "Available", "Seafood", "North");
      item.pickup_deadline = "2030-11-04T00:00:00Z";
      vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
        if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
        if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
        if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
        if (path === "/api/v1/reservations") return {} as T;
        throw new Error(`Unexpected request: ${path}`);
      });
      render(<RecipientDashboard />);
      const reserve = await screen.findByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
      await waitFor(() => expect(reserve.disabled).toBe(false));
      await user.click(reserve);
      const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
      const time = within(dialog).getByLabelText(/Pickup date and time/);
      fireEvent.change(time, { target: { value: "2030-03-10T02:15" } });
      await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
      expect(within(dialog).getByText("Enter a valid pickup date and time.")).toBeTruthy();
      fireEvent.change(time, { target: { value: "2030-11-03T01:45" } });
      const occurrence = within(dialog).getByLabelText("Pickup time occurrence");
      expect(within(occurrence).getByRole("option", { name: "UTC-04:00" })).toBeTruthy();
      expect(within(occurrence).getByRole("option", { name: "UTC-05:00" })).toBeTruthy();
      await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
      expect(within(dialog).getByText("Choose which occurrence of this local time to use.")).toBeTruthy();
      await user.selectOptions(occurrence, "2030-11-03T06:45:00.000Z");
      await user.click(within(dialog).getByRole("button", { name: "Confirm Reserve" }));
      await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
        path === "/api/v1/reservations" && options?.body === JSON.stringify({
          listing_id: 1, reserved_portions: 1, scheduled_pickup_at: "2030-11-03T06:45:00.000Z",
        })
      )).toBe(true));
    } finally {
      now.mockRestore();
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    }
  });

  it("can edit an ambiguous pickup to the other occurrence without changing its local time", async () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = "America/New_York";
    try {
      const user = userEvent.setup();
      const original = reservation(11, 1, "RESERVED");
      original.scheduled_pickup_at = "2030-11-03T05:45:00.000Z";
      vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
        if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
        if (path.startsWith("/api/v1/reservations/me?")) return page([original]) as T;
        if (path.startsWith("/api/v1/listings?")) return page([]) as T;
        if (path === "/api/v1/reservations/11") return original as T;
        throw new Error(`Unexpected request: ${path}`);
      });
      render(<RecipientDashboard />);
      const card = (await screen.findByText(/Reservation #11/)).closest(".card");
      if (!(card instanceof HTMLElement)) throw new Error("Reservation card not found");
      await user.click(within(card).getByRole("button", { name: "Edit" }));
      await user.selectOptions(within(card).getByLabelText("Pickup time occurrence"), "2030-11-03T06:45:00.000Z");
      await user.click(within(card).getByRole("button", { name: "Update Reservation" }));
      await waitFor(() => expect(vi.mocked(apiRequest).mock.calls.some(([path, options]) =>
        path === "/api/v1/reservations/11" && options?.body === JSON.stringify({
          reserved_portions: 1, scheduled_pickup_at: "2030-11-03T06:45:00.000Z",
        })
      )).toBe(true));
    } finally {
      if (previousTimezone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimezone;
    }
  });

  it("allows a failed penalty refresh to recover from inside the modal", async () => {
    const user = userEvent.setup();
    const item = listing(1, "Available", "Seafood", "North");
    const deadline = new Date(Date.now() + 2 * 86400000);
    item.pickup_deadline = deadline.toISOString();
    let checks = 0;
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") {
        checks += 1;
        if (checks === 2) throw new Error("Penalty unavailable");
        return { blocked_until: null } as T;
      }
      if (path === "/api/v1/reservations") throw new Error("Reservation rejected");
      if (path.startsWith("/api/v1/reservations/me?")) return page([]) as T;
      if (path.startsWith("/api/v1/listings?")) return page([item]) as T;
      throw new Error(`Unexpected request: ${path}`);
    });
    render(<RecipientDashboard />);
    const reserve = await screen.findByRole("button", { name: "Reserve Portions" }) as HTMLButtonElement;
    await waitFor(() => expect(reserve.disabled).toBe(false));
    await user.click(reserve);
    fireEvent.change(screen.getByLabelText(/Pickup date and time/), {
      target: { value: localInput(deadline) },
    });
    await user.click(screen.getByRole("button", { name: "Confirm Reserve" }));
    const dialog = screen.getByRole("dialog", { name: "Make a Reservation" });
    const retry = await within(dialog).findByRole("button", { name: "Try again" });
    expect((within(dialog).getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement).disabled).toBe(true);
    await user.click(retry);
    await waitFor(() => expect((within(dialog).getByRole("button", { name: "Confirm Reserve" }) as HTMLButtonElement).disabled).toBe(false));
  });
});
