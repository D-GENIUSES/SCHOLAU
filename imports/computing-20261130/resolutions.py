"""Editorial resolutions verified against rendered original pages, not OCR guesses."""
from collections import deque

TUTORIAL_SOLUTIONS = [
 'A data structure organises values and their relationships so a program can access and update them appropriately. Its interface describes operations; its representation determines how those operations are implemented.',
 'Data structures support correct, efficient and maintainable processing. Choose one by the required operations, expected data size, time costs and memory costs; no structure is best for every problem.',
 'Examples include a queue for waiting jobs, a stack for undo history, a tree for hierarchical information and a hash table for key-based lookup. Explain the relationship between the operation and the chosen structure.',
 'Storage depends on the language, type and implementation. A value is represented using an appropriate amount of storage and accessed through a binding or address. Automatic, static and dynamically allocated storage have different lifetimes; returning from a function does not delete every value that function used.',
 'In the terminology of this tutorial, file structure refers to organisation on secondary storage and storage structure to organisation in main memory. This is a pedagogical distinction, not a rule that all RAM data disappears at function exit. Lifetime depends on allocation and language semantics.',
 'Linear structures organise elements in a sequence, such as arrays and linked lists. Nonlinear structures express hierarchical or network relationships, such as trees and graphs. A traversal can visit every reachable node of a nonlinear structure; it need not be linear in shape.',
 'A stack is a last-in, first-out abstract data type. Push adds to the top, pop removes the top and peek reads it. Uses include nested function calls, undo operations, expression evaluation and matching parentheses.',
 'Push adds an element, pop removes and returns the top, peek/top reads the top, isEmpty tests emptiness and size returns the element count. Popping an empty stack is underflow; a fixed-capacity implementation can overflow.',
 'A queue is a first-in, first-out abstract data type. Enqueue adds at the rear and dequeue removes from the front. Uses include breadth-first search, waiting-job queues and buffering.',
 'Enqueue adds at the rear; dequeue removes and returns the front. Front/peek reads the next item, rear reads the last item, isEmpty tests emptiness and size returns the count. Removing from an empty queue is underflow.',
 'A stack removes the most recently inserted item (LIFO); a queue removes the earliest waiting item (FIFO). After inserting A then B, a stack removes B first while a queue removes A first.',
 'Use an input stack and an output stack. Enqueue pushes onto input. For dequeue, if output is empty, move every item from input to output; then pop output. For example, pushing A then B transfers B then A, leaving A on top of output. Each item transfers at most once, giving amortised O(1) operations and O(n) total storage.',
 'One implementation uses two queues. To push x, enqueue x into an empty auxiliary queue, move all items from the main queue behind x, then swap the queues. Pop dequeues the main queue. Push costs O(n), pop O(1), and storage O(n). Other implementations exchange these costs.',
 'A conventional array stores indexed elements in contiguous positions. It is not created by combining several arrays and does not inherently hold more values than a list. Uses include tables, image pixels and indexed lookup. Fixed-size arrays have a fixed capacity; dynamic arrays can grow by allocating a larger backing array and copying elements.',
 'A one-dimensional array uses one index. A two-dimensional array uses row and column indices, for example A[row][column]. Higher-dimensional arrays use additional indices. Storage layout and whether dimensions are fixed depend on the language and implementation.',
 'A linked list consists of nodes connected by references. In a singly linked list, each node stores a value and a next reference. Node order is determined by links, not necessarily creation order or physical addresses. Uses include linked implementations of stacks and queues, free lists and navigation histories.',
 'A singly linked list has next references. A doubly linked list has next and previous references. In a circular list the last next reference returns to the first node; a doubly circular list also links the first previous reference to the last. A header/sentinel node simplifies boundary operations. Indexed lookup generally requires traversal; a linked list does not offer constant-time random access.',
 'A conventional array provides O(1) indexed access and good locality. Inserting in its middle generally shifts elements, costing O(n). A linked list generally requires O(n) traversal to locate an index. Changing links at an already known position can be O(1), but locating that position may not be. Linked nodes add reference overhead; neither structure is universally more memory-efficient or faster.',
 'A binary tree is a tree in which each node has at most two children, conventionally left and right. A leaf has no children; not every node has two children. Nodes store values and links to children. Applications include expression trees, binary search trees and binary heaps. A binary search tree adds an ordering rule; a general binary tree is not necessarily sorted. This answer supplies the applications omitted by the truncated source and corrects its definition.',
]

def subset_table(alphabet, transitions, final):
    """Return all reachable subset states, including a total dead state when needed."""
    start = frozenset({'p'})
    queue, seen, rows = deque([start]), {start}, []
    name = lambda state: '{' + ','.join(sorted(state)) + '}' if state else 'empty'
    while queue:
        state = queue.popleft()
        targets = []
        for symbol in alphabet:
            target = frozenset().union(*(transitions.get((q, symbol), set()) for q in state))
            targets.append(target)
            if target not in seen:
                seen.add(target); queue.append(target)
        rows.append((state, targets))
    text = ['Start state: {p}. A subset is accepting exactly when it contains ' + final + '.']
    for state, targets in rows:
        text.append(name(state) + (' (accepting)' if final in state else '') + ': ' + '; '.join(f'{symbol} -> {name(target)}' for symbol, target in zip(alphabet, targets)))
    return '\n'.join(text)

NFA_ONE = {('p','a'):{'q','r'}, ('p','b'):{'s'}, ('q','b'):{'s'}, ('r','a'):{'r'}, ('s','a'):{'r'}}
NFA_TWO = {('p','0'):{'p','q'}, ('p','1'):{'p'}, ('q','0'):{'r'}, ('q','1'):{'r'}, ('r','0'):{'s'}, ('s','0'):{'s'}, ('s','1'):{'s'}}

def apply_resolutions(papers, pending, source, ref):
    by_id = {p['id']: p for p in papers}
    tutorial = by_id['computing-20261130-csc-301-tutorial']
    assert len(tutorial['questions']) == len(TUTORIAL_SOLUTIONS) + 1
    for question, text in zip(tutorial['questions'][1:], TUTORIAL_SOLUTIONS):
        question['solution'] = {'text': text, 'provenance': 'authored', 'source': question['source']}
        question['rubric'] = 'Editorial model answer. Compare the definition, operations, examples and complexity assumptions with your response; no automatic mark is assigned.'
    tutorial['questions'][0]['correct'] = 2
    tutorial['questions'][0]['solution'] = {'text': 'The purpose is to store and organise data for efficient access and manipulation. This answer was editorially checked; the source does not print an answer letter.', 'provenance': 'authored', 'source': tutorial['questions'][0]['source']}
    tutorial['answerKeyAvailable'] = True

    def add(paper, item, page, prompt, answer):
        by_id[paper]['questions'].append({'type':'written', 'prompt':prompt, 'source':ref(item,page),
            'solution':{'text':answer,'provenance':'authored','source':ref(item,page)},
            'rubric':'Editorial transcription and solution based on visual review of the original. Written response: self-assessment only.'})

    formal = source('AUE-CSC 301 -')
    add('computing-20261130-automata-exercises', formal, 23,
        'Draw an epsilon-NFA for ab(a + b + c)*ac, where + denotes union. (Exercise 1b.)',
        'One construction has start q0 and sole accepting state q5. Transitions: q0 --a--> q1; q1 --b--> q2; q2 loops on a, b and c; q2 --epsilon--> q3; q3 --a--> q4; q4 --c--> q5. All other transitions are absent. The epsilon branch chooses when the repeated middle portion ends; the final ac is mandatory. The shortest accepted string is abac.')
    add('computing-20261130-automata-exercises', formal, 29,
        'Construct a regular expression for diagram 2(a). Transcribed DFA: start/sole accepting state q1; q1: 0 -> q1, 1 -> q2; q2: 0 -> q3, 1 -> q2; q3: 0 -> q1, 1 -> q2.',
        'An equivalent regular expression is epsilon + 0 + (0+1)*00, where + denotes union. The empty string and the one-symbol string 0 are accepted at q1. For strings of length at least two, acceptance means the last two symbols are 00. Any 1 moves to q2; the next two consecutive 0s move through q3 to q1.')
    add('computing-20261130-automata-exercises', formal, 29,
        'Construct a regular expression for diagram 2(b). The source labels two different nodes q3; use positional aliases A (upper left, start), B (upper right), C (lower right), D (lower left, sole accepting state). Transitions: A: 0 -> A, 1 -> B; B: 0 -> C, 1 -> B; C: 0 -> A, 1 -> D; D: 0 -> A, 1 -> B.',
        'The duplicate q3 label is a source error; the positional aliases preserve the four distinct drawn nodes. Let U = 0*11*0. An equivalent expression is U(0U + 1(0U + 11*0))*1. Here concatenation binds before union. U takes A to C without an earlier visit to C. From C, a complete return to C is either 0U, or 1 followed from D by 0U or 11*0. Finally 1 moves C to accepting D. Expanding U gives an ordinary regular expression; this solution follows the drawn edges rather than assuming the language is simply all strings ending in 101.')

    alternate = source('Automata note.')
    add('computing-20261130-automata-supplementary-exercises', alternate, 29,
        'Convert NFA exercise 1 to a DFA. The question begins on page 28 and its diagram continues on page 29. Start p, sole accepting state s; alphabet {a,b}. Transitions: p on a -> {q,r}, p on b -> {s}; q on b -> {s}; r on a -> {r}; s on a -> {r}. All unlisted transitions are empty.',
        subset_table('ab', NFA_ONE, 's'))
    add('computing-20261130-automata-supplementary-exercises', alternate, 29,
        'Convert NFA exercise 2 to a DFA. Start p, sole accepting state s; alphabet {0,1}. Transitions: p on 0 -> {p,q}, p on 1 -> {p}; q on 0 or 1 -> {r}; r on 0 -> {s}; s on 0 or 1 -> {s}. All unlisted transitions are empty.',
        subset_table('01', NFA_TWO, 's'))

    pda = next(q for q in by_id['computing-20261130-automata-supplementary-exercises']['questions'] if 'aabbcc' in q['prompt'])
    pda['solution'] = {'provenance':'authored','source':ref(alternate,41), 'text':
        'Correction to the source: aabbcc is not accepted by the listed transitions. With the stack top written on the left, the configurations are (q0,aabbcc,Z) -> (q0,abbcc,aZ) -> (q0,bbcc,aaZ) -> (q1,bcc,aZ) -> (q1,cc,Z) -> (q2,c,Z). One c remains unread, and no transition from q2 on c is listed. Thus no complete accepting run exists, regardless of whether q2 was intended to be final. Reaching q2 after reading the first c does not consume the second c. The original also omits a full acceptance-state specification, so no acceptance result for other inputs is inferred.'}
    pda['rubric'] = 'Show every unread suffix and the stack. In particular, distinguish input cc from input c after the two b symbols.'
    add('computing-20261130-automata-supplementary-exercises', alternate, 36,
        'The source prints: "Construct the parse tree for 1001 3". Given S -> A1B; A -> 0A | epsilon; B -> 0B | 1B | epsilon, determine whether the literal printed target 1001 3 has a parse tree.',
        'No parse tree exists for the literal printed target: the grammar generates only terminal symbols 0 and 1, but the target contains 3 (and a printed space). Visual review confirms that 3 is present in the PDF, not an OCR substitution. This is a malformed source exercise. Do not silently replace it with 1001 or 10013 as an allegedly intended question. If practising with the explicitly edited binary target 1001, a derivation is S -> A1B -> 1B -> 10B -> 100B -> 1001B -> 1001; that is an editorial example, not a restoration of missing source text.')

    resolutions = {
        ('Data Struture Tutorial Questions and Model Anwsers-1.pdf',10): ('corrected','Replaced the incomplete and incorrect binary-tree answer with an authored definition (at most two children), applications and a distinction from binary search trees.'),
        ('Data Struture Tutorial Questions and Model Anwsers-1.pdf',7): ('corrected','Added authored model answers for all 19 written tutorial questions and checked the objective answer. Corrected array, linked-list, lifetime and complexity claims without attributing them to the source.'),
        (formal['filename'],23): ('recovered','Visually transcribed exercise 1b, ab(a+b+c)*ac, and added an epsilon-NFA construction.'),
        (formal['filename'],29): ('recovered_with_erratum','Transcribed both diagrams as transition descriptions, disambiguated duplicate q3 labels with positional aliases, and supplied checked regular expressions.'),
        (alternate['filename'],41): ('corrected','Added a full stack/input trace showing why the second c is not consumed and why the source acceptance claim is false.'),
        (alternate['filename'],28): ('recovered','Located both diagrams on the continuation page 29; transcribed their transitions and generated complete reachable subset-construction tables.'),
        (alternate['filename'],36): ('resolved_source_error','Visual inspection confirms the printed 3. Imported the literal malformed target with an explanation that no derivation exists; an optional binary example is explicitly labelled editorial.'),
        ('Solution to the Test CSC 322.pdf',1): ('excluded_empty','Confirmed that Section A item 6 has no question or answer. Permanently excluded the empty placeholder; no replacement or fabricated past-exam item was created.'),
    }
    assert len(pending) == len(resolutions) == 8
    resolved = []
    for entry in pending:
        status, resolution = resolutions[(entry['source']['filename'],entry['source']['page'])]
        resolved.append({**entry, 'status':status,'resolution':resolution})
    return resolved
