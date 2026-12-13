#!/usr/bin/env python3
"""Builds content/nda2-guide/guide.html (the ₹19 NDA 2 2027 Class 11 guide).

Chapter numbers come from the tagged NDA papers in data/nda (the same data as the NDA capsule).
Run from the repo root:  python3 scripts/nda2-guide/build.py
Then make the PDF:       node scripts/nda2-guide/pdf.mjs
"""
import collections, datetime as dt, html, json, os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'content', 'nda2-guide', 'guide.html')
PAPERS = ['2023-2', '2024-2', '2025-1', '2025-2', '2026-1', '2026-2']
PAPER_LABEL = {'2023-2': "II '23", '2024-2': "II '24", '2025-1': "I '25", '2025-2': "II '25", '2026-1': "I '26", '2026-2': "II '26"}
EXAM = dt.date(2027, 9, 19)
START = dt.date(2026, 12, 14)
CAPSULE_URL = 'https://ssbarena.onrender.com/exams/nda-2-2027'

e = html.escape

# ---------- chapter counts from the capsule data ----------
counts = collections.defaultdict(dict)
for p in PAPERS:
    for kind in ('maths', 'gat'):
        with open(os.path.join(ROOT, 'data', 'nda', f'{p}-{kind}.json')) as f:
            qs = json.load(f)['questions']
        for ch, n in collections.Counter(q.get('chapter') for q in qs).items():
            counts[ch][p] = n

def avg(code):
    return sum(counts.get(code, {}).get(p, 0) for p in PAPERS) / len(PAPERS)

# code, name, class, priority, what UPSC actually asks
MATHS = [
    ('A1', 'Algebra', '11', 'hi', 'Sets & Venn diagrams, relations & functions, binary ↔ decimal number conversion, complex numbers (cube roots of unity, modulus-argument), quadratic roots (sum/product, nature of roots), AP/GP/HP and their means, permutations & combinations, binomial theorem (general/middle term), logarithms.'),
    ('A5', 'Differential Calculus', '11+12', 'hi', 'Domain & range, limits (standard forms, L’Hôpital-type), continuity & differentiability, chain rule, derivatives of implicit/parametric functions, tangents & normals, increasing/decreasing, maxima & minima.'),
    ('A4', 'Trigonometry', '11+12', 'hi', 'Identities, compound & multiple angles, max/min of a sinθ + b cosθ, inverse trig functions (principal values), heights & distances, sine & cosine rule, properties of triangles.'),
    ('A10', 'Probability', '11+12', 'hi', 'Classical probability with coins/dice/cards, addition & multiplication theorems, conditional probability, Bayes’ theorem, binomial distribution (mean, variance).'),
    ('A2', 'Matrices & Determinants', '12', 'md', 'Types of matrices, transpose & symmetric/skew-symmetric, adjoint & inverse, properties of determinants, solving linear equations (Cramer), area of triangle using determinants.'),
    ('A6', 'Integral Calculus & DE', '12', 'md', 'Standard integrals, substitution & by parts, definite integral properties (odd/even, King’s rule), area under curves, differential equations: order & degree, variable separable, linear.'),
    ('A7', '2D Geometry', '11', 'md', 'Straight lines (slope, angle, distance, family of lines), circles, parabola, ellipse & hyperbola (eccentricity, foci, latus rectum).'),
    ('A9', 'Statistics', '11+12', 'lo', 'Mean/median/mode of grouped data, variance & standard deviation, correlation & regression lines (UPSC loves regression coefficients), histograms & ogives.'),
    ('A8', '3D Geometry', '11+12', 'lo', 'Direction cosines & ratios, angle between lines, equation of a plane, distance of point from plane, sphere.'),
    ('A3', 'Vectors', '12', 'lo', 'Dot & cross product, projections, scalar triple product (volume, coplanarity), unit vectors, angle between vectors.'),
]
ENGLISH = [
    ('B1', 'Spotting Errors', 'Tenses, subject–verb agreement, articles, prepositions, pronoun case, adverb placement.'),
    ('B3', 'Synonyms', 'Mostly words used in a sentence; know the meaning in context, not just the dictionary entry.'),
    ('B6', 'Fill in the Blanks', 'Prepositions, articles, phrasal verbs, correct word choice.'),
    ('B2', 'Antonyms', 'Same word bank as synonyms. Learn word families (root + prefix).'),
    ('B4', 'Ordering of Sentences', 'P-Q-R-S jumbles. Find the opening sentence and pronoun links first.'),
    ('B5', 'Idioms & Phrases', 'Common idioms; high-yield because questions repeat across years.'),
    ('B7', 'Comprehension', 'Short passages; some recent papers replaced them with more grammar.'),
]
GK = [
    ('Physics', ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8'], 'Mechanics, optics (mirrors/lenses, defects of vision), electricity (Ohm’s law, circuits), units & dimensions, heat.'),
    ('Geography', ['F1', 'F2'], 'Earth & atmosphere, climate types, Indian rivers, soils, crops, mountain passes, map facts.'),
    ('Chemistry', ['D1', 'D2', 'D3', 'D4', 'D5'], 'Atomic structure, periodic table, acids/bases/salts, everyday compounds (bleaching powder, baking soda), metals.'),
    ('Current Affairs & Defence', ['J1'], 'Defence exercises, appointments, awards, sports, schemes, summits of the last 12 months.'),
    ('History', ['G1', 'G2', 'G3', 'G4'], 'Modern India freedom struggle (Congress sessions, Gandhian movements) is the biggest slice; then ancient & world history.'),
    ('Biology', ['E1', 'E2'], 'Human body systems, nutrition & vitamins, diseases, cell, plant physiology.'),
    ('Polity', ['H1'], 'Fundamental rights & duties, Parliament, President, important articles & schedules.'),
    ('Economics', ['I1'], 'Basic terms: inflation, GDP, RBI, budget, banking.'),
]

def pill(pr):
    return {'hi': '<span class="pill p-hi">TOP</span>', 'md': '<span class="pill p-md">HIGH</span>', 'lo': '<span class="pill p-lo">STEADY</span>'}[pr]

def cls_pill(c):
    if c == '11':
        return '<span class="pill c11">Class 11</span>'
    if c == '12':
        return '<span class="pill c12">Class 12</span>'
    return '<span class="pill c11">11</span> <span class="pill c12">12</span>'

def bar(value, maxv):
    return f'<div class="barwrap"><div class="bar" style="width:{max(3, value / maxv * 100):.0f}%"></div></div>'

# ---------- the week-by-week plan ----------
# phase, maths, GAT, English, milestone
WEEKS = [
    ('ph1', 'Sets, relations, functions; binary numbers', 'Physics: units, dimensions, motion', '20 new words a day + spotting errors: tenses', 'Plan starts. Make your formula notebook.'),
    ('ph1', 'Logarithms; complex numbers', 'Physics: laws of motion, work, energy, power', 'Subject–verb agreement', ''),
    ('ph1', 'Quadratic equations & inequalities', 'Physics: gravitation, properties of matter', 'Articles & prepositions', '1 Jan: set your 2027 goal on paper.'),
    ('ph1', 'Sequences & series (AP, GP, HP, means)', 'Chemistry: matter, atomic structure, periodic table', 'Fill in the blanks', ''),
    ('ph1', 'Permutations, combinations, binomial theorem', 'Chemistry: acids, bases, salts; metals & non-metals', 'Idioms (10 a day)', ''),
    ('ph1', 'Trigonometry I: identities, compound angles', 'Biology: cell, human body systems', 'Ordering of sentences', 'School practicals start in many schools.'),
    ('ph1', 'Trigonometry II: multiple angles, heights & distances, triangles', 'Biology: nutrition, vitamins, diseases, plants', 'Comprehension (2 passages)', 'Mini test: Algebra + Trig (15 Qs, 20 min).'),
    ('ph2', 'School revision = NDA: straight lines', 'Current affairs 15 min/day only', 'Vocabulary 20 min/day', 'Annual-exam mode ON. School marks first.'),
    ('ph2', 'School revision = NDA: circles & conics', 'Current affairs 15 min/day only', 'Vocabulary 20 min/day', ''),
    ('ph2', 'School revision = NDA: limits & derivatives (Class 11)', 'Current affairs 15 min/day only', 'Vocabulary 20 min/day', 'CBSE board exams (10th/12th) begin 16 Feb.'),
    ('ph2', 'School revision = NDA: statistics & probability (Class 11)', 'Current affairs 15 min/day only', 'Vocabulary 20 min/day', ''),
    ('ph2', 'Annual exams', '—', 'Vocabulary 15 min/day', 'Annual exam window (most boards: late Feb to mid-March).'),
    ('ph2', 'Annual exams', '—', 'Vocabulary 15 min/day', ''),
    ('ph2', 'Exams end → 2 days OFF, then one full NDA paper as a diagnostic', 'Diagnostic: full GAT paper', 'Note every wrong answer', 'Diagnostic test. Write down your score: this is Day 0.'),
    ('ph3', 'Matrices (Class 12, self-study ahead of school)', 'History: Modern India I (1857–1919)', 'Spotting errors (PYQ)', 'Exam results; take the diagnostic seriously.'),
    ('ph3', 'Determinants, adjoint & inverse', 'History: Modern India II (1919–1947)', 'Synonyms & antonyms (PYQ)', 'Thu 1 Apr: Class 12 session begins.'),
    ('ph3', 'Inverse trigonometric functions', 'History: Ancient & Medieval India', 'Idioms (PYQ)', 'Sun 11 Apr: NDA 1 2027. Solve that paper at home the same week.'),
    ('ph3', 'Continuity & differentiability', 'Indian geography: rivers, soils, climate, crops', 'Fill in the blanks (PYQ)', ''),
    ('ph3', 'Applications of derivatives (max/min, tangents)', 'World & physical geography', 'Ordering of sentences (PYQ)', 'Mini test: Calculus (15 Qs, 20 min).'),
    ('ph3', 'Vectors', 'Polity: Constitution, rights, Parliament', 'Comprehension (PYQ)', ''),
    ('ph3', '3D geometry (lines, planes)', 'Economics basics + World history', '20 words/day revision', ''),
    ('ph3', 'Indefinite integration', 'Physics: optics, electricity', 'Spotting errors (mixed)', 'Wed 12 May: NDA 2 2027 notification (expected). Read it fully.'),
    ('ph4', 'Definite integrals & area under curves', 'Physics: heat, waves, modern physics', 'Full English section from one PYQ', 'Apply online in week 1 of the window. Don’t wait.'),
    ('ph4', 'Differential equations', 'Chemistry full revision', 'Full English section from one PYQ', 'Apply before Tue 1 Jun (expected last date).'),
    ('ph4', 'Probability (Class 12: conditional, Bayes, binomial distribution)', 'Biology full revision', 'Full English section from one PYQ', 'Summer vacation: 6 hours a day.'),
    ('ph4', 'Statistics: SD, correlation, regression', 'World history + Polity revision', 'Vocabulary test (300 words)', 'First full mock: both papers, real timings.'),
    ('ph4', 'Algebra PYQ marathon (all 6 recent papers)', 'GK PYQ marathon: Physics + Chemistry', 'Grammar PYQ marathon', '2 full mocks this week.'),
    ('ph4', 'Calculus PYQ marathon', 'GK PYQ marathon: History + Geography', 'Vocabulary PYQ marathon', '2 full mocks this week.'),
    ('ph4', 'Trig + coordinate geometry PYQ marathon', 'Current affairs Jan–Jun 2027', 'Comprehension & ordering', 'Vacation ends. Note your mock average.'),
    ('ph5', 'Weakest chapter #1 + mixed mini tests', 'Weakest GK subject #1', '1 English mini test', 'Sunday: full mock. Analyse for 2 hours.'),
    ('ph5', 'Weakest chapter #2 + matrices revision', 'Physics revision', '1 English mini test', 'Sunday: full mock.'),
    ('ph5', 'Weakest chapter #3 + probability revision', 'Chemistry + Biology revision', '1 English mini test', 'Sunday: full mock.'),
    ('ph5', 'Integration & DE revision', 'History revision', '1 English mini test', 'Sunday: full mock.'),
    ('ph5', 'Algebra revision (complex, series, P&C)', 'Geography revision', '1 English mini test', 'Sunday: full mock. Unit tests in school: keep up.'),
    ('ph5', 'Trig & inverse trig revision', 'Polity + Economics revision', '1 English mini test', 'Sunday: full mock.'),
    ('ph5', 'Coordinate & 3D revision', 'Current affairs Jul–Aug', '1 English mini test', 'Sunday: full mock. Admit card usually ~3 weeks before.'),
    ('ph5', 'Statistics & vectors revision', 'Full GK revision from your notes', '1 English mini test', 'Sunday: full mock. Download admit card.'),
    ('ph6', 'Formula sheet daily + 2 maths papers', 'Your own error notebook', 'Vocabulary flash revision', 'Full mocks on Wednesday and Sunday.'),
    ('ph6', '3 full maths papers, only revise mistakes', 'Current affairs last 12 months', 'Idioms flash revision', '3 full mocks. Fix sleep: awake by 7, sharp at 10.'),
    ('ph6', 'Light revision, no new topics', 'Light revision', 'Light revision', 'Sun 19 Sep: NDA 2 2027. Maths 10:00, GAT 14:00.'),
]
assert len(WEEKS) == 40, len(WEEKS)
PHASE_NAME = {'ph1': 'Foundation', 'ph2': 'School exams', 'ph3': 'Class 12 bridge', 'ph4': 'Summer power', 'ph5': 'Mock mode', 'ph6': 'Final sprint'}

KEY_DAYS = {
    dt.date(2027, 2, 16): 'CBSE boards (10/12) begin',
    dt.date(2027, 4, 1): 'Class 12 begins',
    dt.date(2027, 4, 11): 'NDA 1 2027 (solve its paper)',
    dt.date(2027, 5, 12): 'NDA 2 notification (exp.)',
    dt.date(2027, 6, 1): 'Last date to apply (exp.)',
    EXAM: 'NDA 2 2027 EXAM',
}

def week_phase(d):
    i = (d - START).days // 7
    if i < 0:
        return 'ph1'
    return WEEKS[min(i, 39)][0]

def weeks_table():
    rows = []
    for i, (ph, m, g, en, ms) in enumerate(WEEKS):
        a = START + dt.timedelta(days=7 * i)
        b = min(a + dt.timedelta(days=6), EXAM)
        span = f"{a.strftime('%d %b')} – {b.strftime('%d %b')}"
        rows.append(
            f'<tr class="{"ms" if ms and i in (16, 21, 23, 39) else ""}"><td>W{i + 1}<br><span class="small muted">{span}</span></td>'
            f'<td><span class="tag t-{ph}">{PHASE_NAME[ph]}</span><br>{e(m)}</td><td>{e(g)}</td><td>{e(en)}</td><td>{e(ms)}</td></tr>'
        )
    return rows

def month_cal(y, mth):
    first = dt.date(y, mth, 1)
    nxt = dt.date(y + (mth == 12), mth % 12 + 1, 1)
    cells = ''.join(f'<div class="h">{d}</div>' for d in 'MTWTFSS')
    cells += '<div class="x"></div>' * first.weekday()
    d = first
    while d < nxt:
        if d < dt.date(2026, 12, 13) or d > EXAM:
            cells += f'<div class="x">{d.day}</div>'
        elif d in KEY_DAYS or d == dt.date(2026, 12, 14):
            cells += f'<div class="d-key" title="{e(KEY_DAYS.get(d, "Start"))}">{d.day}</div>'
        else:
            cells += f'<div class="d-{week_phase(d)}">{d.day}</div>'
        d += dt.timedelta(days=1)
    return f'<div class="calbox"><h4>{first.strftime("%B %Y")}</h4><div class="cal">{cells}</div></div>'

# ---------- page builders ----------
pages = []

def page(body, cls=''):
    pages.append(f'<section class="pg {cls}">{body}</section>')

maths_total = sum(avg(c) for c, *_ in MATHS)
late_q = avg('A6') + avg('A3') + avg('A8') * 0.6 + avg('A10') * 0.4  # taught after September in most schools

# 1. Cover
page(f'''
<div class="brand">SSB ARENA · PREMIUM GUIDE</div>
<h1>NDA 2 2027<br><em>The 280-Day Battle Plan</em><br>for Class 11 Students</h1>
<p class="sub">A day-by-day route from today to 19 September 2027 that works around your Class 11 annual exams and Class 12 school year, built on a chapter-wise analysis of 1,620 real NDA questions.</p>
<div class="stats">
  <div><b>280</b><span>days from 13 Dec 2026 to exam day</span></div>
  <div><b>1,620</b><span>NDA questions analysed chapter by chapter (6 recent papers)</span></div>
  <div><b>40</b><span>weekly targets, each with Maths, GAT and English</span></div>
</div>
<ul>
  <li>Exam calendar 2027 and the Class 11 annual-exam timings for your board</li>
  <li>Chapter-wise weightage of Maths, English and GK, with what UPSC actually asks</li>
  <li>The ~{late_q:.0f}-question trap: Class 12 chapters your school teaches after the exam</li>
  <li>Daily timetables for school days, exam season and summer vacation</li>
  <li>Score targets, negative-marking maths, mock routine, form &amp; medical checklist</li>
</ul>
<div class="foot">© 2026 SSB Arena · For the buyer’s personal use only. Sharing or reselling this guide is not allowed.<br>
Dates marked “expected” follow the UPSC calendar 2027 and past notifications; always confirm on upsc.gov.in.</div>
''', 'cover')

# 2. Contents + how to use
toc = [
    ('s-glance', 'NDA 2 2027 at a glance: dates, eligibility, pattern, cutoffs'),
    ('s-class11', 'Your reality as a Class 11 student (and the Class 12 trap)'),
    ('s-board', 'Class 11 annual exam dates by board'),
    ('s-phases', 'The 6 phases of the 280-day plan'),
    ('s-calendar', 'The calendar: December 2026 to September 2027'),
    ('s-weeks', 'Week-by-week plan (40 weeks)'),
    ('s-maths', 'Chapter-wise analysis: Mathematics'),
    ('s-english', 'Chapter-wise analysis: English'),
    ('s-gk', 'Chapter-wise analysis: General Knowledge'),
    ('s-score', 'Score targets and negative-marking strategy'),
    ('s-daily', 'Daily timetables'),
    ('s-books', 'What to study from'),
    ('s-mocks', 'How to take and analyse a mock'),
    ('s-form', 'Application form, documents and medical check'),
    ('s-mistakes', '12 mistakes that cost NDA seats'),
    ('s-final', 'The last 30 days and exam day'),
    ('s-trackers', 'Trackers: chapter checklist and mock log'),
    ('s-ssb', 'After the written: the SSB'),
    ('s-capsule', 'Your next step: the SSB Arena NDA 2 2027 Capsule'),
]
page(f'''
<span class="kicker">Inside this guide</span>
<h2>Contents</h2>
<ol class="toc">{''.join(f'<li><a href="#{a}">{e(t)}</a></li>' for a, t in toc)}</ol>
<div class="tip"><b>How to use it.</b> Read pages 1–6 once today. Then open the week-by-week plan every Sunday night, tick last week’s targets in the tracker and set the next week. Keep this guide open on your phone or print the PDF and stick the calendar on your wall.</div>
<div class="good"><b>One promise:</b> this plan never asks you to sacrifice your Class 11 marks. Your annual exams get their own protected phase, and everything you revise for school in February is NDA syllabus anyway.</div>
''')

# 3. At a glance
page(f'''
<span class="kicker" id="s-glance">Know the battlefield</span>
<h2>NDA 2 2027 at a glance</h2>
<p class="lead">UPSC conducts NDA twice a year. As a Class 11 student today, NDA 2 2027 is your first real attempt: you will be in Class 12 on exam day, which is exactly what the rules need.</p>
<div class="grid3">
  <div class="stat"><b>12 May</b><span>Notification (expected)</span></div>
  <div class="stat"><b>1 Jun</b><span>Last date to apply (expected)</span></div>
  <div class="stat"><b>19 Sep</b><span>Exam day, Sunday</span></div>
</div>
<h3>Key dates</h3>
<table>
<tr><th>Event</th><th>Date</th><th>What you do</th></tr>
<tr><td>NDA 1 2027 exam</td><td>Sun 11 Apr 2027</td><td>You can’t sit it yet, but solve that paper at home the same week. It is the freshest practice paper you will get.</td></tr>
<tr><td>NDA 2 2027 notification</td><td>Wed 12 May 2027 (expected)</td><td>Read it fully: age, vacancies, centres, fee.</td></tr>
<tr><td>Applications close</td><td>Tue 1 Jun 2027, 6 PM (expected)</td><td>Apply in the first week. The site slows down near the deadline.</td></tr>
<tr><td>Admit card</td><td>About 3 weeks before the exam</td><td>Download, check photo, name and centre.</td></tr>
<tr><td>Written exam</td><td>Sun 19 Sep 2027</td><td>Maths 10:00–12:30, GAT 14:00–16:30.</td></tr>
<tr><td>Written result</td><td>Usually within about a month</td><td>SSB prep should already be running.</td></tr>
<tr><td>SSB interviews</td><td>From late 2027 into early 2028</td><td>5 days at an SSB centre.</td></tr>
</table>
<h3>Eligibility (check the notification)</h3>
<ul>
<li><b>Age:</b> NDA 1 2027 takes candidates born 1 July 2008 to 1 July 2011. Each NDA 2 shifts the window by six months, so NDA 2 2027 is <b>expected to take those born from about 2 January 2009 to 1 January 2012</b>.</li>
<li><b>Education:</b> passed or appearing in Class 12. Army wing: any stream. Air Force, Navy and Naval Academy (10+2 cadet entry): Physics, Chemistry and Maths in Class 12.</li>
<li>Unmarried men and women. Fee ₹100; SC/ST candidates and all women are exempt.</li>
</ul>
<h3>Exam pattern</h3>
<table>
<tr><th>Paper</th><th class="num">Questions</th><th class="num">Marks</th><th class="num">Time</th><th>Marking</th></tr>
<tr><td>Paper 1: Mathematics</td><td class="num">120</td><td class="num">300</td><td class="num">2 h 30 m</td><td>+2.5, −0.83</td></tr>
<tr><td>Paper 2: GAT (English 50 + GK 100)</td><td class="num">150</td><td class="num">600</td><td class="num">2 h 30 m</td><td>+4, −1.33</td></tr>
<tr><td>SSB interview</td><td class="num">—</td><td class="num">900</td><td class="num">5 days</td><td>Final merit = written + SSB</td></tr>
</table>
<h3>Recent written cutoffs (out of 900)</h3>
<table>
<tr><th>Exam</th><th class="num">Written cutoff</th><th class="num">Final cutoff (/1800)</th></tr>
<tr><td>NDA 1 2026</td><td class="num">207.83 men · 287.01 women</td><td class="num">577.00 · 649.18</td></tr>
<tr><td>NDA 2 2025</td><td class="num">304.90 men · 358.84 women</td><td class="num">666.01 · 737.40</td></tr>
<tr><td>NDA 1 2025</td><td class="num">334</td><td class="num">699</td></tr>
<tr><td>NDA 2 2024</td><td class="num">305</td><td class="num">673</td></tr>
<tr><td>NDA 2 2023</td><td class="num">292</td><td class="num">656</td></tr>
</table>
<p class="small muted">UPSC also sets a minimum in each paper (historically around 25%), so you cannot ignore Maths even if GAT is your strength.</p>
''')

# 4. Class 11 reality
page(f'''
<span class="kicker" id="s-class11">The honest truth</span>
<h2>Your reality as a Class 11 student</h2>
<p class="lead">NDA Maths is the full Class 11 + Class 12 syllabus. You sit the exam in September of Class 12. Your school will not finish Class 12 before then. That single fact decides your whole plan.</p>
<div class="grid2">
  <div class="card"><h4>✅ What you already have</h4>Most of Class 11 maths: sets, trigonometry, complex numbers, quadratics, sequences, P&amp;C, binomial, straight lines, conics, limits, statistics, probability. These alone are about <b>60%</b> of the maths paper.</div>
  <div class="card"><h4>⚠️ What school gives you too late</h4>Most schools teach integration, differential equations, vectors, 3D geometry and Class 12 probability between August and December of Class 12, <b>after</b> 19 September. In the last six papers these were worth about <b>{late_q:.0f} questions a paper</b> (≈{late_q * 2.5:.0f} marks).</div>
</div>
<div class="warn"><b>The Class 12 trap.</b> Most students who “wait for school to teach it” walk into the exam having never studied ~{late_q:.0f} questions’ worth of syllabus. This plan teaches you those chapters yourself, from March to June 2027, when you have the most time.</div>
<h3>Your year, the way it really goes</h3>
<table>
<tr><th>Period</th><th>School reality</th><th>NDA hours/day</th></tr>
<tr><td>Mid-Dec – Jan</td><td>Class 11 syllabus finishing, practicals, pre-annual tests</td><td class="num">1.5 – 2</td></tr>
<tr><td>Feb – mid-Mar</td><td>Class 11 annual exams (see your board below)</td><td class="num">0.5 (vocab + news)</td></tr>
<tr><td>Late Mar – mid-May</td><td>Results, Class 12 starts 1 April, slow first weeks</td><td class="num">2.5 – 3</td></tr>
<tr><td>Mid-May – June</td><td>Summer vacation (north &amp; central India; dates vary by state)</td><td class="num">6</td></tr>
<tr><td>July – August</td><td>Class 12 full swing, unit tests, coaching for boards/JEE/NEET</td><td class="num">2.5 – 3</td></tr>
<tr><td>1 – 19 Sep</td><td>Half-yearly exams in many schools begin around the NDA date</td><td class="num">3 – 4</td></tr>
</table>
<div class="tip"><b>Talk to your school in July.</b> If your half-yearly exam falls on or near 19 September, ask your class teacher early for a changed date or a retest. Schools usually agree for a UPSC exam when asked in advance with the admit card.</div>
<h3>Why the 6-month gap matters</h3>
<p>From December to September you have about 280 days. Take away 45 days of annual exams and 20 days of festivals and illness, and you still have <b>~215 study days</b>. At the hours in the table above that is roughly <b>600 hours of focused NDA work</b>, which is more than enough to clear the cutoff with margin, if you start now.</p>
''')

# 5. Board dates
page(f'''
<span class="kicker" id="s-board">Plan around your exams</span>
<h2>Class 11 annual exam dates by board</h2>
<p class="lead">Class 11 exams are set by your school or state board, not by CBSE centrally. These are the expected windows for the 2026–27 session; your school’s date sheet decides. The plan’s “School exams” phase (1 Feb – 21 Mar) covers all of them.</p>
<table>
<tr><th>Board / state</th><th>Class 11 annual exam (expected)</th><th>Adjust the plan</th></tr>
<tr><td>CBSE schools (all India)</td><td>February – March 2027, set by school (often after the 16 Feb board start)</td><td>Standard plan</td></tr>
<tr><td>Meghalaya (MBOSE)</td><td>22 Jan – 5 Feb 2027</td><td>Start “School exams” phase 3 weeks early</td></tr>
<tr><td>Karnataka 1st PUC</td><td>10 – 23 Feb 2027</td><td>Restart NDA work from 1 March</td></tr>
<tr><td>Bihar, Nagaland</td><td>February 2027</td><td>Restart NDA work from 1 March</td></tr>
<tr><td>Andhra Pradesh Inter 1st year</td><td>24 Feb – 15 Mar 2027</td><td>Standard plan</td></tr>
<tr><td>Telangana Inter 1st year</td><td>24 Feb – 19 Mar 2027</td><td>Standard plan</td></tr>
<tr><td>UP, Rajasthan, West Bengal, Gujarat, Odisha, Maharashtra, J&amp;K, Tripura, Mizoram</td><td>February – March 2027</td><td>Standard plan</td></tr>
<tr><td>Punjab, Haryana, HP, Uttarakhand, MP, Chhattisgarh, Assam, Goa, Manipur</td><td>March 2027</td><td>Extend “School exams” to 31 Mar</td></tr>
<tr><td>Kerala Plus One</td><td>2 – 30 Mar 2027</td><td>Extend “School exams” to 31 Mar</td></tr>
<tr><td>Jharkhand (JAC)</td><td>May 2027</td><td>Swap: do “Class 12 bridge” in Feb–Apr, exams in May</td></tr>
<tr><td>NIOS</td><td>March – April 2027</td><td>Extend “School exams” to mid-April</td></tr>
</table>
<p class="small muted">Sources: board announcements and education news compiled in December 2026. Dates are tentative until your school publishes its date sheet.</p>
<div class="tip"><b>Rule for every board:</b> two weeks before your first annual paper, stop new NDA chapters. Keep only 20 minutes of vocabulary and 15 minutes of news a day, so the habit never breaks.</div>
''')

# 6. Phases
page(f'''
<span class="kicker" id="s-phases">The strategy</span>
<h2>The 6 phases of the 280-day plan</h2>
<div class="phase ph1"><div class="when">14 Dec 2026 – 31 Jan 2027 · 7 weeks · 1.5–2 h/day</div><h4>1 · Foundation</h4>Turn your Class 11 maths into NDA maths (speed + shortcuts) and lay GK science basics. Start the 20-words-a-day vocabulary habit that runs till the exam.</div>
<div class="phase ph2"><div class="when">1 Feb – 21 Mar 2027 · 7 weeks · 0.5 h/day NDA</div><h4>2 · School exams (protected)</h4>Your school revision is NDA revision: straight lines, conics, limits, statistics and probability are on both papers. Only vocabulary and news for NDA. End with one full NDA paper as a diagnostic.</div>
<div class="phase ph3"><div class="when">22 Mar – 16 May 2027 · 8 weeks · 2.5–3 h/day</div><h4>3 · Class 12 bridge</h4>Self-study matrices, determinants, inverse trig, continuity and applications of derivatives before your school does. GK moves to history, geography and polity. Solve NDA 1 2027 the week it happens.</div>
<div class="phase ph4"><div class="when">17 May – 4 Jul 2027 · 7 weeks · 6 h/day</div><h4>4 · Summer power</h4>The most important 7 weeks. Apply online. Finish integration, differential equations and Class 12 probability, then run PYQ marathons and your first full mocks.</div>
<div class="phase ph5"><div class="when">5 Jul – 29 Aug 2027 · 8 weeks · 2.5–3 h/day</div><h4>5 · Mock mode</h4>One full mock every Sunday, two mini tests on weekdays, and each week aimed at your weakest chapter. Admit card arrives.</div>
<div class="phase ph6"><div class="when">30 Aug – 19 Sep 2027 · 3 weeks · 3–4 h/day</div><h4>6 · Final sprint</h4>Mocks twice a week, formula sheet daily, error notebook, body clock set to exam timings. No new topics in the last 7 days.</div>
''')

# 7. Calendar
months = [(2026, 12)] + [(2027, m) for m in range(1, 10)]
page(f'''
<span class="kicker" id="s-calendar">Stick this on your wall</span>
<h2>The calendar: December 2026 to September 2027</h2>
<div class="legend">
<span><i style="background:#dbeafe"></i>Foundation</span><span><i style="background:#ffedd5"></i>School exams</span><span><i style="background:#dcfce7"></i>Class 12 bridge</span>
<span><i style="background:#f3e8ff"></i>Summer power</span><span><i style="background:#e2e8f0"></i>Mock mode</span><span><i style="background:#fee2e2"></i>Final sprint</span><span><i style="background:#0b1426"></i>Key day</span>
</div>
<div class="grid2" style="margin-top:10px">{''.join(month_cal(y, m) for y, m in months)}</div>
<h3>Key days</h3>
<table>{''.join(f'<tr><td>{d.strftime("%a %d %b %Y")}</td><td>{e(t)}</td></tr>' for d, t in sorted(KEY_DAYS.items()))}</table>
''')

# 8. Weeks
rows = weeks_table()
head = '<tr><th>Week</th><th>Maths</th><th>GAT (GK)</th><th>English</th><th>Milestone</th></tr>'
page(f'''
<span class="kicker" id="s-weeks">Your weekly targets</span>
<h2>Week-by-week plan, weeks 1–20</h2>
<p class="lead">Every week starts on Monday. Each Sunday: 1 hour to revise the week and tick the tracker.</p>
<table class="wk">{head}{''.join(rows[:20])}</table>
''')
page(f'''
<h2>Week-by-week plan, weeks 21–40</h2>
<table class="wk">{head}{''.join(rows[20:])}</table>
<div class="tip"><b>Fell behind?</b> Never shift the whole plan. Skip the lowest-weight topic of the week (see the chapter tables) and keep the milestone dates fixed.</div>
''')

# 9. Maths analysis
mrows = []
mx = max(avg(c) for c, *_ in MATHS)
for code, name, c, pr, what in MATHS:
    per = ' · '.join(str(counts.get(code, {}).get(p, 0)) for p in PAPERS)
    a = avg(code)
    mrows.append(f'<tr><td><b>{e(name)}</b><br>{cls_pill(c)} {pill(pr)}</td><td class="num"><b>{a:.1f}</b><br><span class="small muted">≈{a * 2.5:.0f} marks</span></td><td style="width:26%">{bar(a, mx)}<span class="small muted">{per}</span></td><td class="small">{e(what)}</td></tr>')
page(f'''
<span class="kicker" id="s-maths">Chapter-wise analysis · from the SSB Arena NDA capsule</span>
<h2>Mathematics: where the 120 questions come from</h2>
<p class="lead">Every question of the last six NDA maths papers (NDA II 2023, II 2024, I 2025, II 2025, I 2026, II 2026) was tagged to a chapter in the SSB Arena NDA capsule. Average questions per paper, with each paper’s count in order.</p>
<table>
<tr><th>Chapter</th><th class="num">Avg Qs</th><th>Spread ({' · '.join(PAPER_LABEL[p] for p in PAPERS)})</th><th>What UPSC asks</th></tr>
{''.join(mrows)}
</table>
<div class="grid3">
  <div class="stat"><b>{avg('A1') + avg('A5') + avg('A4') + avg('A10'):.0f}</b><span>questions a paper from just 4 chapters: Algebra, Differential Calculus, Trig, Probability</span></div>
  <div class="stat"><b>{avg('A1'):.0f}</b><span>Algebra questions every paper: the single biggest chapter</span></div>
  <div class="stat"><b>{avg('A3') + avg('A8'):.0f}</b><span>from Vectors + 3D: short chapters, near-guaranteed marks</span></div>
</div>
<div class="tip"><b>Return on time.</b> Vectors and 3D take about 10 days to learn and give ~{avg('A3') + avg('A8'):.0f} questions every paper. Statistics gives ~{avg('A9'):.0f} with mostly formula work. Do these early in the summer; they are the cheapest marks in the paper.</div>
<div class="warn"><b>Calculus swings.</b> Differential calculus ranged from {min(counts['A5'].values())} to {max(counts['A5'].values())} questions and integral calculus from {min(counts['A6'].values())} to {max(counts['A6'].values())}. Together they are always ~30 questions, so prepare both, not one.</div>
''')

# 10. English
erows = []
emx = max(avg(c) for c, *_ in ENGLISH)
for code, name, what in ENGLISH:
    per = ' · '.join(str(counts.get(code, {}).get(p, 0)) for p in PAPERS)
    a = avg(code)
    erows.append(f'<tr><td><b>{e(name)}</b></td><td class="num"><b>{a:.1f}</b><br><span class="small muted">≈{a * 4:.0f} marks</span></td><td style="width:26%">{bar(a, emx)}<span class="small muted">{per}</span></td><td class="small">{e(what)}</td></tr>')
page(f'''
<span class="kicker" id="s-english">Chapter-wise analysis</span>
<h2>English: 50 questions, 200 marks</h2>
<p class="lead">English is one third of the GAT paper and each question is worth 4 marks, more than a maths question. It is the fastest section to improve with a daily habit.</p>
<table>
<tr><th>Section</th><th class="num">Avg Qs</th><th>Spread ({' · '.join(PAPER_LABEL[p] for p in PAPERS)})</th><th>What to prepare</th></tr>
{''.join(erows)}
</table>
<div class="warn"><b>The pattern shifts.</b> NDA I and II 2026 asked 16–17 error-spotting questions and dropped comprehension; NDA II 2024 asked 20 fill-in-the-blanks. UPSC moves questions between sections, so prepare all seven.</div>
<div class="tip"><b>The 20-words habit.</b> 20 new words a day from 14 December to 19 September is over 5,000 words. Synonyms, antonyms and idioms together averaged ~{avg('B2') + avg('B3') + avg('B5'):.0f} questions (≈{(avg('B2') + avg('B3') + avg('B5')) * 4:.0f} marks) a paper, and they need no exam-day thinking time.</div>
''')

# 11. GK
grows = []
gvals = [(name, sum(avg(c) for c in codes), codes, what) for name, codes, what in GK]
gmx = max(v for _, v, _, _ in gvals)
for name, v, codes, what in gvals:
    per = ' · '.join(str(sum(counts.get(c, {}).get(p, 0) for c in codes)) for p in PAPERS)
    grows.append(f'<tr><td><b>{e(name)}</b></td><td class="num"><b>{v:.1f}</b><br><span class="small muted">≈{v * 4:.0f} marks</span></td><td style="width:26%">{bar(v, gmx)}<span class="small muted">{per}</span></td><td class="small">{e(what)}</td></tr>')
phys = [('Mechanics', 'C1'), ('Electricity & Magnetism', 'C7'), ('Optics', 'C6'), ('Heat', 'C4'), ('Gravitation', 'C2'), ('Waves', 'C5'), ('Properties of matter', 'C3'), ('Modern physics', 'C8')]
page(f'''
<span class="kicker" id="s-gk">Chapter-wise analysis</span>
<h2>General Knowledge: 100 questions, 400 marks</h2>
<p class="lead">GK is the biggest block of marks in NDA: 400 of 900. Science alone (Physics + Chemistry + Biology) is about half of it, and it is mostly your Class 9–11 NCERT.</p>
<table>
<tr><th>Subject</th><th class="num">Avg Qs</th><th>Spread ({' · '.join(PAPER_LABEL[p] for p in PAPERS)})</th><th>Focus</th></tr>
{''.join(grows)}
</table>
<p class="small"><b>Physics by chapter (avg Qs):</b> {' · '.join(f'{e(n)} {avg(c):.1f}' for n, c in phys)}</p>
<div class="tip"><b>Science first.</b> Physics, Chemistry and Biology together average ~{sum(v for n, v, _, _ in gvals if n in ("Physics", "Chemistry", "Biology")):.0f} questions (≈{sum(v for n, v, _, _ in gvals if n in ("Physics", "Chemistry", "Biology")) * 4:.0f} marks). As a PCM/PCB student you study this in school anyway, which is why the plan puts science in Phase 1.</div>
<div class="tip"><b>Current affairs is not optional.</b> ~{avg('J1'):.0f} questions every paper on defence, awards, sports and appointments. 15 minutes of news a day from today covers it; cramming it in September does not.</div>
''')

# 12. Score targets
page(f'''
<span class="kicker" id="s-score">Play to win</span>
<h2>Score targets and negative-marking strategy</h2>
<p class="lead">Recent written cutoffs for men were 292–334 out of 900. A written score near the cutoff gets you an SSB call but leaves no cushion in the final merit list. Aim higher.</p>
<table>
<tr><th>Target</th><th>Maths (right / wrong)</th><th>English</th><th>GK</th><th class="num">Total /900</th></tr>
<tr><td><b>Survive</b> (just above cutoff)</td><td>40 / 15 → 87.5</td><td>30 / 8 → 109</td><td>40 / 15 → 140</td><td class="num"><b>≈ 337</b></td></tr>
<tr><td><b>Safe</b> (comfortable SSB call)</td><td>55 / 15 → 125</td><td>36 / 6 → 136</td><td>50 / 15 → 180</td><td class="num"><b>≈ 441</b></td></tr>
<tr><td><b>Top merit</b></td><td>75 / 12 → 177.5</td><td>42 / 4 → 163</td><td>62 / 12 → 232</td><td class="num"><b>≈ 572</b></td></tr>
</table>
<p class="small muted">Maths: +2.5 right, −0.83 wrong. GAT: +4 right, −1.33 wrong. Numbers rounded.</p>
<h3>When should you guess? The maths of negative marking</h3>
<table>
<tr><th>Your situation</th><th class="num">Expected marks (Maths Q)</th><th class="num">Expected marks (GAT Q)</th><th>Decision</th></tr>
<tr><td>Pure guess among 4 options</td><td class="num">0.00</td><td class="num">0.00</td><td>Skip. No gain, only risk.</td></tr>
<tr><td>One option eliminated (1 in 3)</td><td class="num">+0.28</td><td class="num">+0.44</td><td>Attempt if time allows</td></tr>
<tr><td>Two options eliminated (1 in 2)</td><td class="num">+0.83</td><td class="num">+1.33</td><td><b>Always attempt</b></td></tr>
</table>
<div class="good"><b>Rule of thumb:</b> if you can cut even one option with a real reason, answering pays on average. Blind guessing doesn’t. Track this in mocks: if more than 1 in 4 of your attempts are wrong, you are guessing blind.</div>
<h3>Time plan inside the hall</h3>
<div class="grid2">
<div class="card"><h4>Maths · 150 min for 120 Qs</h4>Round 1 (75 min): every question you can do in under a minute. Round 2 (55 min): the 2–3 minute ones. Last 20 min: bubble check, then two-option guesses. Never fight a question for 4 minutes.</div>
<div class="card"><h4>GAT · 150 min for 150 Qs</h4>English first (40 min). Then GK in one pass (50 min): answer or skip, no going back. Remaining time: return to skipped GK with elimination. Keep 10 min for the OMR.</div>
</div>
''')

# 13. Daily timetables
def tt(rows):
    return '<table>' + '<tr><th>Time</th><th>What</th></tr>' + ''.join(f'<tr><td class="num">{a}</td><td>{e(b)}</td></tr>' for a, b in rows) + '</table>'
page(f'''
<span class="kicker" id="s-daily">Daily routines</span>
<h2>Daily timetables</h2>
<div class="grid2">
<div><h3>School day (Dec–Jan, Apr–May, Jul–Aug)</h3>{tt([('5:45', 'Wake up, water, 10 min stretch'), ('6:00–6:50', 'NDA maths: this week’s chapter (fresh mind)'), ('7:15–2:30', 'School'), ('3:30–4:30', 'Rest, lunch'), ('5:00–5:45', 'Run or sport (SSB GTO needs this)'), ('6:00–8:00', 'Homework and school study'), ('8:30–9:30', 'NDA GAT chapter + 20 words'), ('9:30–9:45', 'News: defence, awards, sports'), ('10:15', 'Sleep (7.5 hours)')])}</div>
<div><h3>Summer vacation (mid-May – June)</h3>{tt([('6:00', 'Wake up, run 3 km'), ('7:00–10:00', 'Maths: new chapter + 40 questions'), ('10:00–10:30', 'Break'), ('10:30–12:30', 'GK chapter + notes'), ('12:30–4:00', 'Lunch, rest, school homework'), ('4:00–5:00', 'English: grammar + 20 words'), ('5:00–6:00', 'Maths practice from PYQs'), ('6:30–7:30', 'Sport / gym'), ('9:00–9:45', 'Error notebook + news'), ('10:30', 'Sleep')])}</div>
</div>
<div class="grid2">
<div><h3>Annual-exam season (Feb–Mar)</h3>{tt([('Morning', '20 min vocabulary (flashcards)'), ('Night', '15 min news'), ('Rest of day', 'School exams only. Nothing else for NDA.')])}</div>
<div><h3>Mock Sunday (Jul–Sep)</h3>{tt([('10:00–12:30', 'Full Maths mock, real exam timing'), ('12:30–2:00', 'Lunch, no screens'), ('2:00–4:30', 'Full GAT mock'), ('5:00–7:00', 'Analysis: every wrong + every skipped question'), ('Night', 'Rest. Plan the next week.')])}</div>
</div>
''')

# 14. Books
page(f'''
<span class="kicker" id="s-books">Less is more</span>
<h2>What to study from</h2>
<p class="lead">Toppers use few sources and revise them many times. Pick one book per subject and finish it three times.</p>
<table>
<tr><th>Subject</th><th>Learn from</th><th>Practise from</th></tr>
<tr><td>Maths</td><td>NCERT Class 11 &amp; 12 (theory and examples)</td><td>Past NDA papers chapter-wise; one NDA maths guide for extra questions</td></tr>
<tr><td>Physics, Chemistry, Biology</td><td>NCERT Science 9 &amp; 10, then Class 11 basics</td><td>GK PYQs of the last 10 years</td></tr>
<tr><td>History, Geography, Polity, Economics</td><td>NCERT 6–10 social science; one general studies book for NDA</td><td>GK PYQs</td></tr>
<tr><td>English</td><td>A grammar book you like; a vocabulary book or app</td><td>English section of every NDA paper since 2015</td></tr>
<tr><td>Current affairs</td><td>Daily news (15 min) + one monthly magazine</td><td>Monthly quizzes</td></tr>
<tr><td>Full mocks</td><td colspan="2">Real NDA papers under exam timing. The SSB Arena NDA 2 2027 Capsule has recent papers as timed tests with instant scores (last page).</td></tr>
</table>
<h3>Make three notebooks</h3>
<div class="grid3">
<div class="card"><h4>1 · Formula book</h4>Every maths formula and trick, chapter-wise. Read it for 10 minutes before each maths session.</div>
<div class="card"><h4>2 · Error notebook</h4>Every wrong mock question: the question, your mistake, the right idea. This is your September revision.</div>
<div class="card"><h4>3 · GK + words</h4>One line per fact, 20 words a day with a sentence each. Revise every Sunday.</div>
</div>
''')

# 15. Mocks
page(f'''
<span class="kicker" id="s-mocks">Where marks are really made</span>
<h2>How to take and analyse a mock</h2>
<p class="lead">A mock without analysis is just a test. The marks come from what you do in the two hours after it.</p>
<ol>
<li><b>Real conditions.</b> 10:00 for Maths, 14:00 for GAT, OMR-style answer sheet, no phone, no breaks.</li>
<li><b>Mark every question</b> while solving: ✓ sure, ? two-option guess, ✗ skipped.</li>
<li><b>Score honestly</b> with negative marking. Log it in the tracker (last pages).</li>
<li><b>Sort every lost mark</b> into one of four boxes:
  <table><tr><th>Box</th><th>Meaning</th><th>Fix</th></tr>
  <tr><td>Didn’t know</td><td>Never studied it</td><td>Add the chapter to next week’s plan</td></tr>
  <tr><td>Forgot</td><td>Studied, couldn’t recall</td><td>Formula book / GK notebook, revise Sunday</td></tr>
  <tr><td>Silly mistake</td><td>Knew it, slipped</td><td>Error notebook; slow down on that type</td></tr>
  <tr><td>Time</td><td>Could do it, ran out of time</td><td>Practise the two-round method</td></tr></table></li>
<li><b>Redo</b> every wrong question without looking at the solution, 3 days later.</li>
</ol>
<div class="tip"><b>How many mocks?</b> 1 diagnostic in March, then 1 a week from June, 2 a week in the last three weeks: about <b>20 full mocks</b> plus mini tests. Students who clear NDA comfortably have usually seen every recent paper at least once.</div>
''')

# 16. Form + medical
page(f'''
<span class="kicker" id="s-form">Don’t lose it on paperwork</span>
<h2>Application form, documents and medical check</h2>
<h3>Before 12 May 2027</h3>
<ul class="check">
<li>Create your One Time Registration (OTR) on upsconline.nic.in with your own email and phone.</li>
<li>Name and date of birth exactly as on your Class 10 certificate.</li>
<li>Recent photo (white background, face clearly visible) and signature, scanned to UPSC’s size limits.</li>
<li>A photo ID: Aadhaar, or school ID if allowed. Keep its number handy.</li>
<li>Decide your wing order (Army, Navy, Air Force, Naval Academy) and centre.</li>
<li>Fee ₹100 by UPI/card/net banking (exempt for SC/ST and women).</li>
</ul>
<div class="warn"><b>Apply in the first week</b> of the window, check the confirmation page and save the PDF. Wrong photo or name mismatch can reject a form, and the site is slowest in the last two days.</div>
<h3>Self-check your medical early (do this in January)</h3>
<table>
<tr><th>Check</th><th>Why it matters</th><th>What to do</th></tr>
<tr><td>Eyesight &amp; colour vision</td><td>Strict for Air Force and Navy</td><td>Get an eye test now. Check the notification for limits.</td></tr>
<tr><td>Height &amp; weight</td><td>Minimum height (men ~157 cm, more for Air Force) and weight-for-height</td><td>If overweight, start running daily from January.</td></tr>
<tr><td>Ears (wax), nose, teeth</td><td>Common, easy-to-fix rejections</td><td>Visit an ENT and a dentist before the SSB.</td></tr>
<tr><td>Knock knees, flat feet</td><td>Checked at the SSB medical</td><td>Ask a doctor early; some improve with exercise.</td></tr>
<tr><td>Tattoos</td><td>Rules on placement</td><td>Don’t get one before joining.</td></tr>
</table>
<p class="small muted">This is general guidance; the notification and the medical board decide.</p>
''')

# 17. Mistakes
mistakes = [
    ('Waiting for school to teach Class 12 maths', 'Integration, DE, vectors and 3D arrive too late. Self-study them in March–June.'),
    ('Ignoring English', '200 marks, and 4 marks a question. A daily 20-minute habit beats a September crash course.'),
    ('Dropping NDA completely in exam season', 'Keep 35 minutes a day so the habit and vocabulary never reset.'),
    ('Sacrificing Class 11 marks', 'You need to pass Class 12, and a weak Class 11 foundation hurts Class 12 maths.'),
    ('Blind guessing', 'Random guesses average zero and add stress. Guess only after cutting an option.'),
    ('No mocks before August', 'Speed is half the exam. Start full mocks in June.'),
    ('Too many books', 'One book per subject, revised three times.'),
    ('Skipping current affairs', '~11 questions a paper. 15 minutes a day is enough.'),
    ('Missing the form deadline or making form errors', 'Apply in the first week after 12 May.'),
    ('Ignoring fitness and medicals', 'Fix eyes, ears, weight early. The SSB and medical are not far after the result.'),
    ('Phone and sleep', 'Exam is at 10 AM. Train your body to be sharp then: sleep by 10:30, phone outside the room.'),
    ('Treating NDA as only a written exam', '900 of 1,800 marks are the SSB. Start 10 minutes of SSB practice a day from July.'),
]
page(f'''
<span class="kicker" id="s-mistakes">Learn from others</span>
<h2>12 mistakes that cost NDA seats</h2>
<table>
<tr><th>#</th><th>Mistake</th><th>Do this instead</th></tr>
{''.join(f'<tr><td class="num">{i + 1}</td><td><b>{e(a)}</b></td><td>{e(b)}</td></tr>' for i, (a, b) in enumerate(mistakes))}
</table>
''')

# 18. Final 30 days
page(f'''
<span class="kicker" id="s-final">Finish strong</span>
<h2>The last 30 days and exam day</h2>
<div class="grid2">
<div class="card"><h4>Days 30 → 8</h4><ul><li>2 full mocks a week (Wed, Sun)</li><li>Formula book every morning</li><li>Error notebook every night</li><li>Current affairs of the last 12 months, twice</li><li>Download admit card; check centre route</li></ul></div>
<div class="card"><h4>Days 7 → 1</h4><ul><li>No new topics</li><li>1 light maths paper on alternate days</li><li>Sleep by 10:30, awake by 6:30</li><li>Visit the centre if it is far</li><li>Day before: only formula book and rest</li></ul></div>
</div>
<h3>Exam-day checklist (Sunday 19 September 2027)</h3>
<ul class="check">
<li>Printed admit card (2 copies) + the photo ID named on it</li>
<li>2 passport photos (in case asked)</li>
<li>Black ballpoint pens (2–3), nothing electronic, no watch with smart features</li>
<li>Reach the centre an hour early; gates close before the paper starts</li>
<li>Light lunch between papers; water; do not discuss Maths answers before GAT</li>
<li>Fill the OMR roll number and booklet series carefully; check each bubble</li>
</ul>
<div class="good"><b>Mindset:</b> you are not competing with 4 lakh people. You are competing with the version of you who sat the March diagnostic. Beat that score every month and the cutoff takes care of itself.</div>
''')

# 19. Trackers
maths_ck = ''.join(f'<tr><td>{e(n)}</td><td></td><td></td><td></td><td></td></tr>' for _, n, *_ in MATHS)
gk_ck = ''.join(f'<tr><td>{e(n)}</td><td></td><td></td><td></td><td></td></tr>' for n, *_ in GK) + ''.join(f'<tr><td>English: {e(n)}</td><td></td><td></td><td></td><td></td></tr>' for _, n, _ in ENGLISH)
page(f'''
<span class="kicker" id="s-trackers">Print these</span>
<h2>Tracker: chapter checklist</h2>
<p class="lead">Tick each column as you finish it. Aim to have every row fully ticked by 29 August.</p>
<table><tr><th>Maths chapter</th><th>Theory</th><th>PYQs</th><th>Revision 1</th><th>Revision 2</th></tr>{maths_ck}</table>
<table><tr><th>GAT subject</th><th>Theory</th><th>PYQs</th><th>Revision 1</th><th>Revision 2</th></tr>{gk_ck}</table>
''')
mock_rows = ''.join(f'<tr><td class="num">{i}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>' for i in range(1, 21))
page(f'''
<h2>Tracker: mock log</h2>
<p class="lead">Write every full mock here. Watch the last column climb.</p>
<table><tr><th>#</th><th>Date</th><th>Maths /300</th><th>English /200</th><th>GK /400</th><th>Total /900</th><th>Biggest leak</th></tr>{mock_rows}</table>
''')

# 20. SSB
page(f'''
<span class="kicker" id="s-ssb">Half the marks</span>
<h2>After the written: the SSB</h2>
<p class="lead">The written result usually comes within about a month, and SSB dates follow soon after. 900 of the 1,800 final marks come from the SSB, and most candidates are screened out on Day 1.</p>
<table>
<tr><th>Day</th><th>What happens</th><th>Start practising</th></tr>
<tr><td>Day 1 · Screening</td><td>OIR (verbal &amp; non-verbal reasoning) and PPDT (picture story + group discussion)</td><td>From July: one OIR set and one PPDT story a week</td></tr>
<tr><td>Day 2 · Psychology</td><td>TAT, WAT, SRT, Self-Description</td><td>From August: 10 WAT words a day</td></tr>
<tr><td>Days 3–4 · GTO</td><td>Group tasks, lecturette, obstacles, command task</td><td>Fitness from today; one lecturette a week after the exam</td></tr>
<tr><td>Days 4–5 · Interview &amp; conference</td><td>Personal interview with the IO; final board</td><td>Know your PIQ form answers, family, school, hobbies, news</td></tr>
</table>
<div class="tip"><b>Do 10 minutes of SSB a day from July.</b> It costs almost nothing during NDA prep and puts you months ahead of candidates who start after the result.</div>
''')

# 21. Capsule promo (last page)
nda2_tests = len(PAPERS) * 2
page(f'''
<div class="brand" style="font-weight:900;letter-spacing:3px;color:#fbbf24;font-size:13px">YOUR NEXT STEP</div>
<h2 id="s-capsule" style="font-size:36px;margin-top:10px">The SSB Arena<br>NDA 2 2027 Capsule</h2>
<p style="color:#cbd5e1;font-size:16px">This guide tells you <b>what</b> to study and <b>when</b>. The capsule is where you <b>practise</b> it, from today to the end of exam day.</p>
<div class="grid2" style="margin-top:18px">
<div class="card"><h4>📝 Real NDA papers as timed tests</h4>Recent NDA Maths and GAT papers in exam format: real timer, +/− marking, instant score and answer review.</div>
<div class="card"><h4>⚡ Mini tests for school days</h4>Maths 15 questions in 20 minutes, GAT 30 in 30. Perfect for the 45-minute slots in this plan.</div>
<div class="card"><h4>🎯 Chapter-wise practice sets</h4>The same chapter tags used in this guide’s analysis, so you can drill your weakest chapter every week of Phase 5.</div>
<div class="card"><h4>🪖 SSB Pack included till exam day</h4>PPDT, OIR, WAT, SRT, TAT, lecturette and OLQ analysis, so you start SSB prep alongside the written.</div>
</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:22px;margin-top:26px">
<div><div class="price">₹399</div><div style="color:#cbd5e1;font-size:13px">once · access till 19 Sep 2027, 11:59 PM</div></div>
<a class="cta" href="{CAPSULE_URL}">Get the NDA 2 2027 Capsule →</a>
</div>
<p style="color:#94a3b8;font-size:13px;margin-top:18px">Open <b>ssbarena.onrender.com</b> → Exams → NDA 2 2027. Free sample tests are open before you pay.</p>
<div style="margin-top:28px;padding-top:16px;border-top:1px solid rgba(255,255,255,.15);color:#94a3b8;font-size:12px">
Made by SSB Arena, the SSB simulator for PPDT, OIR, WAT, SRT, TAT and lecturette. Instagram: @ssb.arena<br>
This guide is for the buyer’s personal use. Please don’t share it; tell your friends where to get it instead. Jai Hind.
</div>
''', 'promo')

body = '\n'.join(pages)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w') as f:
    f.write(f'<!-- Generated by scripts/nda2-guide/build.py. Edit the script, not this file. -->\n{body}\n')
print('wrote', OUT, len(body), 'bytes;', len(pages), 'sections; late-Class-12 Qs', round(late_q, 1))
