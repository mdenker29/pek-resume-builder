// Builds tests/fixtures/import/*.pdf: fictional resumes in many common layouts, used to test the importer
// against formats other than our own templates. Run: node scripts/make-import-fixtures.mjs (needs Playwright).
// Word fixtures come from scripts/make-import-fixtures-docx.py.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const OUT = 'tests/fixtures/import';
fs.mkdirSync(OUT, { recursive: true });

const page = (css, body) => `<!doctype html><html><head><style>
@page { size: letter; margin: 0.6in; } body { font: 10.5pt 'Liberation Serif', 'Times New Roman', serif; margin: 0; }
.row { display: flex; justify-content: space-between; } ul { margin: 2pt 0 6pt; } li { margin: 0; } p { margin: 0; } ${css}
</style></head><body>${body}</body></html>`;

const FIXTURES = {
  // 1. Classic: org/location, role/dates, caps headings with rules, text bullets
  classic: page('h2 { font-size: 11pt; border-bottom: 1px solid #000; margin: 8pt 0 3pt; } h1 { text-align: center; margin: 0; } .c { text-align: center; } ul { list-style: none; padding-left: 12pt; }',
    `<h1>Priya Natarajan</h1><p class="c">Columbus, OH | (555) 201-3344 | priya.n@example.edu | linkedin.com/in/priyan</p>
    <h2>EDUCATION</h2><div class="row"><b>Ohio State University</b><span>Columbus, OH</span></div>
    <div class="row"><i>Bachelor of Science in Kinesiology, Minor in Nutrition</i><i>Expected May 2027</i></div><p>GPA: 3.72/4.00 | Dean's List</p>
    <p>Relevant Coursework: Exercise Physiology, Biomechanics, Anatomy</p>
    <h2>EXPERIENCE</h2><div class="row"><b>Buckeye Physical Therapy</b><span>Columbus, OH</span></div><div class="row"><i>Rehab Aide</i><i>May 2025 – Present</i></div>
    <ul><li>• Set up treatment areas for 30+ patients per day</li><li>• Guided patients through home exercise programs under licensed PT supervision, recording progress in the clinic's EMR system for every visit</li></ul>
    <div class="row"><b>RecSports</b><span>Columbus, OH</span></div><div class="row"><i>Fitness Instructor</i><i>Aug 2024 – Apr 2025</i></div>
    <ul><li>• Taught 3 weekly cycling classes of 25 students</li></ul>
    <h2>LEADERSHIP</h2><div class="row"><b>Pre-PT Club</b><span>Columbus, OH</span></div><div class="row"><i>Treasurer</i><i>Jan 2025 – Present</i></div>
    <ul><li>• Managed a $4,000 annual budget</li></ul>
    <h2>SKILLS</h2><p>Skills: CPR/AED, Excel, SPSS</p><p>Interests: Running, Cooking</p>`),

  // 2. "Role | Organization" on one line, dates right, no locations, Title Case headings, real list bullets
  roleOrgLine: page('h2 { font-size: 12pt; margin: 10pt 0 2pt; color: #1a3d6d; } h1 { margin: 0; font-size: 20pt; } ul { padding-left: 16pt; }',
    `<h1>Marcus Webb</h1><p>marcus.webb@example.edu · 555-410-2288 · Austin, TX</p>
    <h2>Education</h2><div class="row"><span><b>University of Texas at Austin</b>, B.A. in Economics</span><span>2022 – 2026</span></div><p>GPA 3.5</p>
    <h2>Experience</h2><div class="row"><span><b>Financial Analyst Intern</b> | Dell Technologies</span><span>Jun 2025 – Aug 2025</span></div>
    <ul><li>Built pricing models in Excel for 12 product lines</li><li>Presented findings to the regional finance team</li></ul>
    <div class="row"><span><b>Research Assistant</b> | UT Economics Department</span><span>Sep 2024 – Present</span></div>
    <ul><li>Cleaned survey data for 2,000 respondents in Stata</li></ul>
    <h2>Activities</h2><div class="row"><span><b>Member</b> | Longhorn Investment Club</span><span>2023 – Present</span></div><ul><li>Pitched 2 stocks to the portfolio committee</li></ul>
    <h2>Skills</h2><ul><li>Technical: Excel, Stata, Python</li><li>Languages: Spanish (fluent)</li></ul>`),

  // 3. Dates in a left column, then org and role
  datesLeft: page('h2 { font-size: 11pt; text-transform: uppercase; letter-spacing: 1pt; margin: 9pt 0 3pt; } .g { display: grid; grid-template-columns: 1.3in 1fr; } ul { margin: 1pt 0 5pt; padding-left: 14pt; list-style: none; }',
    `<h1 style="margin:0">Alex Kim</h1><p>alexkim@example.edu | (555) 330-9182 | Seattle, Washington</p>
    <h2>Education</h2><div class="g"><span>2023 – 2027</span><span><b>University of Washington</b>, Seattle, WA<br>B.S. Bioengineering · GPA 3.81</span></div>
    <h2>Research Experience</h2><div class="g"><span>Jan 2025 – Present</span><span><b>Tissue Engineering Lab</b>, Undergraduate Researcher</span></div>
    <div class="g"><span></span><ul><li>▪ Cultured stem cells for 3 ongoing studies</li><li>▪ Co-authored a poster at the BMES annual meeting</li></ul></div>
    <h2>Work Experience</h2><div class="g"><span>Summer 2024</span><span><b>Seattle Children's Hospital</b>, Volunteer Intern</span></div>
    <div class="g"><span></span><ul><li>▪ Supported child life staff on a 24-bed unit</li></ul></div>
    <h2>Skills</h2><p>MATLAB, Python, cell culture, SolidWorks</p>`),

  // 4. Numeric dates, dash bullets, combined "Org, City, ST" line
  numericDates: page('h2 { font-size: 11pt; border-bottom: 2px solid #333; margin: 8pt 0 2pt; } ul { list-style: none; padding-left: 10pt; }',
    `<h1 style="margin:0;font-size:18pt">Jordan A. Reyes</h1><p>123 Elm St, Ann Arbor, MI 48104 · (555) 555-0199 · jreyes@example.edu</p>
    <h2>EDUCATION</h2><div class="row"><b>University of Michigan, Ann Arbor, MI</b><span>08/2024 – 05/2028</span></div><p>B.S.E. Mechanical Engineering | GPA: 3.40/4.00</p>
    <h2>PROFESSIONAL EXPERIENCE</h2><div class="row"><b>Ford Motor Company, Dearborn, MI</b><span>05/2025 – 08/2025</span></div><p><i>Manufacturing Engineering Intern</i></p>
    <ul><li>- Reduced fixture changeover time by 15% on one assembly line</li><li>- Wrote 6 standard work documents</li></ul>
    <h2>PROJECTS</h2><div class="row"><b>Solar Car Team</b><span>09/2024 – Present</span></div><p><i>Chassis Designer</i></p><ul><li>- Designed a carbon fiber mount in SolidWorks</li></ul>
    <h2>SKILLS &amp; INTERESTS</h2><p><b>Technical:</b> SolidWorks, MATLAB, GD&amp;T</p><p><b>Interests:</b> Rock climbing, chess</p>`),

  // 5. No bullet characters at all: bullets are only indented lines
  indentOnly: page('h2 { font-size: 11pt; margin: 9pt 0 2pt; } .b { padding-left: 18pt; }',
    `<h1 style="margin:0">Sofia Martinez</h1><p>sofia.martinez@example.edu | 555.876.1200 | Chicago, IL</p>
    <h2>EDUCATION</h2><div class="row"><b>Loyola University Chicago</b><span>Chicago, IL</span></div><div class="row"><span>B.S. Exercise Science</span><span>May 2026</span></div>
    <h2>EXPERIENCE</h2><div class="row"><b>Chicago Fire FC Academy</b><span>Chicago, IL</span></div><div class="row"><i>Strength &amp; Conditioning Intern</i><i>Jan 2025 – Present</i></div>
    <p class="b">Run warm-ups for 40 youth athletes three times a week</p><p class="b">Track sprint and jump testing data in a shared dashboard</p>
    <div class="row"><b>Loyola Campus Rec</b><span>Chicago, IL</span></div><div class="row"><i>Front Desk Supervisor</i><i>Sep 2023 – Dec 2024</i></div>
    <p class="b">Scheduled 15 student staff each week</p>
    <h2>SKILLS</h2><p>Skills: First aid, Microsoft Office, Teamworks</p>`),

  // 6. Two-column layout with a sidebar (harder; should still get the main info)
  twoColumn: page('.wrap { display: grid; grid-template-columns: 2in 1fr; gap: 16pt; } .side { background: #eef; padding: 8pt; } h2 { font-size: 11pt; margin: 8pt 0 2pt; text-transform: uppercase; } ul { padding-left: 14pt; }',
    `<div class="wrap"><div class="side"><h1 style="margin:0;font-size:16pt">Taylor Brooks</h1><p>taylor.b@example.edu</p><p>(555) 222-7788</p><p>Denver, CO</p>
    <h2>Skills</h2><p>Excel</p><p>Tableau</p><p>Public speaking</p></div>
    <div><h2>Education</h2><p><b>University of Colorado Boulder</b></p><p>B.S. Integrative Physiology, May 2027</p>
    <h2>Experience</h2><p><b>UCHealth</b> — Patient Care Tech</p><p>Jun 2025 – Present</p><ul><li>Took vitals for 20 patients per shift</li></ul>
    <p><b>CU Boulder Athletics</b> — Student Athletic Trainer</p><p>Aug 2024 – May 2025</p><ul><li>Taped and stretched athletes before practice</li></ul></div></div>`),
};

const b = await chromium.launch();
const p = await b.newPage();
for (const [name, html] of Object.entries(FIXTURES)) {
  await p.setContent(html);
  await p.pdf({ path: `${OUT}/${name}.pdf`, format: 'Letter', printBackground: true });
  console.log('wrote', `${OUT}/${name}.pdf`);
}
await b.close();
