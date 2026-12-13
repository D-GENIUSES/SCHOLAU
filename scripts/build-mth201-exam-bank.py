"""Extracted December 13 attachments: reviewed bank adaptations, with SymPy checks."""
import hashlib
import json
from pathlib import Path
import sympy as s

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'supabase/content/mth-201-exam-20261213'
OUT.mkdir(parents=True, exist_ok=True)
x, y, z, h, t = s.symbols('x y z h t', real=True)
rows = []
sources = []
checks = []

def tex(expr):
    return r'\(' + s.latex(expr) + r'\)'

def source(number, text, key=None, note=None):
    sources.append(dict(number=number, text=text, bank_key=key or f'mth201-exam-20261213-{number}', editorial_note=note))

def add(number, prompt, answer, wrong, explanation, lesson):
    options = [answer] + wrong
    assert len(options) == len(set(options)) == 4
    shift = len(rows) % 4
    options = options[shift:] + options[:shift]
    rows.append(dict(logical_question_key=f'mth201-exam-20261213-{number}', course_code='MTH 201', pool='learning', usage=['practice','mock'], difficulty='intermediate', answer_format='standard', prompt=prompt, options=[dict(label=chr(65+i),body=a) for i,a in enumerate(options)], correct_option=chr(65+options.index(answer)), explanation=explanation, lesson_title=lesson, source_numbers=[number], source_reference=f'Adeleke University MTH 201 extension examination, 2024/2025, question {number}; owner-supplied photograph; reviewed MCQ adaptation'))

def checked(name, actual, expected):
    assert s.simplify(actual-expected) == 0, name
    checks.append(dict(name=name, actual=str(actual), expected=str(expected)))

source('1a', 'Find the derivative of x^(2x).', note='Exponent read as 2x. State x>0 for the real logarithmic derivative.')
answer = x**(2*x)*(2*s.log(x)+2)
checked('1a derivative', s.diff(x**(2*x),x), answer)
add('1a', r'For \(x>0\), find \(\frac{d}{dx}x^{2x}\).', tex(answer), [tex(2*x*x**(2*x-1)),tex(2*x**(2*x)*s.log(x)),tex(x**(2*x)*(s.log(x)+1))], r'Logarithmic differentiation gives \(\ln y=2x\ln x\), hence \(y\prime/y=2\ln x+2\).', 'Successive and nth derivatives')
source('1b', 'Evaluate integral ln x.', note='Supply the omitted dx and state x>0.')
checked('1b antiderivative', s.diff(x*s.log(x)-x,x),s.log(x))
add('1b', r'Evaluate \(\int\ln x\,dx\) for \(x>0\).', r'\(x\ln x-x+C\)', [r'\(x\ln x+C\)',r'\(1/x+C\)',r'\((\ln x)^2/2+C\)'], r'Integration by parts with \(u=\ln x\) and \(dv=dx\) gives \(x\ln x-\int1\,dx\).', 'Integration by parts')
source('1c', 'Evaluate lim((x,y)->(0,0)) x^2 y^2/(x^4+y^4).')
f=x*x*y*y/(x**4+y**4)
checked('1c along y=0', f.subs(y,0),0)
checked('1c along y=x', f.subs(y,x),s.Rational(1,2))
add('1c', r'Evaluate \(\lim_{(x,y)\to(0,0)}\frac{x^2y^2}{x^4+y^4}\).', 'The limit does not exist.', ['0','1/2','1'], r'Along \(y=0\) the value is 0; along \(y=x\), for \(x\ne0\), it is \(1/2\). Different path limits rule out a limit.', 'Limits and continuity in two variables')
source('2a', "State Rolle's theorem and verify it for f(x)=4x^3+x^2-4x-1 on [-1,1].", 'maths201-20261212-047', 'Reuse existing checked theorem application.')
source('2b', 'Apply the mean value theorem to log x and prove 0<1/log(1+x)-1/x<1.', 'maths201-20261212-052', 'Existing adaptation explicitly states x>0 and natural logarithms.')
source('2c', 'If u=arcsin(x-y), x=3t, y=4t^3, show using total differentiation that du/dt=3/sqrt(1-t^2).', 'maths201-20261212-103', 'Printed positive simplification is valid only for -1/2<t<1/2. Reuse the general chain-rule derivative on |3t-4t^3|<1.')
checked('2c chain rule', s.diff(s.asin(3*t-4*t**3),t),(3-12*t*t)/s.sqrt(1-(3*t-4*t**3)**2))
source('3a', 'Expand x^5-2x^4-x^2+x+1 in powers of x+1.', note='The attached exam has -2x^4, unlike +2x^4 in the earlier PDF; this is a distinct question.')
p=x**5-2*x**4-x*x+x+1
a=s.expand(p.subs(x,h-1))
checked('3a shifted polynomial', a.subs(h,x+1),p)
add('3a', r'Let \(h=x+1\). Expand \(x^5-2x^4-x^2+x+1\) in powers of \(h\).',tex(a),[tex(a+2),tex(a+4*h**4),tex(-a)], r'Substitute \(x=h-1\), expand each power and collect terms. The result is exact.', 'Taylor expansion about a nonzero point')
source('3b', 'Expand sin x in Maclaurin series. Hence prove e^(x sin x)=1+x^2+(1/3)x^4+(1/120)x^6.', note='Printed finite equality is a truncated series; include O(x^8).')
a=1+x*x+x**4/3+x**6/120
checked('3b Maclaurin series',s.series(s.exp(x*s.sin(x)),x,0,8).removeO(),a)
add('3b', r'Using the Maclaurin series for \(\sin x\), find the expansion of \(e^{x\sin x}\) through degree 6.',tex(a)+r'\(+O(x^8)\)',[tex(1+x*x+x**4/2+x**6/6)+r'\(+O(x^8)\)',tex(1+x*x-x**4/3+x**6/120)+r'\(+O(x^8)\)',tex(1+x*x+x**4/3-x**6/120)+r'\(+O(x^8)\)'], r'Use \(x\sin x=x^2-x^4/6+x^6/120+O(x^8)\) in \(e^v=1+v+v^2/2+v^3/6+O(v^4)\). The coefficients of \(x^4\) and \(x^6\) are \(1/3\) and \(1/120\).', 'Maclaurin series and binomial expansion')
source('4a', 'If u=e^x(x cos y-y sin y), verify u_xx+u_yy=0.', 'maths201-20261212-084')
g=x**3+y**3+z**3-3*x*y*z
u=s.log(g)
D=lambda expr: sum(s.diff(expr,v) for v in [x,y,z])
source('4b', 'Given u=log(x^3+y^3+z^3-3xyz), show u_x+u_y+u_z=3/(x+y+z).', note='Natural logarithm; require its argument to be positive.')
checked('4b first operator',D(u),3/(x+y+z))
add('4b', r'Let \(u=\ln(x^3+y^3+z^3-3xyz)\), where the logarithm argument is positive. Find \(u_x+u_y+u_z\).',r'\(3/(x+y+z)\)',[r'\(1/(x+y+z)\)',r'\(3(x+y+z)\)','0'], r'Factor the argument as \((x+y+z)(x^2+y^2+z^2-xy-yz-zx)\). The sum of the three derivatives of the second factor is zero, leaving \(3/(x+y+z)\).', 'Sum, product and quotient rules for partial derivatives')
source('4c', 'The displayed operator (d/dx+d/dy+d/dz) applied to u is stated as -9(x+y+z)^(-2).', note='The printed operator omits its square. This is the second application D^2u, not Du; restate u and D explicitly.')
checked('4c second operator',D(D(u)),-9/(x+y+z)**2)
add('4c', r'Let \(u=\ln(x^3+y^3+z^3-3xyz)\) on its real domain and \(D=\partial_x+\partial_y+\partial_z\). Find \(D^2u\).',r'\(-9/(x+y+z)^2\)',[r'\(-3/(x+y+z)^2\)',r'\(9/(x+y+z)^2\)',r'\(3/(x+y+z)\)'], r'Since \(Du=3/(x+y+z)\), applying each of the three derivatives gives \(-3/(x+y+z)^2\); their sum is \(-9/(x+y+z)^2\).', 'Chain rule and second partial derivatives')
source('5a', 'If u=log(x^3+y^3-x^2y-xy^2), prove u_xx+2u_xy+u_yy=-4(x+y)^(-2).', note='Natural logarithm on its real domain; the faint exponent on the right is read as -2.')
u=s.log(x**3+y**3-x*x*y-x*y*y)
checked('5a second directional derivative',s.diff(u,x,2)+2*s.diff(u,x,y)+s.diff(u,y,2),-4/(x+y)**2)
add('5a', r'For \(u=\ln(x^3+y^3-x^2y-xy^2)\), where the logarithm argument is positive, find \(u_{xx}+2u_{xy}+u_{yy}\).',r'\(-4/(x+y)^2\)',[r'\(-2/(x+y)^2\)',r'\(4/(x+y)^2\)','0'], r'Factor the argument as \((x+y)(x-y)^2\). With \(D=\partial_x+\partial_y\), the factor \(x-y\) is unchanged by D, so \(Du=2/(x+y)\) and \(D^2u=-4/(x+y)^2\).', 'Chain rule and second partial derivatives')
source('5b', 'Show d(x,y,z)/d(r,theta,phi)=r^2 sin(theta)/4, given x=sqrt(vw), y=sqrt(uw), z=sqrt(uv), u=r sin(theta) cos(phi), v=r sin(theta) sin(phi), w=r cos(theta).', note='Restrict to r>0 and 0<theta,phi<pi/2 so all radicals are differentiable.')
U,V,W=s.symbols('U V W',positive=True)
r,th,ph=s.symbols('r theta phi',real=True)
j1=s.Matrix([s.sqrt(V*W),s.sqrt(U*W),s.sqrt(U*V)]).jacobian([U,V,W]).det()
j2=s.Matrix([r*s.sin(th)*s.cos(ph),r*s.sin(th)*s.sin(ph),r*s.cos(th)]).jacobian([r,th,ph]).det()
checked('5b composed Jacobian',s.trigsimp(j1*j2),r*r*s.sin(th)/4)
add('5b', r'Let \(x=\sqrt{vw},\ y=\sqrt{uw},\ z=\sqrt{uv}\), where \(u=r\sin\theta\cos\phi,\ v=r\sin\theta\sin\phi,\ w=r\cos\theta\). For \(r>0\) and \(0<\theta,\phi<\pi/2\), find \(\partial(x,y,z)/\partial(r,\theta,\phi)\).',r'\(r^2\sin\theta/4\)',[r'\(r^2\sin\theta\)',r'\(-r^2\sin\theta/4\)',r'\(r\sin\theta/4\)'], r'The Jacobian chain rule multiplies \(\partial(x,y,z)/\partial(u,v,w)=1/4\) by the spherical-coordinate Jacobian \(r^2\sin\theta\).', 'Jacobians and coordinate changes')
source('handwritten', 'Show that if u=arcsin((x+y)/(sqrt(x)+sqrt(y))), then x u_x+y u_y=(1/2)tan u.', 'maths201-20261212-102', 'Handwritten radical strokes overlap; interpreted as sqrt(x)+sqrt(y), matching the stated homogeneous identity and the independently supplied earlier PDF entry 102. Existing bank question states the interior differentiability domain.')
assert len(rows)==9 and len(sources)==14
existing=json.loads((ROOT/'supabase/content/maths-201-20261212/questions.json').read_text(encoding='utf8'))
by_key={q['logical_question_key']:q for q in existing}
reused=[by_key[a['bank_key']] for a in sources if a['bank_key'] in by_key]
assert len(reused)==5
for name,data in [('questions.json',rows),('source-entries.json',sources),('reused-questions.json',reused),('symbolic-checks.json',checks),('lessons.json',[]),('held-for-review.json',[])]:
    (OUT/name).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(f'Extracted {len(sources)} parts: {len(rows)} new bank questions, {len(reused)} existing matches; {len(checks)} symbolic checks passed.')
