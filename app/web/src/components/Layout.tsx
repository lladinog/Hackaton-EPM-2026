import { Link, Outlet } from "react-router-dom";

const SECTIONS = [
  { to: "/#pilar-1", label: "Pilar 1" },
  { to: "/#pilar-2", label: "Pilar 2" },
  { to: "/#pilar-3", label: "Pilar 3" },
  { to: "/#pilar-4", label: "Pilar 4" },
  { to: "/#pilar-5", label: "Pilar 5" },
];

export default function Layout() {
  return (
    <>
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <img className="brand-logo" src="/images/logo-epm.png" alt="EPM" />
            <span className="brand-title">Inteligencia Energética · EPM</span>
          </div>
          <nav className="nav" aria-label="Secciones">
            {SECTIONS.map((section) => (
              <Link key={section.to} to={section.to}>{section.label}</Link>
            ))}
          </nav>
          <div className="nav-actions">
            <Link className="btn btn-secondary nav-btn-emerald" to="/portafolio">Portafolio EPM</Link>
            <Link className="btn btn-primary nav-btn-blue" to="/analitica">Panel Analítico</Link>
            <Link className="btn btn-secondary nav-btn-emerald" to="/hogar">Ficha por Hogar</Link>
          </div>
        </div>
      </header>
      <div className="prototype-band">Prototipo – Hackatón Innóvate Grupo EPM 2026 · Datos de 22 hogares anonimizados · No es un sistema oficial de EPM</div>
      <main className="page">
        <Outlet />
      </main>
      <footer className="footer">Prototipo académico desarrollado para la Hackatón Innóvate Grupo EPM 2026.</footer>
    </>
  );
}
