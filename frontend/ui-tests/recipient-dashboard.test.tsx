import { render, screen, within } from "@testing-library/react";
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
    if (path.startsWith("/api/v1/listings?")) return page(listings) as T;
    if (path.startsWith("/api/v1/reservations/me?")) return page(reservations) as T;
    throw new Error(`Unexpected request: ${path}`);
  });
}

describe("recipient dashboard", () => {
  it("filters loaded listings by category and location", async () => {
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
    expect(screen.queryByRole("heading", { name: "North seafood" })).toBeNull();
    expect(screen.getByRole("heading", { name: "South bread" })).toBeTruthy();

    await user.type(screen.getByLabelText("Location"), "north");
    expect(screen.getByRole("heading", { name: "North bread" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "South bread" })).toBeNull();

    await user.clear(screen.getByLabelText("Location"));
    await user.type(screen.getByLabelText("Location"), "nowhere");
    expect(screen.getByRole("heading", { name: "No available donations match your filters." })).toBeTruthy();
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

  it("shows an API loading failure to the recipient", async () => {
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      throw new Error("Listings temporarily unavailable");
    });
    render(<RecipientDashboard />);

    expect((await screen.findByRole("alert")).textContent).toContain("Listings temporarily unavailable");
  });
});
