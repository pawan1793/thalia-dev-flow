# Designing before coding

The mockup lets the developer see the result before any code exists. It is thrown away afterwards and never committed.

## Look first

1. Find the project's design system: theme or token files, the Tailwind or component library configuration, the base layout, and the two or three existing screens closest to this one.
2. List the components the new screen will reuse. A new component needs a reason.
3. If the project has no screens yet, choose a small set of colours, one font and one spacing scale, and write them under Decisions so that the developer sees them.

## Write the mockup

One self-contained page at `.dev-flow/design/<task>/index.html`, named in the task file's `Design` field. Plain HTML, CSS and a little script. Load nothing from the internet.

- Copy the exact colours, fonts, spacing, radius and shadows from the project. Do not approximate them.
- Show every state in the criteria and edge cases: empty, loading, error, success, and too much content. Put a plain bar at the top, clearly not part of the design, that switches between them.
- Make the main flow clickable from start to end.
- Use realistic content from the project's own domain, including a long name and a large number. No filler text.
- It works from 375 px to 1280 px wide.
- Every control has a label, a visible focus style and enough contrast. Nothing depends on colour alone.
- For a change to an existing screen, reproduce the parts around the change so that it is seen in place.

Avoid what makes a page look generated: purple gradients, a row of three identical icon cards, everything centred, every box with the same rounded shadow, slogans instead of information. When the project's own style does one of these, follow the project.

## Have it reviewed

1. Start `dev-flow-preview` in the background. It prints the address of each mockup.
2. Run `thalia-dev-flow:design-reviewer` with the address, the brief, the criteria and edge cases, and the paths of the token files and the existing screens you compared with. Do not give it your reasoning.
3. Check each finding, fix the important ones and run it again. After two rounds, show the developer what is still open together with the plan.

Gate D opens when the last review passed and the mockup has not changed since.
