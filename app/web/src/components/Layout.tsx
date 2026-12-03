import { NavLink, Outlet } from "react-router-dom";

const LINKS = [
  { to: "/", label: "Panorama", end: true },
  { to: "/perfiles", label: "Perfiles de consumo" },
  { to: "/hogar", label: "Ficha del hogar" },
  { to: "/comparar", label: "Comparar" },
  { to: "/metodologia", label: "Metodología" },
  { to: "/estrategia", label: "El Niño y Portafolio" },
];

export default function Layout() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <span className="brand-title">Inteligencia Energética del Hogar</span>
            <span className="brand-sub">ICE · Salud de pago · Perfiles de consumo</span>
          </div>
          <nav className="nav" aria-label="Secciones">
            {LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end}>{l.label}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <div className="prototype-band">Prototipo – Hackatón Innóvate Grupo EPM 2026 · Datos anonimizados de 22 hogares · No es un sistema oficial de EPM</div>
      <main className="page">
        <Outlet />
      </main>
      <footer className="footer">Prototipo académico desarrollado para la Hackatón Innóvate Grupo EPM 2026.</footer>
    </>
  );
}
