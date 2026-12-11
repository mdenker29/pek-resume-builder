import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import Resume from '../../src/templates/Resume.jsx';
import { sampleResume, emptyResume } from '../../src/state/defaults.js';
import { TEMPLATE_IDS } from '../../src/templates/configs.js';

function filled() {
  const r = emptyResume();
  r.contact = { fullName: 'Sam Lee', email: 'sam@umich.edu', phone: '(555) 123-4567', street: '', cityState: 'Ann Arbor, MI', linkedin: 'linkedin.com/in/samlee', website: '' };
  Object.assign(r.education[0], { school: 'University of Michigan', location: 'Ann Arbor, MI', degree: 'B.S.', major: 'Kinesiology', gradMonth: 5, gradYear: 2029, gpa: '3.8' });
  return r;
}

describe.each(TEMPLATE_IDS)('template %s', (id) => {
  it('renders the sample with every part', () => {
    const { container } = render(<Resume resume={sampleResume()} templateId={id} />);
    expect(container.querySelector('.r-name')).toHaveTextContent('Your Name');
    expect(container.querySelectorAll('.r-bullets li').length).toBeGreaterThan(4);
    expect(container.textContent).toMatch(/Skills:/);
  });

  it('blank mode: header + education filled, other sections labeled and empty', () => {
    const { container } = render(<Resume resume={filled()} templateId={id} mode="blank" />);
    expect(container.textContent).toContain('Sam Lee');
    expect(container.textContent).toContain('University of Michigan');
    expect(container.textContent).toContain('3.80');
    const headings = [...container.querySelectorAll('.r-heading')].map((h) => h.textContent);
    expect(headings.length).toBeGreaterThanOrEqual(3);
    expect(headings[0]).toMatch(/education/i);
    expect(container.querySelectorAll('.r-bullets li')).toHaveLength(0);
    // placeholders are marked so they are hidden from print and screen readers
    container.querySelectorAll('.r-placeholder').forEach((p) => expect(p).toHaveAttribute('aria-hidden', 'true'));
  });

  it('drops empty contact items and their separators', () => {
    const r = filled();
    r.contact.phone = ''; r.contact.linkedin = '';
    const { container } = render(<Resume resume={r} templateId={id} />);
    const line = container.querySelector('.r-contact').textContent;
    expect(line).not.toMatch(/^\s*[|•]|[|•]\s*$|[|•]\s*[|•]/);
  });
});

it('keeps the same data when switching templates', () => {
  const r = sampleResume();
  const texts = TEMPLATE_IDS.map((id) => [...render(<Resume resume={r} templateId={id} />).container.querySelectorAll('.r-bullets li')].map((li) => li.textContent));
  expect(texts[1]).toEqual(texts[0]);
  expect(texts[2]).toEqual(texts[0]);
});

describe.each(TEMPLATE_IDS)('interests toggle, template %s', (id) => {
  it('shows Interests by default and hides it when turned off (full and blank)', () => {
    const r = sampleResume();
    expect(render(<Resume resume={r} templateId={id} />).container.textContent).toContain('Interests:');
    r.options.showInterests = false;
    expect(render(<Resume resume={r} templateId={id} />).container.textContent).not.toContain('Interests:');
    expect(render(<Resume resume={r} templateId={id} mode="blank" />).container.textContent).not.toContain('Interests:');
    expect(render(<Resume resume={r} templateId={id} />).container.textContent).toContain('Skills:');
  });
});

describe.each(TEMPLATE_IDS)('minor toggle, template %s', (id) => {
  it('prints the minor only when "I have a minor" is on', () => {
    const r = filled();
    r.education[0].minor = 'Business';
    r.education[0].hasMinor = true;
    expect(render(<Resume resume={r} templateId={id} />).container.textContent).toContain('Business');
    r.education[0].hasMinor = false;
    expect(render(<Resume resume={r} templateId={id} />).container.textContent).not.toContain('Business');
  });
});
