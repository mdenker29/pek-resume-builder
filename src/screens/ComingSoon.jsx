import { Link } from 'react-router-dom';
import PageHeader from '../components/PageHeader.jsx';

export default function ComingSoon() {
  return (
    <div className="screen">
      <PageHeader step="Step 4 of 5" title="Experience">
        Add your jobs, leadership, research and activities, then write bullets yourself or let AI draft them for your approval.
      </PageHeader>
      <div className="panel empty-state">
        <h2>Coming in the next build step</h2>
        <p className="muted">Entries, bullet editing and AI drafting land in step 2–3. For now you can download your blank template.</p>
        <Link className="btn btn-secondary" to="/blank">Go to blank template</Link>
      </div>
    </div>
  );
}
