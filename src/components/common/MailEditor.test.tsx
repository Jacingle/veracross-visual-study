import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MailEditor } from "./MailEditor";

afterEach(cleanup);

describe("text editor full screen", () => {
  it("pops out into a floating window with the same text and tools, and comes back", () => {
    const changed = vi.fn();
    render(<MailEditor compact label="Text" initial="<ol><li><i>This is my text block!</i></li></ol>" onChange={changed} />);
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    const win = screen.getByRole("dialog", { name: "Full screen editor" });
    expect(win.parentElement).toBe(document.body);
    expect(win).toHaveTextContent("This is my text block!");
    expect(win.querySelector('[role="toolbar"]')).not.toBeNull();
    // typing in the pop-out is kept, and survives going back
    const box = screen.getByRole("textbox", { name: "Text" });
    box.innerHTML = "<p>Edited in full screen</p>";
    fireEvent.input(box);
    expect(changed.mock.lastCall?.[0]).toBe("<p>Edited in full screen</p>");
    fireEvent.click(screen.getByRole("button", { name: "Close full screen" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("textbox", { name: "Text" })).toHaveTextContent("Edited in full screen");
  });

  it("closes with Escape", () => {
    render(<MailEditor compact label="Text" initial="<p>Hi</p>" onChange={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Full screen" }));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Text" }), { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
