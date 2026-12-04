"""Visually reviewed mathematics transcription; source keys are intentionally unset."""
def mathematics(ref, scan, paper):
    def mcq(page, prompt, options):
        return {'prompt':prompt,'options':options.split('|'),'correct':None,'source':ref(5,page)}
    def written(page,prompt):return {'type':'written','prompt':prompt,'source':ref(5,page)}
    group_a = [
(2,'Solve x³ − 5x² − x + 5 = 0.','−1, 1 or −5|1, −1 or 5|1, 1 or 5|1, 1 or −5'),
(2,'The nth terms of two sequences are Qₙ = 3·2ⁿ⁻² and Uₘ = 3·2²ᵐ⁻³. Find the product Q₂U₂.','3/5|−3/5|−2/3|2/3'),
(2,'If the 7th term of an AP is twice the third term and the sum of the first four terms is 42, find the common difference.','6|3|2|1'),
(2,'The first term of a GP is 12 and the 5th term is 55. Determine the 8th term and the 11th term.','172, 540|167, 539|134, 456|171, 345'),
(2,'Find the middle term of (2p − 1/(2q))¹⁰.','252p⁵/q³|232p⁴/q⁵|−252p⁵/q⁵|122p⁶/q⁴'),
(2,'Evaluate 2/(1 + i)⁴.','2/4|4/5|−1/4|−1/2'),
(2,'Convert 4∠30° into rectangular form (a + bi), correct to whole numbers.','5 + 2i|7 + 3i|4 + 2i|4 + i'),
(2,'If one root of x³ + 2x² − 19x − 20 = 0 is 4, find the sum and product of the other roots.','5, −6|4, 9|−3, 5|1, 7'),
(2,'The sum of the first n terms of an arithmetic progression is 252. If the first term is −16 and the last term is 72, find the number of terms in the series.','9|8|7|6'),
(2,'In proving 1 + 3 + 5 + … + (2n + 1) = n² + 2, for which value is p(1) true? (Expression as printed.)','0|1|2|3'),
(2,'The roots of a quadratic equation are 1/3 and −2. Determine the equation.','3x² − 5x − 2|2x² + 4x − 2|3x² + 7x − 2|2x² + 5x − 4'),
(2,'If x² + 2x − 8 = 0 has roots α and β, find 2α − β.','−10|22|−7|8'),
(2,'Find the remainder when x³ − 2x² + 3x − 3 is divided by x² + 1.','x + 3|2x − 1|2x + 1|x − 3'),
(2,'Factorize completely 4abx − 2axy − 12b²x + 6bxy.','2x(2b − a)(3b − y)|2x(a − 3b)(2b − y)|2x(3b − a)(2b − y)|2x(a − 3b)(y − 2b)'),
(2,'If α and β are the roots of 4x² − 5x − 2 = 0, find α/β + β/α.','−5.12|2.32|−4.6|8.9'),
(3,'If α and β are the roots of x² − 7x + 12 = 0, find the quadratic equation whose roots are α² and β².','x² − 5x − 2 = 0|x² − 25x − 144 = 0|4x² − 7x − 16 = 0|x² − 25x + 144 = 0'),
(3,'Find the remainder when 3x³ + 5x² − 11x + 4 is divided by x ÷ 3. (Divisor as printed.)','1|−4|4|−1'),
(3,'Solve 3x³ + 5x² − 11x + 4 = 0 using the factor theorem. Select the printed factorization.','(x − 3)(x + 1)(x + 2)|(x + 1)(x − 3)(x + 4)|(x − 1)(x − 3)(x + 2)|(x + 1)(x + 3)(x + 2)'),
(3,'Find the middle term of (2a − 5b)⁸.','650,000a⁴b²|600,000a⁴b³|700,000a⁵b⁴|700,000a⁴b⁴'),
(3,'Without fully expanding (3 + x)⁷, determine the 5th term.','925x⁶|345x³|535x⁵|945x⁴'),
(3,'Evaluate i((1 + 3i)/(1 − 2i))² in the form a + bi.','0 − 2i|2 − i|2 + 0i|2'),
(3,'If 2(x + iy) = 6 − 3i, find 2y + x.','1|2|3|0'),
(3,'If P = [[1,0,1],[3,4,5],[1,0,1]], find det(P).','0|−8|8|4'),
(3,'A matrix P has inverse P⁻¹ = [[1,−3],[0,1]]. Find P.','[[1,3],[0,−1]]|[[1,−3],[0,1]]|[[7,0],[4,3]]|[[−1,3],[0,−1]]'),
(3,'If P = [[3,0],[2,1]] and I is a 2 × 2 unit matrix, evaluate P² − 2P + 4I.','[[1,0],[0,1]]|[[9,4],[12,1]]|[[1,4],[4,1]]|[[−3,0],[0,−3]]'),
(3,'If [[−x,2],[4x,1]] = [[3,3x],[4,5]], find x. (Equation as printed.)','−5|−2|2|5'),
(3,'Evaluate (4∠30° × 4∠60°) ÷ (16∠75° ÷ 2∠15°).','4∠30°|8∠80°|5∠60°|8∠30°'),
(3,'For M = [[1,3,2],[4,5,−1],[−3,2,0]] and N = [[1,−2,3],[4,−1,5],[2,−3,−1]], evaluate 2M − 3N.','[[−1,12,5],[4,7,13],[0,−5,−3]]|[[−1,0,−5],[−4,7,−17],[0,−5,3]]|[[−1,12,−5],[−4,13,−17],[−12,13,3]]|[[−1,−3,5],[4,13,−1],[−13,13,0]]'),
(3,'Determine (2 + 4i)⁴ in polar form.','399∠254°|339∠254°|389∠255°|299∠253°'),
(3,'If N = [[1,2,3],[2,4,6],[−3,2,0]], find det(N).','0|−8|8'),
]
    group_c = [
(5,'Let U = {x: x is a positive integer, x ≤ 10}, A = {1,2,3,4,5}, B = {3,4,5,6,7,8}, C = {2,4,6,9}. Find Aᶜ.','{6,2,8,9,7}|{6,7,8,9,10}|{7,8,9,6}|{10,2,8,9,7}'),
(5,'Let B = {3,4,5,6,7,8} and C = {2,4,6,9}. Find B/C.','{3,5,7,8}|{7,3,5,7}|{7,3,5,6}|{10,2,8,9,7}'),
(5,'Let A = {1,2,3,4,5} and C = {2,4,6,9}. Find A ⊕ C.','{1,3,5,9,6}|{9,7,4,3,5}|{6,3,1,4}|{1,6,4,3,7}'),
(5,'Let A = {1,2,3,4,5}, B = {3,4,5,6,7,8} and C = {2,4,6,9}. Find (A ∪ B)/C.','{1,2,8,3,7}|{3,7,8,9,6,1}|{1,8,7,5}|{1,3,5,8,7}'),
(5,'Let A = {1,2,3,4,5} and C = {2,4,6,9}. Find (A ⊕ C)/A.','{8,9}|{6,9}|{5,3,6}|{10,8,7}'),
(5,'Find the dual of De Morgan’s law (A ∪ B)ᶜ = Aᶜ ∩ Bᶜ.','(A ∩ B)ᶜ = Aᶜ ∪ Bᶜ|(A/B)ᶜ = Aᶜ ∪ Bᶜ|(A ∩ B)ᶜ = Aᶜ/Bᶜ|(A ∩ B) ⊕ = Aᶜ ∪ Bᶜ'),
(5,'Find the size of the power set of A = {(1,2), (8), (2), (3,7)}.','4 elements|16 elements|8 elements|12 elements'),
(5,'There are 45 elements in the universal set. If n(A) = 19, n(B) = 16 and n(A ∩ B) = 6, find n(A ∪ B).','23 elements|19 elements|29 elements|2 elements'),
(5,'There are 45 elements in U. If n(A) = 19, n(B) = 16 and n(A ∩ B) = 6, find n((A ∪ B)ᶜ).','23 elements|19 elements|29 elements|2 elements'),
(5,'In proving 1 + 3 + 5 + … + (2n + 1) = n² + 1, for which value is p(0) true? (Expression as printed.)','0|1|2|3'),
(5,'Evaluate 4/(2i²⁵) in the form a + bi.','0 − 2i|2 + 0i|−2i|2'),
(6,'Find the value of 1 + i − 3i² + i⁷.','6|3|4|2'),
(6,'Which operation on real numbers is commutative?','a + b = b + a|(a + d) + c = d + a|a(b + c) = ab + ac|(a + b) + c = a + (b + c)'),
(6,'The sum of the first 7 terms of the series 1, 4, 7, 10, 13, 15, … is given by which option? (Series as printed.)','60|35|20|70'),
]
    qa=[mcq(*row) for row in group_a]
    qc=[mcq(*row) for row in group_c]
    # Transcribe written subquestions separately so repeated subquestions can be omitted.
    for prompt in [
'If α and β are roots of 3x² − 4x − 7 = 0, find (i) α³ + β³, (ii) α²β + αβ², (iii) α/β² + β/α².',
'Expand (2a − 5b)⁸ fully by the binomial method, then divide 4a³ − 6a²b + 5b³ by 2a − b.',
'If (x + 2) is a factor of x³ − ax² + 7x + 10, find a. Solve x³ − 2x² + 5x + 6 = 0 using the factor theorem.',
'Evaluate (i) 4/(2 + i)⁴, (ii) (1/i)((1 + 3i)/(1 − 2i))², (iii) (1 + 2i)/(i³(1 − 3i)).',
'Given z₁ = 2 + 4i and z₂ = 3 − 5i, express z₁ + z₂, z₂ − z₁, z₁/z₂ and z₁z₂ in the form a + bi.',
'Determine the modulus and argument of Z = 4 + 3i and express it in polar form. Express (7 − 5i)⁴ in rectangular form.',
'Prove by mathematical induction that 1² + 2² + … + n² = n(n + 1)(2n + 1)/6.',
'Find U₃, U₄, U₅ and U₆ from Uₙ = 3Uₙ₋₁ − Uₙ₋₂ for n > 2, with U₁ = 1 and U₂ = 3.',
'The first two terms of an arithmetic series are −2 and 3. How many terms give a sum of 306?',
'In a GP, the 6th term is 8 times the 3rd term, and the sum of the 7th and 8th terms is 192. Determine the common ratio, first term and the sum of the 5th through 11th terms inclusive.',
'For A = [[2,3],[1,0]] and B = [[2,3],[0,1]], show that AB ≠ BA.',
'For P = [[1,3,1],[3,4,5],[1,6,1]] and K = [[1,7,2],[3,4,5],[1,9,1]], evaluate 2P + 3K.',
'Find the inverse of [[1,1,1],[2,−3,4],[3,−2,−2]].',
'Use matrices to solve x + y + z = 4; 2x − 3y + 4z = 33; 3x − 2y − 2z = 2.'
    ]:qa.append(written(4,prompt))
    for prompt in [
'Given A = {{a,b},{j},{c},{d,e,f,g}}, (i) list the elements of A, (ii) find n(A), (iii) find the power set of A.',
'Let N = {1,2,3,…}, A = {n: n ≤ 6}, B = {n: 4 ≤ n ≤ 9}, C = {1,3,5,7,9}, D = {2,3,5,7,8}. Find A ⊕ D, B ⊕ C, A ∩ (B ⊕ D), and (A ∩ B) ⊕ (A ∩ D).',
'Given z₁ = 2 + 3i and z₂ = 2 − i, express z₁ + z₂, z₂ − z₁, z₁/z₂ and z₁z₂ in the form a + bi.',
'Determine the modulus and argument of Z = 5 + 2i and express it in polar form. Express (2 − 5i)⁴ in rectangular form.',
'If one root of px² + qx + r = 0 is three times the other, show that 3q² = 16pr.',
'Expand (a − b)⁸ fully by the binomial method.',
'If (x + 2) is a factor of x³ − ax² + 9x + 12, determine a.',
'For A = [[2,1],[1,2]] and B = [[2,0],[0,1]], show that AB ≠ BA.',
'For P = [[1,3,1],[3,4,2],[1,0,1]] and K = [[1,2,2],[4,4,2],[1,1,1]], evaluate 3P + 2K.',
'Find the inverse of [[2,0,1],[2,1,3],[1,−2,2]].'
    ]:qc.append(written(7,prompt))
    # Link each transcription to its original page for exact printed forms and defects.
    for questions in [qa,qc]:
        for q in questions:q['sourceImage']=scan(5,q['source']['page'],'Original mathematics question page',crop=(.10,.03,.94,.81))['sourceImage']
    note='Unique questions from this source variant. Questions repeated in the other group are shown only once. Printed inconsistencies are preserved; no verified answer key was supplied.'
    paper('mth101-2016-2017-group-a','MTH 101','General Mathematics I · Group A examination','2016/2017',qa,5,180,notes=note)
    paper('mth101-2016-2017-group-c','MTH 101','General Mathematics I · Group C unique questions','2016/2017',qc,5,150,notes=note)
