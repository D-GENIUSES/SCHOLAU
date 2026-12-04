"""Import the six owner-supplied PDFs. Re-run with --source-dir; never infer answer keys.
Scans are response parts retaining all original questions, tables and diagrams.
"""
import argparse, hashlib, json, re, unicodedata
from difflib import SequenceMatcher
from mathematics import mathematics
from pathlib import Path
import pymupdf

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
PREFIX = 'intake-20261203-'
NAMES = ['Chemistry_Past_Questions.pdf', 'Physics_Past_Questions.pdf',
         'PHY 101 1718 TEST_240115_224444.pdf', 'PHY 101 1617 EXAM_240115_224322.pdf',
         '100level past questions_240115_232811.pdf', 'Copy1-AU FOE and FOS First semester Past Questions.pdf']
LABELS = {'CHM 101':'General Chemistry I','CHM 107':'General Practical Chemistry I',
 'PHY 101':'General Physics I','PHY 102':'General Physics II','PHY 107':'General Practical Physics I',
 'PHY 108':'General Practical Physics II','GST 111':'Communication in English',
 'AUE-GST 101':'Use of Library','COS 101':'Introduction to Computing Sciences',
 'BIO 101':'General Biology I','BIO 107':'General Biology Practical I','MTH 101':'Elementary Mathematics I'}

def write(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')

def identity(text):
    text = unicodedata.normalize('NFKC', text).casefold()
    text = re.sub(r'^\d+[.\s]+', '', text)
    return re.sub(r'[^\w]', '', text)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source-dir', required=True, type=Path)
    args = parser.parse_args()
    docs = [pymupdf.open(args.source_dir/name) for name in NAMES]
    hashes = [hashlib.sha256((args.source_dir/n).read_bytes()).hexdigest() for n in NAMES]
    manifest = {'sources':[{'filename':n,'sha256':h,'pages':len(d)} for n,h,d in zip(NAMES,hashes,docs)],
        'omitted':[], 'courseAliases':{'CHM 111':'CHM 107','BIO 111':'BIO 107','PHY 111 (Experimental Physics I)':'PHY 107',
        'PHY 111 (Experimental Physics II)':'PHY 108','GES 101 / GES 102 (Use of English)':'GST 111',
        'GES 111 (Use of Library)':'AUE-GST 101','Computer in Modern Society':'COS 101'}}
    asset_dir = ROOT/'apps/web/public/past-papers'/PREFIX.rstrip('-')
    asset_dir.mkdir(parents=True,exist_ok=True)
    added = []
    def ref(doc,page):
        return {'filename':NAMES[doc],'sha256':hashes[doc],'page':page}
    def paper(key,code,title,year,questions,doc,duration=None,kind='past',parts=False,notes=None):
        row={'id':PREFIX+key,'courseCode':code,'courseLabel':LABELS[code], 'kind':kind,
             'title':f'{code} · {title}'+(f' · {year}' if year else ''),'year':year,
             'source':NAMES[doc],'sourceReference':f"{NAMES[doc]} [SHA-256 {hashes[doc]}]",
             'answerKeyAvailable':False,'durationMinutes':duration,'questions':questions}
        if parts: row['responseUnit']='part'
        if notes: row['notes']=notes
        assert questions, key
        added.append(row)
    def scan(doc,page,prompt,rotation=0,crop=None):
        source=docs[doc][page-1]
        # Rect fractions are reviewed crops; never use OCR to reconstruct notation.
        clip=pymupdf.Rect(*(a*b for a,b in zip(crop,[source.rect.width,source.rect.height]*2))) if crop else source.rect
        pix=None
        from PIL import Image
        suffix='-'.join(str(int(x*1000)) for x in crop) if crop else 'full'
        filename=f'{hashes[doc][:12]}-{page}-{rotation}-{suffix}.webp'
        if (asset_dir/filename).exists():
            im=Image.open(asset_dir/filename)
        else:
            pix=source.get_pixmap(matrix=pymupdf.Matrix(2,2),clip=clip)
            im=Image.frombytes('RGB',[pix.width,pix.height],pix.samples)
            if rotation: im=im.rotate(rotation,expand=True)
            im.save(asset_dir/filename,'WEBP',quality=88)
        return {'type':'written','prompt':prompt,'source':ref(doc,page),
          'sourceImage':{'src':f'/past-papers/{PREFIX.rstrip("-")}/{filename}',
          'alt':prompt+' Original question page, including printed notation and diagrams.', 'width':im.width,'height':im.height}}
    def clean(text):
        text=re.sub(r'(?m)^100 Level (?:Chemistry|Physics).*\n|^--- PAGE \d+ ---\n|^SEE YOU AT THE TOP\s*$', '',text)
        return ' '.join(text.split())
    def text_with_pages(doc):
        text=''; ranges=[]
        for i,p in enumerate(docs[doc]):
            t=p.get_text(); ranges.append((len(text),i+1)); text+=t+'\n'
        return text,ranges
    def mcqs(doc,start,end,pattern):
        text,ranges=text_with_pages(doc); section=text[start:end]
        starts=list(re.finditer(r'(?m)^\s*(\d+)\.\s+',section))
        rows=[]
        for i,m in enumerate(starts):
            chunk=section[m.end():starts[i+1].start() if i+1<len(starts) else len(section)]
            options=list(re.finditer(pattern,chunk))
            if len(options)!=4:
                manifest['omitted'].append({'filename':NAMES[doc],'question':m[1],'reason':'Not a complete four-option MCQ; retained in original scan where applicable.'})
                continue
            prompt=clean(chunk[:options[0].start()])
            opts=[clean(chunk[o.end():options[j+1].start() if j<3 else len(chunk)]) for j,o in enumerate(options)]
            page=max(p for pos,p in ranges if pos<=start+m.start())
            rows.append({'prompt':prompt,'options':opts,'correct':None,'source':ref(doc,page)})
        return rows
    text,_=text_with_pages(0)
    end=text.index('Sections B and C')
    start=text.index('SECTION A')+len('SECTION A')
    chemistry=mcqs(0,start,end,r'\(([a-d])\)\s*')
    paper('chm101-2018-2019','CHM 101','Semester examination · Section A','2018/2019',chemistry,0,120,
          notes='Only Section A is available. No verified answer key was supplied; unclear source wording is preserved.')
    text,_=text_with_pages(1)
    start=text.index('26.'); end=text.index('2. Physics Theory Paper')
    paper('phy101-2020-2021','PHY 101','First semester test · Questions 26–30','2020/2021',mcqs(1,start,end,r'\(([a-d])\)\s*'),1,20,
          notes='Only questions 26–30 are supplied. Some answer-option exponents are unclear in the source; this paper is ungraded.')
    # The original scan is clearer than the Chemistry summary's uncertain titration transcription.
    for key,year,page in [('2018-2019','2018/2019',5),('2019-2020','2019/2020',3)]:
        paper('chm107-'+key,'CHM 107','CHM 111 experimental chemistry examination',year,
              [scan(4,page,'Answer the experimental chemistry questions shown. Number each answer as in the original paper.',rotation=90)],4,105,parts=True,
              notes='Legacy CHM 111 paper. Some readings or the reverse page are unavailable; do not infer missing values. Handwritten workings are not a verified marking key.')
    for doc,key,year,title,duration in [(2,'phy101-2017-2018','2017/2018','Mid semester test',60),(3,'phy101-2016-2017','2016/2017','Semester examination',150)]:
        text,_=text_with_pages(doc)
        start=text.index('1. '); end=text.index('SECTION B') if doc==3 else len(text)
        questions=mcqs(doc,start,end,r'([A-E])(?:\.\s*|[ \t]{2,})')
        # Exact duplicate stems within this intake are removed below, keeping earliest papers first.
        if doc==3:
            section=text[text.index('SECTION B'):]
            starts=list(re.finditer(r'(?m)^\s*([1-5])\.[ \t]*(?=\n|[aA]\s*[)])',section))
            for i,m in enumerate(starts):
                chunk=section[m.end():starts[i+1].start() if i+1<len(starts) else len(section)]
                chunk=re.sub(r'(?m)^M2\s*$|^M1\s*$|^a\s*$', '',chunk)
                questions.append({'type':'written','prompt':clean(chunk),'source':ref(doc,2 if i==0 else 3 if i<3 else 4)})
        # Original source pages are available for formula fidelity, including malformed printed options.
        for q in questions:
            page=q['source']['page']
            image=scan(doc,page,'Original page for this question')['sourceImage']
            q['sourceImage']=image
        paper(key,'PHY 101',title,year,questions,doc,duration,
              notes='No verified answer key was supplied. Open the original page to check mathematical notation. Repeated question stems occur only once in this import.')
    # Remaining unique scanned papers. A response part is an original page, not a single question.
    def scanned(key,code,title,year,doc,items,duration=None,kind='past',notes=None):
        questions=[scan(doc,p,prompt,rot,crop) for p,prompt,rot,crop in items]
        paper(key,code,title,year,questions,doc,duration,kind,True,
              notes or 'Answer all questions shown in each part, using the original question numbers. These source pages are ungraded; handwritten annotations are not verified answers.')
    def item(page,label,rotation=0,crop=None):return (page,label,rotation,crop)
    scanned('gst111-2016-2017','GST 111','GES 101 first semester examination','2016/2017',4,[
      item(2,'Use of English: questions 1–19.'), item(15,'Use of English: questions 20–39, including word formation.')],90)
    scanned('gst111-2017-2018-test','GST 111','GES 101 mid semester test','2017/2018',4,[item(7,'Use of English: Part 2, questions 1–16.')],60)
    scanned('gst111-2017-2018-exam','GST 111','GES 101 first semester examination','2017/2018',4,[
      item(27,'Use of English: questions 1–19.'),item(19,'Use of English: continuation, questions 20–40.')])
    scanned('gst111-2013-2014','GST 111','GES 102 second semester test','2013/2014',4,[item(28,'Use of English: objective questions 1–14.')],45)
    scanned('gst111-2014-2015','GST 111','GES 101 first semester final examination','2014/2015',5,[
      item(p,label,0,(.10,.03,.94,.81)) for p,label in [(19,'Use of English: questions 1–9.'),(20,'Use of English: questions 10–22.'),(21,'Use of English: questions 23–33.'),(22,'Use of English: questions 33–48 (continued).'),(23,'Use of English: questions 49–51, including summary writing.')]])
    scanned('library-2017-2018-test','AUE-GST 101','GES 111 mid semester examination','2017/2018',4,[item(12,'Use of Library: Section A and Section B.')],20)
    scanned('library-2018-2019','AUE-GST 101','GES 111 first semester examination · Type C','2018/2019',4,[
      item(30,'Use of Library: questions 1–19.'),item(14,'Use of Library: questions 20–42.'),item(18,'Use of Library: questions 43–60.')])
    scanned('library-undated','AUE-GST 101','GES 111 examination · Undated pages','',4,[
      item(8,'Use of Library: objective questions, fill-in gaps and Section D.',90),item(6,'Use of Library: Section B and Section C.',90),item(26,'Use of Library: additional objectives and Section B.'),item(25,'Use of Library: Section C essay questions.')])
    scanned('cos101-2017-2018','COS 101','Computer in Modern Society examination','2017/2018',4,[
      item(24,'Computer I: questions 1–9.'),item(22,'Computer I: questions 10–25.'),item(21,'Computer I: continuation, questions 26–41.')])
    mathematics(ref, scan, paper)
    scanned('chm101-2016-2017','CHM 101','General Chemistry I examination','2016/2017',5,[
      item(p,label,0,(.10,.03,.94,.81)) for p,label in [(12,'Chemistry: Section A questions 1–11.'),(13,'Chemistry: Section A questions 12–20 and Section B questions 1–9.'),(14,'Chemistry: Section B continuation and Section C theory.')]],120)
    scanned('bio101-2016-2017','BIO 101','General Biology I examination','2016/2017',5,[
      item(16,'Biology: Section A questions 1–18.',0,(.10,.03,.94,.81)),item(17,'Biology: Section A continuation, Section B and Section C questions 1–2.',0,(.10,.03,.94,.81)),item(18,'Biology: Section C questions 3–4.',0,(.10,.03,.94,.81))],70)
    scanned('bio107-2016-2017','BIO 107','BIO 111 practical examination','2016/2017',5,[item(24,'Biology practical: laboratory safety and microscope diagram.',0,(.10,.03,.94,.81))],90)
    scanned('phy107-2016-2017','PHY 107','PHY 111 experimental physics I examination','2016/2017',5,[
      item(25,'Physics practical: instruments, friction and elasticity.',0,(.10,.03,.94,.81)),item(26,'Physics practical: metre-rule experiment and graph.',0,(.10,.03,.94,.81))],120)
    scanned('phy107-2016-2017-alternate','PHY 107','PHY 111 experimental physics I · Alternate paper','2016/2017',5,[
      item(31,'Physics practical: measurement, Archimedes principle, viscosity and elasticity.',0,(.10,.03,.94,.81)),item(32,'Physics practical: spring oscillation table and graph.',0,(.10,.03,.94,.81))],120)
    scanned('phy108-undated','PHY 108','Experimental physics II examination · Undated','',5,[
      item(27,'Experimental physics II: circuit and meter readings.',0,(.10,.03,.94,.81)),item(28,'Experimental physics II: graphs, instruments and circuit calculations.',0,(.10,.03,.94,.81))],60)
    # A short Biology practical continuation has no captured header, so retain it under the matching practical course, undated.
    scanned('bio107-undated-continuation','BIO 107','Biology practical · Undated continuation','',4,[item(29,'Biology practical: preservation of animal specimens, questions 3(b)–3(f).')])
    for p,label in [(33,'General Mathematics I: tutorial exercises.'),(34,'General Mathematics I: diagnostic test II.'),(35,'Trigonometry: graph and identity assignment.')]:
        scanned('mth101-practice-'+str(p),'MTH 101',label,'',5,[item(p,label,0,(.10,.03,.94,.81))],kind='practice')
    # Do not fabricate a year or course header for the mixed physics theory extract.
    text,_=text_with_pages(1)
    theory=text[text.index('PHY001\n'):]
    chunks=re.split(r'PHY00[1-4]\n',theory)[1:]
    for i,chunk in enumerate(chunks,1):
        code='PHY 101' if i==1 else 'PHY 102'
        paper('physics-theory-'+str(i),code,f'Undated theory extract · PHY00{i}','',
              [{'type':'written','prompt':clean(chunk),'source':ref(1,1 if i<3 else 2)}],1,
              notes='The original course header and year are not visible. Routed by subject: mechanics to Physics I; waves, electricity and nuclear physics to Physics II.')
    for row in added:
        if row.get('responseUnit')!='part':
            for q in row['questions']:
                if 'sourceImage' not in q:
                    doc=NAMES.index(q['source']['filename'])
                    q['sourceImage']=scan(doc,q['source']['page'],'Original question page')['sourceImage']
    # One canonical copy of a repeated typed question, independent of numbering or typography.
    seen={}; duplicates=[]
    for row in added:
        unique=[]
        for q in row['questions']:
            if row.get('responseUnit')=='part':
                unique.append(q);continue
            key=(row['courseCode'],identity(q['prompt']))
            match = key if key in seen else next((k for k in seen if k[0]==key[0] and re.findall(r'\d+',k[1])==re.findall(r'\d+',key[1]) and SequenceMatcher(None,k[1],key[1]).ratio()>=.93), None)
            if match is not None:
                previous=seen[match]
                previous.setdefault('alsoAppearsIn',[]).append({'paperId':row['id'],'year':row['year'],'source':q['source']})
                duplicates.append({'paperId':row['id'],'prompt':q['prompt'],'keptIn':previous['source']})
            else:
                seen[key]=q;unique.append(q)
        row['questions']=unique
    added=[p for p in added if p['questions']]
    target=ROOT/'apps/web/data/past-papers.json'
    previous=[p for p in json.loads(target.read_text(encoding='utf-8')) if not p['id'].startswith(PREFIX)]
    manifest['omitted'] += [
      {'filename':NAMES[4],'pages':[1,4,10,11,13,16,17,20,23],'reason':'Duplicate chemistry summary, English/library pages, or physics content retained in a canonical source.'},
      {'filename':NAMES[4],'pages':[9],'reason':'Theory extract is retained from Physics_Past_Questions.pdf.'},
      {'filename':NAMES[5],'pages':[1,8,9,10,11,15,29,30],'reason':'Cover, repeated PHY 101 examination, duplicate Biology page, or annotated copies of Experimental Physics II.'},
    ]
    manifest['duplicateTypedQuestions']=duplicates
    manifest['papers']=[{'id':p['id'],'course':p['courseCode'],'year':p['year'],'responseParts':len(p['questions']),'scanned':p.get('responseUnit')=='part'} for p in added]
    used={q['sourceImage']['src'].rsplit('/',1)[-1] for p in added for q in p['questions'] if 'sourceImage' in q}
    for asset in asset_dir.glob('*.webp'):
        if asset.name not in used: asset.unlink()
    write(target,previous+added)
    write(HERE/'manifest.json',manifest)
    write(HERE/'papers.json',added)
    print(json.dumps({'papersAdded':len(added),'typedQuestions':sum(len(p['questions']) for p in added if p.get('responseUnit')!='part'), 'scannedParts':sum(len(p['questions']) for p in added if p.get('responseUnit')=='part'),'duplicateTypedQuestionsRemoved':len(duplicates),'courses':sorted({p['courseCode'] for p in added})}))

if __name__=='__main__':main()
