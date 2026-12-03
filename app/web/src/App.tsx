import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Comparar from "./pages/Comparar";
import Ficha from "./pages/Ficha";
import Metodologia from "./pages/Metodologia";
import Panorama from "./pages/Panorama";
import Perfiles from "./pages/Perfiles";
import Estrategia from "./pages/Estrategia";
import Portafolio from "./pages/Portafolio";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Panorama />} />
        <Route path="perfiles" element={<Perfiles />} />
        <Route path="hogar" element={<Ficha />} />
        <Route path="hogar/:id" element={<Ficha />} />
        <Route path="comparar" element={<Comparar />} />
        <Route path="metodologia" element={<Metodologia />} />
        <Route path="portafolio" element={<Portafolio />} />
        <Route path="analitica" element={<Estrategia />} />
        <Route path="estrategia" element={<Estrategia />} />
        <Route path="*" element={<Panorama />} />
      </Route>
    </Routes>
  );
}
