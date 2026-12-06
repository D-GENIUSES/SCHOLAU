"""Original introductory practice, not historical university examinations."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Each row: prompt | correct answer | three distractors | explanation.
CONTENT = {
"ACC 101": """
Which equation expresses the accounting equation?|Assets = Liabilities + Equity|Assets = Revenue + Expenses|Equity = Assets + Liabilities|Liabilities = Assets + Equity|Assets are financed by creditors and owners.
A business buys equipment for cash. What is the immediate effect on total assets?|No change|They increase by the purchase price|They decrease by the purchase price|They become equal to revenue|Cash decreases and equipment increases by the same amount.
Which statement reports income and expenses for a period?|Income statement|Statement of financial position|Bank statement|Purchase order|The income statement measures financial performance over a period.
Under accrual accounting, revenue is generally recognised when it is earned, rather than when what happens?|Cash is received|An expense is recorded|A ledger is opened|A budget is prepared|Accrual accounting separates recognition from the timing of cash movements.
An increase in an asset account is normally recorded on which side?|Debit|Credit|Neither side|Both sides of the same account|Asset accounts normally have debit balances.
""",
"AMS 101": """
Which management function sets objectives and decides how to achieve them?|Planning|Controlling|Staffing alone|Auditing alone|Planning establishes objectives and courses of action.
Assigning tasks and establishing reporting relationships is primarily which function?|Organising|Forecasting sales alone|Controlling|Bookkeeping|Organising arranges work and responsibilities.
Comparing actual performance with standards is part of which management function?|Controlling|Recruiting|Organising only|Advertising|Control detects deviations so corrective action can be taken.
What does span of control describe?|The number of direct reports a manager supervises|The number of company products|The length of a financial year|The distance between offices|Span of control concerns direct supervisory relationships.
Which leadership style invites employees to participate in decisions?|Democratic|Autocratic|Dictatorial|Non-participative|Democratic leadership involves team participation.
""",
"AUE-ECO 105": """
If 3x + 5 = 20, what is x?|5|3|15|25|Subtract 5 and divide 15 by 3.
A price rises from 200 to 250. What is the percentage increase?|25%|20%|50%|5%|The increase is 50; 50 divided by 200 is 25%.
If total cost C = 100 + 4q, what is the cost at q = 25?|200|125|104|400|Substitute q = 25: 100 + 4(25) = 200.
What is the slope of y = 7 - 2x?|-2|7|2|-7|In y = mx + b, the coefficient m is the slope.
What is the arithmetic mean of 2, 4, 6 and 8?|5|4|6|20|Their sum is 20 and there are four values.
""",
"AUE-GST 131": """
Which description best expresses sustainable development?|Meeting present needs while preserving future generations' ability to meet theirs|Using all available resources immediately|Stopping all economic activity|Replacing all ecosystems with buildings|Sustainability considers present welfare and future capacity.
Which energy source is renewable?|Solar energy|Coal|Crude oil|Natural gas|Sunlight is replenished naturally on human timescales.
What does biodiversity refer to?|The variety of living organisms and ecosystems|Only the number of people in a city|Only the amount of rainfall|The total area of roads|Biodiversity includes variation within species, between species and among ecosystems.
Which action is the first priority in the waste hierarchy?|Preventing or reducing waste|Landfilling waste|Burning mixed waste|Discarding reusable products|Avoiding waste reduces the need for treatment and disposal.
Excess nutrients entering a lake can cause which process?|Eutrophication|Desalination|Plate tectonics|Condensation|Nutrient enrichment can cause algal blooms and oxygen depletion.
""",
"AUE-MCM 111": """
What is media convergence?|The integration of formerly separate media technologies and practices|The end of all print publishing|A ban on online reporting|Using only one communication channel|Convergence brings media formats, tools and workflows together.
A story combining text, audio and video is an example of what?|Multimedia storytelling|Audio-only broadcasting|Print-only production|A private telephone call|Multimedia uses several forms of expression in one presentation.
What distinguishes user-generated content?|It is created by audience members or users|It must be produced by a television station|It cannot appear online|It is always professionally edited|Users produce and share such content themselves.
What is the digital divide?|Unequal access to digital technologies and the skills to use them|The boundary between two printed pages|The difference between two camera lenses|A method of audio editing|Access and digital skills vary across social groups and locations.
Which practice helps verify a widely shared online claim?|Checking it against independent reliable sources|Assuming popularity proves accuracy|Copying it without checking|Relying only on the headline|Independent corroboration reduces the risk of spreading misinformation.
""",
"BUA 101": """
Which business form is owned by one individual?|Sole proprietorship|Public corporation|Cooperative society|Partnership|A sole proprietor owns and operates the business individually.
What is profit in a simple income calculation?|Revenue minus expenses|Assets minus sales|Expenses minus revenue|Revenue plus expenses|Profit is the excess of income over costs for the period.
Which business function focuses on identifying and satisfying customer needs?|Marketing|Payroll alone|Stock counting alone|Internal auditing alone|Marketing connects products and services to customer needs.
Who is a stakeholder?|A person or group that affects or is affected by the business|Only the chief executive|Only shareholders|Only competitors|Stakeholders include employees, customers, owners and other affected groups.
What does limited liability generally mean for a shareholder?|Personal exposure to company debts is generally limited to the investment commitment|The company cannot incur debt|All business losses are paid by employees|Shareholders are guaranteed profits|Limited liability separates company obligations from shareholders' personal assets, subject to legal exceptions.
""",
"CMS 101": """
In the communication process, who encodes the initial message?|Sender|Receiver only|Bystander|Noise source|The sender converts ideas into communicable symbols.
What is feedback?|The receiver's response to a message|Any interruption in transmission|The original channel|The sender's address|Feedback helps the sender assess reception and understanding.
Which is an example of nonverbal communication?|Facial expression|A written essay|A spoken lecture|A printed notice|Facial expressions convey meaning without words.
What does noise mean in a communication model?|Anything that interferes with communication|Only loud music|Only radio signals|The intended message|Noise may be physical, semantic or psychological.
What is interpersonal communication?|Communication between people|Communication only within one's own thoughts|Transmission between machines only|Mass printing without an audience|Interpersonal communication concerns exchanges between individuals.
""",
"ECO 101": """
What is opportunity cost?|The value of the next best alternative forgone|Every possible alternative added together|Only the money already spent|The accounting profit earned|Choosing one use of scarce resources sacrifices the next best option.
Other things equal, a rise in a good's own price normally causes what?|A decrease in quantity demanded|An increase in demand|A decrease in supply|No movement along the demand curve|The law of demand relates higher prices to lower quantities demanded.
What is market equilibrium?|The price and quantity at which quantity demanded equals quantity supplied|The highest possible price|A situation with no producers|A situation with no consumers|At equilibrium planned purchases and sales coincide.
Which is a factor of production?|Labour|Retail price|Consumer demand|A sales receipt|Labour contributes human effort to production.
Scarcity exists because what is true?|Resources are limited relative to wants|All resources are free|Human wants are always fully satisfied|Only poor countries have wants|Scarcity requires choices about resource allocation.
""",
"ECO 103": """
Solve 2x - 6 = 10.|8|2|5|16|Adding 6 gives 2x = 16, so x = 8.
If f(x) = x squared + 1, what is f(3)?|10|7|9|4|Three squared is 9; adding 1 gives 10.
What is the derivative of 5x squared with respect to x?|10x|5x|5|10x squared|The power rule gives 5 times 2x.
If revenue R(q) = 12q, what is revenue from 10 units?|120|22|12|1.2|Revenue is price multiplied by quantity.
For sets A = {1,2} and B = {2,3}, what is their intersection?|{2}|{1,2,3}|{1,3}|The empty set|The intersection contains elements common to both sets.
""",
"ENT 211": """
What is a value proposition?|A statement of the benefit a business offers its customers|A list of employee birthdays|Only the business address|A guarantee of unlimited profit|It explains why a customer should choose the offering.
What is the main purpose of market research?|To understand customers, competitors and demand|To eliminate all business risk|To guarantee a loan|To avoid customer feedback|Research supplies evidence for business decisions.
What is a minimum viable product?|A basic offering used to test important assumptions with users|A final product with every possible feature|A product that cannot be changed|A product sold without any customer testing|An MVP supports early learning with limited development effort.
At break-even, which relationship holds?|Total revenue equals total cost|Revenue is zero|Fixed cost equals variable cost in every business|Profit equals revenue|Break-even means neither profit nor loss.
What is cash flow?|The movement of money into and out of a business|The value of machinery only|The total number of customers|The amount of profit in every case|Cash flow tracks receipts and payments, which can differ from accounting profit.
""",
"GET 201": """
Ohm's law for a resistor is which equation?|V = IR|V = I/R|R = VI|I = VR|Voltage equals current multiplied by resistance.
What is the equivalent resistance of 2 ohm and 3 ohm resistors in series?|5 ohms|1.2 ohms|6 ohms|1 ohm|Series resistances add directly.
A 10 ohm resistor carries 2 A. What power does it dissipate?|40 W|20 W|5 W|200 W|Power I squared R equals 4 times 10.
Kirchhoff's current law follows conservation of what?|Electric charge|Mass alone|Angular momentum|Temperature|Current entering a junction equals current leaving it.
What is the SI unit of capacitance?|Farad|Henry|Ohm|Watt|Capacitance is measured in farads.
""",
"GET 203": """
What does orthographic projection represent?|An object using separate perpendicular views|Only a perspective photograph|Only the colour of a surface|An object using a single curved line|Orthographic views show the object along perpendicular viewing directions.
A drawing scale of 1:2 means what?|The drawing is half the actual linear size|The drawing is twice the actual linear size|The drawing is full size|The object has no dimensions|One unit on the drawing represents two units on the object.
What do hidden lines normally indicate?|Edges not directly visible in the view|Cutting tools|Only the outermost visible outline|Dimensions written in text|Hidden lines show concealed features.
Which operation commonly creates a prismatic solid from a two-dimensional profile?|Extrusion|Colour correction|Audio sampling|Text justification|Extrusion extends a planar profile through a distance.
What is the purpose of dimensioning an engineering drawing?|To specify sizes and positions needed to make or inspect the part|To decorate the border|To replace every view|To hide manufacturing information|Dimensions communicate required geometry.
""",
"GET 205": """
Density is defined as what?|Mass per unit volume|Force per unit area|Volume per unit mass|Mass multiplied by volume|Density equals mass divided by volume.
The SI unit of pressure is what?|Pascal|Joule|Watt|Kilogram|A pascal is one newton per square metre.
In a stationary liquid of constant density, pressure increases with what?|Depth|Surface colour|Container width only|Time alone|Hydrostatic pressure increases by density times gravity times depth.
For steady incompressible flow in a pipe, reducing cross-sectional area causes average velocity to do what?|Increase|Decrease|Remain zero|Become independent of flow rate|Continuity requires area times velocity to remain constant.
What property describes a fluid's resistance to shear deformation?|Viscosity|Electrical resistance|Specific heat only|Surface colour|Viscosity relates shear stress to the rate of deformation.
""",
"GET 207": """
Newton's second law for constant mass is which equation?|Resultant force = mass times acceleration|Force = mass divided by acceleration|Force = velocity divided by time|Force = mass times displacement|The resultant force determines acceleration through F = ma.
What is the moment of a force about a point?|Force times its perpendicular distance from the point|Force divided by speed|Mass times velocity|Work divided by time|The perpendicular lever arm determines the turning effect.
For a rigid body in static equilibrium, which condition is required?|Both resultant force and resultant moment are zero|Only speed must be large|Only one force may act|Mass must be zero|Static equilibrium requires translational and rotational balance.
What is the SI unit of work?|Joule|Newton|Pascal|Metre per second|A joule is one newton metre of work.
What is linear momentum?|Mass times velocity|Mass times acceleration|Force times distance|Energy divided by mass|Momentum is a vector equal to mv.
""",
"GET 209": """
What is the derivative of sin x, with x measured in radians?|cos x|-cos x|tan x|-sin x|The standard derivative of sine is cosine.
What is an indefinite integral of 2x?|x squared + C|2 + C|2x squared + C|x + C|Differentiating x squared gives 2x.
What is the determinant of the matrix with rows (1,2) and (3,4)?|-2|2|10|-10|For a two-by-two matrix the determinant is ad - bc: 4 - 6.
What is the magnitude of the vector (3,4)?|5|7|1|25|Its magnitude is the square root of 3 squared plus 4 squared.
What is i squared, where i is the imaginary unit?|-1|1|0|i|The imaginary unit is defined by i squared = -1.
""",
"GET 211": """
What is an algorithm?|A finite sequence of clearly specified steps for solving a problem|Only a programming language|A computer's power cable|A random collection of commands|An algorithm describes a systematic solution.
Which construct repeats a set of instructions?|Loop|Comment|Constant declaration alone|File extension|Loops implement repeated execution.
What is the purpose of software testing?|To detect defects and check behaviour against expectations|To prove every program has no defects|To replace all requirements|To remove the need for design|Tests provide evidence about behaviour and reveal failures.
What does version control track?|Changes to files over time|Only battery level|Only internet speed|The physical weight of a computer|Version control supports history, collaboration and recovery.
Which data structure follows last-in, first-out behaviour?|Stack|Queue|Unordered set|Relational table by definition|The most recently pushed stack item is popped first.
""",
"MCM 101": """
Which medium primarily communicates through sound alone?|Radio|Silent film|Printed newspaper|Photo exhibition|Radio programming is designed for listening.
What is a storyboard?|A sequence of visual panels planning shots|A list of cinema ticket prices|An audio amplifier|A broadcasting licence|Storyboards visualise a planned sequence before filming.
What is post-production?|Work such as editing and sound mixing after recording|Only casting before filming|Only selecting a location|Only writing the first script|Post-production assembles and refines recorded material.
What does a close-up usually emphasise?|A subject's detail or facial expression|An entire city skyline|Only the horizon|The complete geographical setting|Close framing draws attention to a specific detail.
What is diegetic sound?|Sound belonging to the story world|Every piece of background music added for the audience|Only silence between scenes|Sound outside the recording file|Characters can potentially hear sound that exists within their world.
""",
"MCM 103": """
What is a target audience?|The group a campaign intends to reach|Only the advertiser's staff|Every person equally in every campaign|Only the printing company|Audience definition guides message and media choices.
What is a call to action?|A prompt telling the audience what to do next|A list of production equipment|A record of staff attendance|A description of printing ink|It invites an action such as visiting, subscribing or buying.
What does advertising reach measure?|The number of distinct people exposed to an advertisement|The number of colours in an advertisement|Only the cost of production|Only the number of words in the slogan|Reach counts unique audience members exposed.
What is advertising frequency?|How often an audience member is exposed to a message over a period|The physical size of a poster|The number of employees in an agency|The total price of a product|Frequency concerns repeated exposure.
Which practice is consistent with truthful advertising?|Making claims supported by evidence|Inventing customer testimonials|Hiding all material limitations|Presenting guesses as guaranteed results|Substantiated claims help audiences make informed choices.
""",
"MCM 105": """
What is the main purpose of copyediting?|Improving consistency, grammar and clarity in a manuscript|Printing the final book|Selling printing machines|Binding pages together|Copyediting improves the text before final production.
What is proofreading primarily concerned with?|Finding remaining errors in prepared proofs|Choosing every author's topic|Negotiating every sales contract|Manufacturing paper|Proofreading catches errors near the end of production.
What does ISBN identify?|A specific book edition and format|Every reader individually|A publisher's bank account|The author's age|Different editions or formats generally receive distinct ISBNs.
What is typesetting?|Arranging text and other material into page layouts|Recording a soundtrack|Shipping books to shops|Interviewing authors|Typesetting prepares the visual arrangement of pages.
What is a publishing royalty?|A payment to a rights holder based on agreed use or sales terms|A compulsory fee paid by every reader to a library|The price of printing ink|An editor's job title|Royalties compensate rights holders according to their agreement.
""",
"MCM 107": """
What does shutter speed control?|The duration of exposure|Only the lens focal length|Only the subject's distance|The photographer's position|Shutter speed sets how long light reaches the sensor.
Which setting generally helps freeze fast motion?|A faster shutter speed|A slower shutter speed in every case|A longer exposure|Turning off focus in every case|Short exposure reduces motion blur.
What does aperture describe?|The lens opening that admits light|The camera's storage capacity|The number of photos on a card|The caption length|Aperture affects light transmission and depth of field.
Which caption practice supports accurate photojournalism?|Identifying verified people, place and context|Guessing the subject's identity|Adding events not shown or verified|Treating rumours as facts|Accurate captions give reliable context for the image.
Which edit can misrepresent a news photograph?|Removing a person to change the meaning of the scene|Correcting a neutral colour cast without changing content|Adjusting exposure without obscuring facts|Resizing while preserving content|Removing significant content changes the factual representation.
""",
}

def build():
    scope = json.loads((ROOT/'imports/adeleke-first-semester-coverage.json').read_text(encoding='utf-8'))['courses']
    excluded = {'Faculty of Arts','Faculty of Engineering','Faculty of Law'}
    included = [r for r in scope if r['faculty'] not in excluded]
    titles = {r['code']:r['title'] for r in included}
    path = ROOT/'apps/web/data/past-papers.json'
    papers = [p for p in json.loads(path.read_text(encoding='utf-8')) if not p['id'].startswith('adeleke-20261206-')]
    new = []
    for code, block in CONTENT.items():
        questions = []
        for i, line in enumerate(block.strip().splitlines()):
            prompt, answer, *rest = line.split('|')
            assert len(rest)==4
            options = [answer]+rest[:3]
            shift=i%4
            options=options[shift:]+options[:shift]
            questions.append(dict(prompt=prompt,options=options,correct=options.index(answer),solution=dict(text=rest[3],provenance='authored')))
        assert len(questions)==5
        new.append(dict(id='adeleke-20261206-'+code.lower().replace(' ','-')+'-practice',courseCode=code,courseLabel=titles[code],kind='practice',title=f'{code} · Introductory practice',year='',source='ScholAu-authored practice',sourceReference='scripts/build-adeleke-first-semester-practice.py',answerKeyAvailable=True,durationMinutes=10,notes='Original introductory practice questions with explanations. These are not past university examination questions.',questions=questions))
    path.write_text(json.dumps(papers+new,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    registration='\n-- Register original practice sets for completion tracking.\ninsert into private.streak_past_papers (id,course_code,question_count) values\n'+',\n'.join("('%s','%s',%d)"%(p['id'],p['courseCode'],len(p['questions'])) for p in new)+'\non conflict(id) do update set course_code=excluded.course_code,question_count=excluded.question_count;\n'
    migration=ROOT/'supabase/migrations/20261206000200_adeleke_past_paper_codes.sql'
    migration.write_text(migration.read_text(encoding='utf-8').split('\n-- Register original practice sets')[0]+registration,encoding='utf-8')
    audit=dict(university='Adeleke University',level=100,semester=1,excludedFaculties=sorted(excluded),courses=included,catalogueReview=['Economics has ENT 211 and GET 201/203/205/207/209/211 assigned at 100 level; verify against approved curriculum.'],practiceNote='Coverage includes original practice; it does not imply historical examination papers exist for every course.')
    (ROOT/'imports/adeleke-first-semester-coverage.json').write_text(json.dumps(audit,indent=2)+'\n',encoding='utf-8')
    print(f'Added {len(new)} original practice sets, {sum(len(p["questions"]) for p in new)} questions.')

if __name__=='__main__': build()
