// Runtime validation coverage for the section navigation.
// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import Layout from "./Layout";

afterEach(cleanup);

describe("Layout section navigation", () => {
  it("renders section anchors and the three destination actions", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<p>Inicio</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Inteligencia Energética · EPM")).toBeTruthy();
    expect(screen.getByRole("img", { name: "EPM" }).getAttribute("src")).toBe("/images/logo-epm.png");
    expect(screen.getByRole("link", { name: "Pilar 1" }).getAttribute("href")).toBe("/#pilar-1");
    expect(screen.getByRole("link", { name: "Pilar 2" }).getAttribute("href")).toBe("/#pilar-2");
    expect(screen.getByRole("link", { name: "Pilar 3" }).getAttribute("href")).toBe("/#pilar-3");
    expect(screen.getByRole("link", { name: "Pilar 4" }).getAttribute("href")).toBe("/#pilar-4");
    expect(screen.getByRole("link", { name: "Pilar 5" }).getAttribute("href")).toBe("/#pilar-5");
    expect(screen.getByRole("link", { name: "Portafolio EPM" }).getAttribute("href")).toBe("/portafolio");
    expect(screen.getByRole("link", { name: "Panel Analítico" }).getAttribute("href")).toBe("/analitica");
    expect(screen.getByRole("link", { name: "Ficha por Hogar" }).getAttribute("href")).toBe("/hogar");
    expect(screen.getByText("Prototipo académico desarrollado para la Hackatón Innóvate Grupo EPM 2026.")).toBeTruthy();
  });
});
