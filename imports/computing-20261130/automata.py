"""Source-faithful plain-text transcription; ^ denotes the printed superscript."""
FORMAL = {
 13: [
  'Design a finite automaton accepting strings that end in 00 over the alphabet {0,1}.',
  'Draw a transition diagram accepting strings in which the number of 0s is a multiple of three, over {0,1}.',
  'Construct a finite-state machine accepting strings containing four b symbols over {a,b}.',
 ],
 16: [
  'Design a finite automaton for L = {(01)^i 1^(2j) | i >= 1, j >= 1}. Show the dead states fully.',
  'Design a DFA for L = {w in {a,b}* | n_b(w) mod 3 > 1}.',
  'Design a finite automaton over {0,1} accepting strings that either start with 01 or end with 01.',
  'Design a DFA over {0,1} in which the number of 0s is divisible by five and the number of 1s is divisible by three.',
 ],
 18: ['Using the extended transition function, check whether 10011101 is accepted by a DFA whose number of 0s is divisible by five and number of 1s is divisible by three.'],
 20: ['Design a DFA and an NFA for L = (ab union aba)*. Either ab, aba, or any combination of ab and aba should be accepted, including the empty string.',
      'Draw an NFA accepting L = (ab)*(ba)* union aa*.'],
 22: ['Convert the following NFA to a DFA. Alphabet: {a,b}; initial state: q0; final state: q2. Transitions: q0 on a -> {q0,q1}, q0 on b -> {q2}; q1 on a -> {q0}, q1 on b -> {q1}; q2 on a -> empty set, q2 on b -> {q0,q1}.'],
 26: [
  'Write a regular expression for strings with equal numbers of 0s and 1s such that, in every prefix, their counts differ by at most one.',
  'Write a regular expression over {a,b} for an even number of a symbols followed by an odd number of b symbols: L = {a^(2n) b^(2m+1) | n >= 0, m >= 0}.',
  'Write a regular expression for L = {a^n b^m | n + m is even}.',
  'Write a regular expression for L = {ab^n w | n >= 3, w in {a,b}+}.',
  'Write a regular expression for L = {w in {a,b}* | n_a(w) mod 3 = 0}.',
 ],
 27: ['Construct an epsilon-NFA for (0 + 1)* 1 (0 + 1), where + denotes union.',
      'Construct an epsilon-NFA for p(r + p + q)* q(p + r)r, where + denotes union.'],
 42: [
  'Write a CFG for L = {x 0^n y 1^n z | n >= 0} and give a parse tree for x00y11z.',
  'Given S -> bB | aA; A -> b | bS | aAA; B -> a | aS | bBB, construct a parse tree for bbaababa.',
 ],
 43: [
  'Consider E -> I | E + E | E * E | (E); I -> a | b | Ia | Ib | I0 | I1. Using the sentential form E + E * E, prove that the CFG is ambiguous.',
  'Show that this grammar is ambiguous: S -> aB | ab; A -> aAB | a; B -> ABb | b.',
  'Show that this grammar is ambiguous: S -> a | abSb | aAb; A -> bS | aAAb.',
  'For S -> S + S | S * S | a | b, show the derivations and draw a derivation tree for a * b + a * b.',
 ],
 45: [
  'Convert this grammar to Chomsky normal form: S -> abSb | a | aAb; A -> bS | aAAb.',
  'Convert this grammar to Chomsky normal form: S -> bA | aB; A -> bAA | aS | a; B -> aBB | bS | b.',
  'Design a context-free grammar for L = {a^(4n) | n >= 1} and convert it to Chomsky normal form.',
 ],
 49: [
  'Construct a pushdown automaton accepting L = {ww^R | w in {a,b}*}.',
  'Construct a pushdown automaton accepting L = {a^n b^n | n > 0}.',
  'Design a pushdown automaton for L = {a^n b^(2n) | n > 0}.',
  'Design a pushdown automaton for the regular expression 0*1+.',
 ],
 55: ['Design a Turing machine accepting all strings containing aba as a substring.'],
}
ALTERNATE = {
 6: [
  'Let A be a set with n distinct elements. How many different binary relations on A are there?',
  'For alphabet Sigma = {a,b,c}, find Sigma^1, Sigma^2 and Sigma^3.',
  'For alphabet {0,1}, describe: (a) the language of strings of length zero; (b) strings with equal numbers of 0s and 1s; (c) {0^n 1^n | n >= 1}; (d) {0^i 0^j | 0 <= i <= j}; (e) strings with an odd number of 0s and an even number of 1s.',
  'Define Kleene closure and powers of an alphabet.',
 ],
 20: [
  'Give a DFA for strings over {0,1} ending with 11.',
  'Give a DFA for strings over {a,b} that do not end with ab.',
  'Give a DFA for strings over {a,b} containing aba as a substring.',
 ],
 26: ['Give an NFA for strings over {a,b} containing abb as a substring.',
      'Give an NFA accepting binary strings with at least one pair of 00 or one pair of 11.'],
 35: ['Given S -> A1B; A -> 0A | epsilon; B -> 0B | 1B | epsilon, construct a parse tree for 00101. (The B productions continue on source page 36.)',
      'Given S -> A1B; A -> 0A | epsilon; B -> 0B | 1B | epsilon, construct a parse tree for 00011. (The B productions continue on source page 36.)'],
 36: ['Given E -> E OP E | (E) | id and OP -> + | - | * | / | ^, construct a parse tree for id + id * id.',
      'Given E -> E OP E | (E) | id and OP -> + | - | * | / | ^, construct a parse tree for (id + id) * (id + id).'],
 40: [
  'Construct a PDA accepting L = {a^n b^n | n >= 1}. Provide transition rules and explain the stack operations.',
  'Design a PDA for L = {a^n b^m c^m d^n | n,m >= 1}. Describe how the stack matches a symbols with d symbols and b symbols with c symbols.',
  "Given these transitions, determine whether aabbcc is accepted and show the stack at each step: delta(q0,a,Z)=(q0,aZ); delta(q0,a,a)=(q0,aa); delta(q0,b,a)=(q1,epsilon); delta(q1,b,a)=(q1,epsilon); delta(q1,c,Z)=(q2,Z).",
  'Prove that L = {ww^R | w in {a,b}*} is not regular but is context-free. Construct a PDA accepting it and explain its operation.',
  'Analyse a PDA accepting palindromes over {a,b}. Describe how it distinguishes even and odd lengths and uses its stack to verify symmetry.',
 ],
}
