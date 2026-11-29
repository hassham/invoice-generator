import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LoggedOutPanel } from "./components/LoggedOutPanel";

describe("LoggedOutPanel", () => {
  it("confirms the logout and offers sign in, the home page or closing the tab", () => {
    const close = vi.spyOn(window, "close");
    render(<LoggedOutPanel />);

    expect(screen.getByRole("heading", { level: 1, name: "You\u2019re logged out" })).toBeInTheDocument();
    expect(screen.getByText(/Logout completed successfully/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in again" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Go to home page" })).toHaveAttribute("href", "/");
    expect(screen.getByText(/close this browser tab/)).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });
});
