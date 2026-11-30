"""Independent bounded-language checks for the recovered diagrams and solutions."""
import itertools
import json
from pathlib import Path
import re
import unittest
from resolutions import NFA_ONE, NFA_TWO, subset_table

ROOT = Path(__file__).resolve().parents[2]

def words(alphabet, maximum):
    for size in range(maximum + 1):
        yield from map(''.join, itertools.product(alphabet, repeat=size))

def run_dfa(word, transitions, start, final):
    state = start
    for symbol in word:
        state = transitions[state, symbol]
    return state in final

def run_nfa(word, transitions, start='p', final='s'):
    states = {start}
    for symbol in word:
        states = set().union(*(transitions.get((q, symbol), set()) for q in states))
    return final in states

class Resolutions(unittest.TestCase):
    def test_diagram_regular_expressions(self):
        a = {('A','0'):'A', ('A','1'):'B', ('B','0'):'C', ('B','1'):'B', ('C','0'):'A', ('C','1'):'B'}
        b = {**a, ('C','1'):'D', ('D','0'):'A', ('D','1'):'B'}
        regex_a = r'(?:|0|[01]*00)'
        u = r'(?:0*11*0)'
        regex_b = rf'{u}(?:0{u}|1(?:0{u}|11*0))*1'
        for word in words('01',12):
            self.assertEqual(bool(re.fullmatch(regex_a,word)),run_dfa(word,a,'A',{'A'}),word)
            self.assertEqual(bool(re.fullmatch(regex_b,word)),run_dfa(word,b,'A',{'D'}),word)

    def test_subset_tables_match_the_source_nfas(self):
        for alphabet, transitions in [('ab',NFA_ONE),('01',NFA_TWO)]:
            text = subset_table(alphabet,transitions,'s')
            table, final = {}, set()
            for line in text.splitlines()[1:]:
                state, choices = line.split(': ')
                if ' (accepting)' in state:
                    state=state.replace(' (accepting)',''); final.add(state)
                for choice in choices.split('; '):
                    symbol,target=choice.split(' -> ');table[state,symbol]=target
            for word in words(alphabet,10):
                self.assertEqual(run_dfa(word,table,'{p}',final),run_nfa(word,transitions),word)

    def test_epsilon_nfa_matches_the_recovered_expression(self):
        transitions = {('q0','a'):{'q1'},('q1','b'):{'q2'},('q2','a'):{'q2'},('q2','b'):{'q2'},('q2','c'):{'q2'},('q3','a'):{'q4'},('q4','c'):{'q5'}}
        def closure(states):
            return states | ({'q3'} if 'q2' in states else set())
        for word in words('abc',8):
            states = {'q0'}
            for symbol in word:
                states=closure(set().union(*(transitions.get((q,symbol),set()) for q in closure(states))))
            self.assertEqual('q5' in closure(states),bool(re.fullmatch('ab[abc]*ac',word)),word)

    def test_resolutions_are_applied_to_the_published_data(self):
        directory = ROOT/'supabase/content/computing-20261130'
        report=json.loads((directory/'review.json').read_text(encoding='utf8'))
        self.assertEqual(report['pending'],[])
        self.assertEqual(len(report['resolved']),8)
        self.assertEqual(sum(r['status']=='excluded_empty' for r in report['resolved']),1)
        papers=json.loads((directory/'papers.json').read_text(encoding='utf8'))
        tutorial=next(p for p in papers if p['id'].endswith('csc-301-tutorial'))
        self.assertEqual(tutorial['questions'][0]['correct'],2)
        self.assertTrue(all(q['solution']['provenance']=='authored' for q in tutorial['questions']))
        self.assertIn('at most two children',tutorial['questions'][-1]['solution']['text'])
        supplementary=next(p for p in papers if p['id'].endswith('automata-supplementary-exercises'))
        pda=next(q for q in supplementary['questions'] if 'aabbcc' in q['prompt'])
        self.assertIn('(q2,c,Z)',pda['solution']['text'])
        literal=next(q for q in supplementary['questions'] if '1001 3' in q['prompt'])
        self.assertIn('No parse tree exists',literal['solution']['text'])
        test=next(p for p in papers if p['id'].endswith('csc-322-test'))
        self.assertEqual(len(test['questions']),12)

if __name__ == '__main__':
    unittest.main()
