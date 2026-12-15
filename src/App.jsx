import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useResume } from './state/store.jsx';
import { validateInfo } from './lib/validate.js';
import Layout from './components/Layout.jsx';
import Landing from './screens/Landing.jsx';
import PickTemplate from './screens/PickTemplate.jsx';
import Info from './screens/Info.jsx';
import Choice from './screens/Choice.jsx';
import Download from './screens/Download.jsx';
import Build from './screens/Build.jsx';
import Skills from './screens/Skills.jsx';
import Review from './screens/Review.jsx';
import Import from './screens/Import.jsx';
import Match from './screens/Match.jsx';
import Versions from './screens/Versions.jsx';
import { lazy, Suspense } from 'react';

// Dev-only full-size render for PDF tests; import.meta.env.DEV is false in production, so this is dropped.
const DevRender = import.meta.env.DEV ? lazy(() => import('./screens/DevRender.jsx')) : null;

/** Sends people back a step if they skipped something required (e.g. opened /choice directly). */
function Guard({ need, children }) {
  const { resume } = useResume();
  if (!resume.templateId) return <Navigate to="/template" replace />;
  if (need === 'info' && Object.keys(validateInfo(resume.contact, resume.education[0])).length) {
    return <Navigate to="/info" replace />;
  }
  return children;
}

function RememberRoute() {
  const { pathname } = useLocation();
  const { update } = useResume();
  useEffect(() => {
    if (pathname !== '/') update((r) => { r.lastRoute = pathname; });
    window.scrollTo(0, 0);
  }, [pathname, update]);
  return null;
}

export default function App() {
  return (
    <>
      <RememberRoute />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route element={<Layout />}>
          <Route path="/template" element={<PickTemplate />} />
          <Route path="/import" element={<Import />} />
          <Route path="/versions" element={<Versions />} />
          <Route path="/match" element={<Guard need="info"><Match /></Guard>} />
          <Route path="/info" element={<Guard><Info /></Guard>} />
          <Route path="/choice" element={<Guard need="info"><Choice /></Guard>} />
          <Route path="/blank" element={<Guard need="info"><Download mode="blank" /></Guard>} />
          <Route path="/build" element={<Guard need="info"><Build /></Guard>} />
          <Route path="/review" element={<Guard need="info"><Review /></Guard>} />
          <Route path="/skills" element={<Guard need="info"><Skills /></Guard>} />
          <Route path="/download" element={<Guard need="info"><Download mode="full" /></Guard>} />
        </Route>
        {DevRender && <Route path="/dev/render" element={<Suspense fallback={null}><DevRender /></Suspense>} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
