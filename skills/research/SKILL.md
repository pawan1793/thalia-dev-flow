---
name: research
description: Research a question in this codebase and in official documentation, and report the findings with sources. Changes no code.
argument-hint: "<question>"
disable-model-invocation: true
---

# research

Question: $ARGUMENTS

Answer the question with sources. Do not edit code.

1. If the question is unclear or empty, ask the developer what they want to know before doing anything else.
2. Check `docs/research/` for a note that already answers it. If one does, summarise it, say how old it is, and ask whether to refresh it.
3. Split the question into independent parts and run one `thalia-dev-flow:researcher` agent per part, in parallel. Typical parts: how this codebase does it today, and what the official documentation says.
4. A researcher report counts only if it ends with `STATUS: PASS`. For `INCOMPLETE` or `BLOCKED`, or a report with no status line, say what is still unanswered. Do not fill the gap from memory.
5. Report to the developer:
   - the answer in a few sentences;
   - the findings, each with its source (`path:line` or a URL);
   - existing code worth reusing;
   - what is unconfirmed, and where sources disagree.
6. Offer to save the result to `docs/research/<topic>.md`, with today's date and the sources. Save only if the developer agrees.

Keep company code, internal names and secrets out of web searches.
