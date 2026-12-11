// Dev-only: renders the saved resume at full size, no app chrome, plus the print copy.
// Used by scripts/pdf-check.mjs. Not included in production builds (see App.jsx).
import { useSearchParams } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import Resume from '../templates/Resume.jsx';
import PrintResume from '../components/PrintResume.jsx';

export default function DevRender() {
  const { resume } = useResume();
  const [params] = useSearchParams();
  const tpl = params.get('tpl') || resume.templateId || 'A';
  const mode = params.get('mode') || 'full';
  return (
    <>
      <div id="dev-render"><Resume resume={resume} templateId={tpl} mode={mode} /></div>
      <PrintResume><Resume resume={resume} templateId={tpl} mode={mode} /></PrintResume>
    </>
  );
}
