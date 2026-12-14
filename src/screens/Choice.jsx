import { useNavigate } from 'react-router-dom';
import { useResume } from '../state/store.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Icon from '../components/Icon.jsx';

export default function Choice() {
  const navigate = useNavigate();
  const { update } = useResume();
  const go = (path) => { update((r) => { r.path = path; }); navigate(path === 'blank' ? '/blank' : '/build'); };
  return (
    <div className="screen">
      <PageHeader step="Step 3 of 7" title="How do you want to finish?">
        Your header and education are done. Pick a path. You can come back and switch.
      </PageHeader>
      <div className="choice-grid">
        <button type="button" className="choice-card" onClick={() => go('blank')}>
          <span className="choice-icon"><Icon name="file" size={22} /></span>
          <span className="choice-title">Download my blank template</span>
          <span className="choice-desc">Your header and education filled in, with the other sections labeled and empty, ready for you to finish on your own.</span>
        </button>
        <button type="button" className="choice-card choice-primary" onClick={() => go('build')}>
          <span className="choice-icon"><Icon name="edit" size={22} /></span>
          <span className="choice-title">Build it out</span>
          <span className="choice-desc">Add your experience and activities. AI can help turn your descriptions into bullet points if you want.</span>
        </button>
      </div>
      <div className="actions step-actions">
        <button type="button" className="btn btn-secondary" onClick={() => navigate('/info')}><Icon name="arrowLeft" size={16} /> Back</button>
      </div>
    </div>
  );
}
