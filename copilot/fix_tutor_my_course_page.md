The current fix that replaces the clickable Card with a raw <button> may be too intrusive and could alter the existing
UI styling or create invalid nested interactive HTML.

Please rework this change using the most appropriate accessibility-safe approach for this codebase.

Goal:
Fix the accessibility issue of a clickable non-semantic card while preserving the current visual rendering and behavior
as closely as possible.

Requirements:

- Prefer the least intrusive solution
- Preserve the current Card styling and layout
- Do not introduce visual regressions
- Do not break existing child content
- Do not create invalid nested interactive elements
- Keep keyboard accessibility and semantic correctness
- If the card contains nested interactive elements, do NOT wrap the whole card in a button
- If needed, keep the Card as the visual container and introduce a semantic interactive element in the safest way for
  this component

Task:

1. Re-evaluate the current implementation in TutorMyCoursesPage.tsx
2. Determine whether replacing Card with button is actually safe in this specific component
3. If not safe, implement a better accessibility-compliant alternative
4. Keep changes minimal and surgical
5. At the end, explain briefly:
    - why the original button replacement was risky
    - what solution was chosen instead
    - why it is the safest option for this component