"""Reproducible, reviewed MCQ adaptations of the supplied MATHS 201 PDF.
Run with Python + SymPy. Source text is preserved in source-entries.json.
"""
import json, re, hashlib
from pathlib import Path
import sympy as s

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'supabase/content/maths-201-20261212'
OUT.mkdir(parents=True, exist_ok=True)
x,y,z,n,t,r,theta,phi,u,v,w = s.symbols('x y z n t r theta phi u v w', real=True)
E=s.exp; L=s.log; S=s.sin; C=s.cos
source=json.loads((OUT/'source-entries.json').read_text(encoding='utf8'))
entries={a['number']:a for a in source}
rows=[]; checks=[]
existing=json.loads((ROOT/'supabase/content/explanatory-maths-20261025/mth-201.json').read_text())['lessons']
titles={i+1:a['title'] for i,a in enumerate(existing)}
new={5:('Domains of real functions','Require nonnegative radicands and nonzero denominators. A square root in a denominator requires a strictly positive radicand.'),6:('Continuity and epsilon-delta limits','Continuity at a means the limit equals f(a). For a linear function mx+b, |f(x)-f(a)|=|m||x-a|, so delta=epsilon/|m| suffices when m is nonzero.'),21:('Successive and nth derivatives','Differentiate repeatedly, retaining chain-rule factors. For n >= 1, the nth derivative of A/(ax+b) is A(-1)^n n! a^n/(ax+b)^(n+1).'),23:('Rolle and mean value theorems','A continuous function on [a,b], differentiable on (a,b), has f\'(c)=(f(b)-f(a))/(b-a). If the endpoint values agree, Rolle\'s theorem gives f\'(c)=0.'),32:('Limits and continuity in two variables','Polynomial limits follow by substitution. Rational functions are continuous wherever the denominator is nonzero. A piecewise value must equal the limit to give continuity.'),47:('Euler theorem for homogeneous functions','If v(tx,ty)=t^k v(x,y), then x v_x+y v_y=k v. For v=sin(u), the chain rule gives cos(u)(x u_x+y u_y)=k sin(u).'),48:('Total derivatives along a curve','For u(x(t),y(t)), du/dt=u_x dx/dt+u_y dy/dt. The derivative exists where the component derivatives and composition are defined.'),49:('Jacobians and coordinate changes','The Jacobian is the determinant of the derivative matrix, with rows in the stated output order and columns in the stated input order. Reversing one order changes its sign.'),50:('Two-variable stationary point classification','Solve f_x=f_y=0, then compute D=f_xx f_yy-f_xy^2. D<0 gives a saddle, D>0 with f_xx>0 a minimum, and D>0 with f_xx<0 a maximum. D=0 is inconclusive.')}
mapping={9:6,22:21,24:23,34:32}
oldmap={8:None,12:2,13:3,14:6,18:9,19:8,20:9,26:14,28:16,29:17,30:17,31:18,35:10,36:10,37:12,38:12,39:11,40:11,41:12,42:13}
def topic(k):
    q=entries[k]['topic_number']; q=mapping.get(q,q)
    if q in new:return new[q][0]
    if q==8:return 'Meaning of limits and indeterminate 0/0'
    return titles[oldmap[q]]
def math(a): return r'\('+s.latex(a)+r'\)'
def add(k,answer,wrong,explanation,prompt=None,suffix='',refs=None):
    opts=[answer]+wrong
    assert len(opts)==4 and len(set(opts))==4,(k,opts)
    shift=k%4; opts=opts[shift:]+opts[:shift]
    rows.append(dict(logical_question_key=f'maths201-20261212-{k:03}{suffix}',course_code='MTH 201',pool='learning',usage=['practice','mock'],difficulty='intermediate',answer_format='standard',prompt=prompt or entries[k]['text'],options=[dict(label=chr(65+i),body=a) for i,a in enumerate(opts)],correct_option=chr(65+opts.index(answer)),explanation=explanation,source_reference=f"MATHS_201_Complete_Topics_and_Questions.pdf, page {entries[k]['page']}, entries {refs or k}; adapted to MCQ",lesson_title=topic(k),source_numbers=refs if isinstance(refs,list) else [k]))
def symbolic(k,expr,answer,wrong,explanation,prompt=None,variable=x,integral=False):
    for bad in wrong:
        diff=s.diff(bad-answer,variable) if integral else bad-answer
        assert s.simplify(diff)!=0,(k,bad)
    if integral:
        assert s.simplify(s.diff(answer,variable)-expr)==0,k
        checks.append(dict(number=k,kind='antiderivative',expression=str(expr),answer=str(answer)))
    tail=' + C' if integral else ''
    add(k,math(answer)+tail,[math(a)+tail for a in wrong],explanation,prompt)

for k,a,b in [(1,'[-1, 1]',['(-1, 1)','[1, infinity)','All real numbers']),(2,'All real numbers except 2',['All real numbers except 1','All real numbers','(2, infinity)']),(3,'(1, 2)',['[1, 2]','(-infinity, 1) union (2, infinity)','All real numbers except 1 and 2']),(4,'[1, 2]',['(1, 2)','(-infinity, 1] union [2, infinity)','All real numbers']),(5,'(0, infinity)',['[0, infinity)','All real numbers','(-infinity, 0)']),(6,'(-infinity, 1)',['(-infinity, 1]','(1, infinity)','All real numbers except 1']),(7,'All real numbers',['All real numbers except 0','[0, infinity)','[0, 1]'])]:
    add(k,a,b,'Require the radicand to be nonnegative, and strictly positive if its square root is a denominator. Exclude zero denominators. For the piecewise function, the three specified branches cover every real number.' if k==7 else {1:'1-x^2 >= 0 gives -1 <= x <= 1.',2:'Only the denominator restricts x: x-2 must not be zero.',3:'(1-x)(x-2) must be strictly positive, which holds only for 1<x<2.',4:'(1-x)(x-2) >= 0 holds for 1<=x<=2.',5:'The denominator sqrt(x) is real and nonzero exactly when x>0.',6:'1-x must be strictly positive, giving x<1.'}[k])
for k,a,f in [(8,1,'3x-1'),(9,4,'3x+2')]:add(k,'delta = epsilon/3',['delta = epsilon','delta = 3epsilon','delta = 1 for every epsilon'],'The difference |f(x)-f(a)| is 3|x-a|. Thus |x-a|<epsilon/3 implies |f(x)-f(a)|<epsilon.',f'For f(x)={f} at a={a}, which choice of delta proves continuity for every epsilon>0?')
add(10,'|sin(x)-sin(a)| <= |x-a|',['|sin(x)-sin(a)| = 1','sin(x)=sin(a) for all x','sin(x) is undefined at a=0'],'The sine difference identity and |sin t|<=|t| give the bound; delta=epsilon proves continuity.','Which bound proves that sin(x) is continuous at every real a?')
add(11,'A product of continuous functions is continuous',['A quotient is continuous even when its denominator is zero','Every bounded function is continuous','Every periodic function is continuous'],'sin^2(x)=sin(x)sin(x), and sine is continuous everywhere.','Which theorem proves continuity of sin^2(x) from continuity of sin(x)?')
add(12,'2',['0','1','Does not exist'],'Cancel x-1 for x!=1 to obtain x+1; its limit is 2.')
add(13,'1/2',['1','0','Does not exist'],'Rationalization gives 1/(sqrt(x)+1), whose limit is 1/2.')
add(14,'It does not exist: sequences approaching 0 give values 1 and -1',['It is 0','It is 1','It is -1'],'For x_n=1/(2pi n), cos(1/x_n)=1; for y_n=1/((2n+1)pi), it is -1.','What is lim(x->0) cos(1/x)?')
add(15,'No two-sided limit; the one-sided limits have opposite signs',['0','Positive infinity from both sides','Negative infinity from both sides'],'1/x tends to positive infinity from the right and negative infinity from the left.','What happens to 1/x as x approaches 0?')
add(16,'delta = epsilon/4',['delta = epsilon','delta = 4epsilon','delta = 2epsilon'],'|(4x-2)-2|=4|x-1|, so delta=epsilon/4 suffices.','Which delta proves lim(x->1)(4x-2)=2 for every epsilon>0?')
integrands={17:(3*x+2)**4,18:(4*x-3)**2,19:C(3*x),20:E(5*x+2),21:x**2*L(x),22:x**2*E(3*x),23:E(5*x)*S(3*x),24:x**4*C(2*x),25:x**3*L(x+4),26:x**4*E(3*x),27:E(2*x)*C(4*x),28:x*L(x),29:(5*x-10)/(x*x-3*x-4),30:1/(x*x+x-2),31:(2*x+4)/(x**3-2*x*x),32:(x*x+x-2)/(3*x**3-x*x+3*x-1),33:(3*x**4+4*x**3+16*x*x+20*x+9)/((x+2)*(x*x+3)**2),34:x*x*C(2*x),35:E(x)*C(x),37:E(-x)*C(3*x),38:E(-2*x)*S(3*x),39:x*E(x),40:x**3*E(x),41:x*x*S(x),42:x**3*C(x)}
for k,f in integrands.items():
    a=s.integrate(f,x)
    # Write real logarithms as log(abs(...)); validate on each nonsingular interval.
    def display(q):
        if 29<=k<=33:
            q=q.replace(lambda a:a.func==s.log,lambda a:L(s.Abs(a.args[0])))
        return math(q)
    assert s.simplify(s.diff(a,x)-f)==0,k
    wrong=[-a,2*a,a+x]
    checks.append(dict(number=k,kind='antiderivative',expression=str(f),answer=str(a)))
    method='Substitute the inner linear expression and include its reciprocal derivative.' if k<=20 else 'Apply integration by parts, repeating as needed; for rational integrands first use partial fractions.'
    add(k,display(a)+' + C',[display(b)+' + C' for b in wrong],method+' Differentiating the correct option returns '+math(f)+'. Work on an interval where the integrand is defined; C is arbitrary.',prompt='Evaluate '+math(s.Integral(f,x))+'.',refs=[28,36] if k==28 else None)
add(43,'-6(2x+7)^(-4), 48(2x+7)^(-5), -480(2x+7)^(-6)',['-3(2x+7)^(-4), 12(2x+7)^(-5), -60(2x+7)^(-6)','6(2x+7)^(-4), 48(2x+7)^(-5), 480(2x+7)^(-6)','-6(2x+7)^(-3), 48(2x+7)^(-3), -480(2x+7)^(-3)'],'Apply the power rule and multiply by the inner derivative 2 at every differentiation.')
for k,A,B,D in [(44,8,1,2),(45,9,2,3)]:
    a=A*(-1)**n*s.factorial(n)*B**n/(B*x+D)**(n+1)
    add(k,math(a),[math(-a),math(a/(n+1)),math(a*(B*x+D))],'Each derivative lowers the power by one and multiplies by the current exponent and the inner derivative. Assume n is a positive integer.',prompt=entries[k]['text']+' Take n >= 1.')
a=(-1)**n*s.factorial(n)*(-4/(x+2)**(n+1)+s.Rational(9,2)*2**n/(2*x+3)**(n+1))
for order in range(1,6):
    assert s.simplify(a.subs(n,order)-s.diff(x*x/((x+2)*(2*x+3)),x,order))==0
add(46,math(a),[math(-a),math(a+ s.Rational(1,2)),math((-1)**n*s.factorial(n)*(4/(x+2)**(n+1)+s.Rational(9,2)*2**n/(2*x+3)**(n+1)))],'First write y=1/2-4/(x+2)+(9/2)/(2x+3). The constant vanishes for n>=1; differentiate each reciprocal.',prompt=entries[46]['text']+' Take n >= 1.')
for k,ans,wrong,why in [(47,'(-1-sqrt(49))/12 and (-1+sqrt(49))/12',['-1 and 1','0 only','-1/2 and 1/2'],'f(-1)=f(1)=0 and f\'(x)=12x^2+2x-4. Its roots are -2/3 and 1/2, both interior.'),(48,'1/sqrt(2)',['0','1/2','1'],'Endpoint values are zero; f\'(x)=2x-4x^3 vanishes at the interior point 1/sqrt(2).'),(49,'3pi/4',['pi/4','pi/2','pi'],'Endpoint values vanish. f\'(x)=e^x(sin x+cos x)=0 gives 3pi/4 in (0,pi).'),(50,'0',['pi/4','-pi/4','pi/2'],'The endpoint values are both 1/2, and f\'(x)=-sin(2x) vanishes at 0.'),(51,'2-sqrt(21)/3 and 2+sqrt(21)/3',['1 and 3','2 only','0 and 4'],'The secant slope is (6-(-6))/4=3. Solve 3x^2-12x+11=3 to obtain 2 +/- sqrt(21)/3.')]:
    if k==47:ans='-2/3 and 1/2'
    add(k,ans,wrong,why,prompt=entries[k]['text']+' Which interior value(s) c satisfy the theorem?')
add(52,'x/(1+x) < ln(1+x) < x',['ln(1+x)>x for all x>0','ln(1+x)<0 for all x>0','ln(1+x)=x for all x>0'],'MVT on [1,1+x] gives ln(1+x)=x/c with 1<c<1+x. Taking positive reciprocals yields 0<1/ln(1+x)-1/x<1.','For x>0, which MVT bound proves 0<1/ln(1+x)-1/x<1?')
for k,f in [(53,(1+x)**n),(54,S(x)),(55,(1+x)**s.Rational(1,4)),(56,E(x)),(57,C(3*x)),(58,S(3*x+s.pi))]:
    a=s.series(f,x,0,5).removeO().expand()
    symbolic(k,f,a,[-a,a+x**4,a+1],'Use f^(k)(0)/k! as the coefficient of x^k. For the binomial series, |x|<1 is sufficient.',prompt='Which is the Maclaurin polynomial through degree 4 for '+math(f)+'?')
for k,f,center in [(59,E(-x),-4),(60,L(x),2),(61,S(x),s.pi/6),(62,x**5+2*x**4-x*x+x+1,-1)]:
    h=s.Symbol('h'); degree=5 if k==62 else 3
    a=s.series(f.subs(x,h+center),h,0,degree+1).removeO().expand()
    symbolic(k,f,a,[-a,a+h,a+1],'Set h=x-a and use the coefficients f^(k)(a)/k!. '+('This polynomial expansion is exact.' if k==62 else 'Terms beyond the requested degree are omitted.'),prompt=f'Let h=x-({s.sstr(center)}). Which is the '+('exact expansion' if k==62 else 'Taylor polynomial through degree 3')+' of '+math(f)+' in powers of h?')
add(63,'Local maximum (-1, 37/6); local minimum (2, 5/3)',['Local minimum (-1, 37/6); local maximum (2, 5/3)','Local maximum (0, 5); local minimum (1, 17/6)','No stationary points'],'y\'=x^2-x-2=(x+1)(x-2); y\'\'=2x-1 is negative at -1 and positive at 2. Substitution gives the stated heights.',refs=[63,67])
add(64,'No real stationary points',['A maximum at x=0','A minimum at x=1','Stationary points at x=1 and x=2'],'y\'=6x^2-6x+4 has discriminant 36-96<0 and is always positive.','Find the real stationary points of y=2x^3-3x^2+4x-1.',suffix='a')
add(64,'Local maximum at x=2-sqrt(2); local minimum at x=2+sqrt(2)',['Local minimum at x=2-sqrt(2); local maximum at x=2+sqrt(2)','A stationary point at x=2 only','No stationary points'],'y=x+1+2/(x-2), so y\'=1-2/(x-2)^2 and y\'\'=4/(x-2)^3. The heights are 3-2sqrt(2) and 3+2sqrt(2).','For y=x(x-1)/(x-2), classify its stationary points (x!=2).',suffix='b')
add(66,'Minima 0 at x=2 and 3; maximum between them is 1/4 at x=5/2',['Minima 1 at x=2 and 3; maximum 2 at x=5/2','Minimum 1/4 at x=5/2; maxima 0 at the endpoints','The function has a global maximum of 1/4'],'On [2,3], f=(x-2)(3-x)=1/4-(x-5/2)^2. Outside this interval the function is unbounded above.')
add(68,'(1/2, 47/12)',['(0, 5)','(-1, 37/6)','(2, 5/3)'],'y\'\'=2x-1 changes sign at x=1/2; substitution gives y=47/12.')
add(69,'(1, 3) only',['(0, 4) only','(0, 4) and (1, 3)','No inflection points'],'y\'\'=60x^2(x-1). The sign changes at x=1 but not at x=0.')
add(70,'x = -sqrt(15)/3 and sqrt(15)/3',['x = -sqrt(5) and sqrt(5)','x = 0 only','x = -5 and 5'],'y\'\'=12x^2-20 changes sign at x=+/-sqrt(5/3).')
add(71,'x = 0 and x = 1',['x = -1 and 1','x = 1/2 only','No inflection points'],'y\'= -4x^2 e^(-2x); y\'\'=8x(x-1)e^(-2x) changes sign at both 0 and 1.')
for k,f,pt in [(72,x*x-2*x*y+3*y*y-4*x+3*y-6,{x:2,y:-1}),(73,x+y,{x:2,y:3}),(74,3*x*x+4*y-5,{x:2,y:1}),(75,(x+y)/(x-y),{x:2,y:1})]:
    a=f.subs(pt); symbolic(k,f,a,[a+1,a-1,a+2],'The expression is continuous at the target point, so substitute the coordinates.')
add(76,'It is continuous and f(5,-3)=3',['It is discontinuous because the denominator is zero','It is continuous and f(5,-3)=9','The limit exists but differs from f(5,-3)'],'At (5,-3), the denominator is 3 and the numerator is 9; a quotient of polynomials is continuous where its denominator is nonzero.','For f(x,y)=(3x+2y)/(x+y+1), what happens at (5,-3)?')
add(77,'Discontinuous: the limit is 9 but the assigned value is 0',['Continuous because the assigned value is 0','Continuous because the limit is 0','The limit does not exist'],'The polynomial x^2+4y tends to 1+8=9, which differs from f(1,2)=0.')
add(79,'|f(x,y)| <= sqrt(x^2+y^2), so the limit is 0',['The limit is 1','The limit depends on the straight-line path','The function is unbounded near the origin'],'Use 2|xy|<=x^2+y^2. Dividing by sqrt(x^2+y^2) gives a bound tending to zero.','For f=2xy/sqrt(x^2+y^2) away from the origin and f(0,0)=0, which establishes continuity?')
for k,f in [(80,C(x*y)),(81,x*x+y*y),(82,E(x*x+y*y)),(83,(x-y)*(x+y)),(93,(y+3*x*x)/(x*y))]:
    a,b=s.diff(f,x),s.diff(f,y)
    add(k,math(s.Tuple(a,b)),[math(s.Tuple(-a,b)),math(s.Tuple(a,-b)),math(s.Tuple(2*a,2*b))],'Hold the other variable constant. The derivatives are f_x='+math(a)+' and f_y='+math(b)+'.',prompt='For f='+math(f)+', find the ordered pair (f_x, f_y).',refs=[82,94] if k==82 else [83,92] if k==83 else None)
add(84,'0',['2e^x cos(y)','e^x(x cos(y)-y sin(y))','2e^x sin(y)'],'u_xx=e^x((x+2)cos y-y sin y) and u_yy=e^x(-(x+2)cos y+y sin y), which cancel.','If u=e^x(x cos y-y sin y), find u_xx+u_yy.')
f=E(x*y*z); a=s.diff(f,x,y,z).expand(); symbolic(85,f,a,[a+f,-a,a-f],'Differentiate once in each variable, applying the product rule each time. The result is e^(xyz)(1+3xyz+x^2y^2z^2).')
add(87,'-4xyz/(x^2+y^2+z^2)^2',['4xyz/(x^2+y^2+z^2)^2','-2xyz/(x^2+y^2+z^2)','0'],'u_yz=-4yz/(x^2+y^2+z^2)^2; cyclic permutations give the same product.','For u=ln(x^2+y^2+z^2), away from the origin, what is the common value of x u_yz, y u_zx and z u_xy?')
for k,f,domain in [(88,s.asin(2*x/y),'y>0 and |2x|<y'),(89,L(y*S(x)+x*S(y)),'y sin(x)+x sin(y)>0'),(90,x*y/s.sqrt(1+x*x+y*y),'all real x,y'),(91,s.atan(y/x),'x!=0')]:
    a=s.simplify(s.diff(f,x,y)); assert s.simplify(a-s.diff(f,y,x))==0
    symbolic(k,f,a,[-a,a+1,2*a],'Differentiate in either order in the stated open domain. Both mixed derivatives equal '+math(a)+'.',prompt='For u='+math(f)+f' on {domain}, find the common value u_xy=u_yx.')
for k,F in [(95,x**3*y+y*z**3+2*x*z+5),(96,x**3+y**3-2*x*y*z-8),(97,x**3+y**3+z**3+2*x*x*y-4*y*z*z+8*x*x*z-4)]:
    a,b=-s.diff(F,x)/s.diff(F,z),-s.diff(F,y)/s.diff(F,z)
    add(k,math(s.Tuple(a,b)),[math(s.Tuple(-a,b)),math(s.Tuple(a,-b)),math(s.Tuple(-a,-b))],'For F(x,y,z)=0 and F_z!=0, implicit differentiation gives z_x=-F_x/F_z and z_y=-F_y/F_z.','Treat z as a differentiable function of x,y in '+math(s.Eq(F,0))+'. Where F_z!=0, find (z_x,z_y).')
for k,F in [(98,x**3-y*y+2*x*y-3),(99,x*x-y*y+2*x*x*y-5),(100,x**3+y**3-8),(101,x*y*y-x**3-y*(2-x*x))]:
    a=s.factor(-s.diff(F,x)/s.diff(F,y)); symbolic(k,F,a,[-a,2*a,a+1],'Treat y as a function of x. Differentiate F(x,y(x))=0 to get F_x+F_y y\'=0, hence y\'=-F_x/F_y.',prompt='Treat y as a differentiable function of x in '+math(s.Eq(F,0))+'. Where F_y!=0, find dy/dx.')
add(102,'(1/2)tan(u)',['tan(u)','2tan(u)','(1/2)sin(u)'],'v=(x+y)/(sqrt(x)+sqrt(y)) is homogeneous of degree 1/2. Euler gives x v_x+y v_y=v/2. Since v=sin u, divide cos u to get tan(u)/2.','For u=arcsin((x+y)/(sqrt(x)+sqrt(y))), at an interior point of its real differentiability domain, find x u_x+y u_y.')
a=(3-12*t*t)/s.sqrt(1-(3*t-4*t**3)**2)
symbolic(103,None,a,[-a,(3+12*t*t)/s.sqrt(1-(3*t-4*t**3)**2),3/s.sqrt(1-(3*t-4*t**3)**2)],'Substitute x-y=3t-4t^3 into arcsin. Its derivative is (3-12t^2)/sqrt(1-(3t-4t^3)^2); the total derivative gives the same result.',prompt=entries[103]['text']+' Work where |3t-4t^3|<1.')
add(104,'r',['-r','r^2','1'],'The determinant is cos(theta)*r cos(theta)-(-r sin(theta))*sin(theta)=r.')
add(105,'r^2 sin(theta)',['r sin(theta)','-r^2 sin(theta)','r^2 cos(theta)'],'Differentiate the three outputs in the column order (r,theta,phi) and take the determinant; it simplifies to r^2 sin(theta).')
add(106,'1/4',['1/2','-1/4','1'],'For u,v,w>0, the derivative matrix has zero diagonal. Its two nonzero determinant products are each xyz/(8uvw); since xyz=uvw, their sum is 1/4.','For x=sqrt(vw), y=sqrt(wu), z=sqrt(uv), with u,v,w>0, find d(x,y,z)/d(u,v,w).')
add(107,'(0,0) is a saddle point; there is no local maximum or minimum',['(0,0) is a local minimum','(0,0) is a local maximum','Every point on x=y is stationary'],'Solve 2x+3y=0 and 3x+2y=0 to obtain (0,0). D=2*2-3^2=-5<0. Along y=x, f=5x^2; along y=-x, f=-x^2.','Classify the stationary point of f(x,y)=x^2+y^2+3xy using the second-derivative test.')
held={65:'The interval is not supplied.',78:'The formula is undefined at every nonzero point on x=y; the requested continuity proof is invalid as written.',86:'The differential-operator identities to verify are not supplied.'}
covered={k for row in rows for k in row['source_numbers']}
assert covered|held.keys()==set(range(1,108))
assert not covered&held.keys()
assert len(rows)==101,len(rows)
lessons=[]
for i,(key,(title,body)) in enumerate(new.items(),1):
    lessons.append(dict(course_code='MTH 201',module_title='Additional calculus practice topics',module_position=6,lesson_position=i,title=title,objective='Apply '+title.lower()+' to the supplied practice problems.',estimated_minutes=5,blocks=[dict(type='heading',text='Method'),dict(type='paragraph',text=body)],flashcards=[],source_reference=f'MATHS_201_Complete_Topics_and_Questions.pdf; topic {key}; editorial method summary'))
for name,data in [('questions.json',rows),('lessons.json',lessons),('symbolic-checks.json',checks),('held-for-review.json',[dict(number=k,reason=v,source=entries[k]) for k,v in held.items()])]:
    (OUT/name).write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
print(f'Built {len(rows)} questions; {len(checks)} antiderivatives checked; {len(held)} held; {len(lessons)} additional topics.')
