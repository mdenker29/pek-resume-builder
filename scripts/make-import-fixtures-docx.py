"""Builds tests/fixtures/import/wordList.docx: a fictional resume typed in Word with real list bullets
(no bullet characters in the text) and dates on a right tab stop. Run: python3 scripts/make-import-fixtures-docx.py"""
from docx import Document
from docx.shared import Inches
from docx.enum.text import WD_TAB_ALIGNMENT

doc = Document()
def line(text, style=None):
    p = doc.add_paragraph(style=style)
    p.paragraph_format.tab_stops.add_tab_stop(Inches(6.5), WD_TAB_ALIGNMENT.RIGHT)
    p.add_run(text)
    return p

line('Dana Whitfield')
line('dana.w@example.edu | (555) 610-4477 | Madison, WI')
line('EDUCATION')
line('University of Wisconsin–Madison\tMadison, WI')
line('Bachelor of Science in Nursing\tExpected Dec 2026')
line('GPA: 3.65/4.00')
line('CLINICAL EXPERIENCE')
line('Student Nurse Extern, UW Health\tJun 2025 – Aug 2025')
line('Monitored vital signs for 6 patients per shift on a cardiac step-down unit', 'List Bullet')
line('Documented care in Epic and handed off to the night team', 'List Bullet')
line('VOLUNTEER EXPERIENCE')
line('Free Clinic of Madison\tSep 2023 – Present')
line('Front Desk Volunteer')
line('Checked in 40+ patients each Saturday', 'List Bullet')
line('SKILLS')
line('Skills: BLS certified, Epic, Spanish (conversational)')
doc.save('tests/fixtures/import/wordList.docx')
print('wrote tests/fixtures/import/wordList.docx')
