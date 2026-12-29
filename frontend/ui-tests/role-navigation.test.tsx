import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../src/App";
import { apiRequest } from "../src/api/client";
import { page, profile } from "./fixtures";
import type { UserProfile } from "../src/types/api";

vi.mock("../src/api/client", () => ({ apiRequest: vi.fn() }));

beforeEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("role navigation", () => {
  it.each([
    ["DONOR", "Donor Dashboard", "My Listings", "#my-listings"],
    ["RECIPIENT", "Recipient Dashboard", "Available Listings", "#available-listings"],
    ["ADMIN", "Admin Governance Panel", "Organizations", "#organizations"],
  ] as const)("shows the %s dashboard and its navigation", async (role, heading, link, target) => {
    vi.mocked(apiRequest).mockImplementation(async <T,>(path: string): Promise<T> => {
      let value: UserProfile | ReturnType<typeof page> | unknown[];
      if (path === "/api/v1/users/me") value = profile(role);
      else if (path === "/api/v1/reservations/disputes" || path === "/api/v1/admin/organizations") value = [];
      else if (path.startsWith("/api/v1/listings") || path.startsWith("/api/v1/reservations/me?")) value = page([]);
      else if (path === "/api/v1/reservations/me/penalty") return { blocked_until: null } as T;
      else throw new Error(`Unexpected request: ${path}`);
      return value as T;
    });

    render(<App />);

    expect(await screen.findByRole("heading", { name: heading })).toBeTruthy();
    const navigationLink = screen.getByRole("link", { name: link });
    expect(navigationLink.getAttribute("href")).toBe(target);
    expect(document.querySelector(target)).toBeTruthy();
    await userEvent.click(navigationLink);
    expect(window.location.hash).toBe(target);
  });

  it("redirects an unauthenticated user to sign in", async () => {
    vi.mocked(apiRequest).mockRejectedValue(new Error("Unauthorized"));
    render(<App />);

    expect(await screen.findByRole("heading", { name: "FoodLoop Sign In" })).toBeTruthy();
    expect(window.location.pathname).toBe("/login");
  });
});
