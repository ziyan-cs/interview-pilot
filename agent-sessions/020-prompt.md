# Final README Editorial Review

Treat `README.md` as the canonical entry point for Interview Pilot, its competition submission, and its GitHub repository.

Act as a senior technical editor, not a content generator.

## Simplicity First

Make the entire README easy to understand, navigate, and use.

Assume the reader has never seen this project before and has limited time to review it.

- Prefer plain language over technical jargon.
- Explain what each feature solves before explaining how it works.
- Keep paragraphs short and headings meaningful.
- Remove repeated explanations and unnecessary technical details.
- Move detailed implementation discussions to linked documents.
- Keep the startup instructions as simple as possible.
- Use diagrams and tables only when they simplify understanding.
- Avoid excessive terminology, nested sections, and decorative elements.

The reader should be able to:

- Understand the project in 30 seconds.
- Know how to run it within one minute.
- Understand its main capabilities and technical contributions within five minutes.
- Locate any supporting document directly from the README.

Preserve the technical substance while reducing the cognitive load.

Do not make the README longer merely to make it appear more complete. Every sentence should serve a clear purpose.

**Clarity over completeness. Substance over decoration. Simplicity over complexity.**


## Editorial Objectives

- Preserve the strongest technical and product highlights.
- Remove redundant explanations, generic statements, and unnecessary implementation history.
- Use concise, precise, and natural language.
- Maintain a professional GitHub presentation.
- Make every section useful to competition judges or actual users.

The README should communicate what the project solves, how it works, why its design matters, and how to run and verify it.

## Content Priorities

Retain and refine the following:

1. Project overview and problem statement.
2. Product preview and quick start.
3. Core capabilities and technical highlights.
4. System architecture and design decisions.
5. Competition requirement coverage.
6. Implementation and verification results.
7. Human–AI collaboration.
8. Repository structure and documentation.
9. Known limitations.
10. License and acknowledgements.

Merge overlapping sections where appropriate. Do not repeat the same feature across multiple sections.

Emphasize actual engineering mechanisms rather than simply listing features:

- Role-aware interview orchestration.
- Backend-controlled interview progression.
- Markdown-based knowledge and question banks.
- Retrieval-augmented generation with traceable references.
- Local speech recognition.
- Evidence-based assessment and growth analysis.
- Python-based deployment.

## Single Entry Point

Use the root `README.md` as the sole project navigation hub.

Keep detailed documents in their designated directories and reference them through meaningful relative links.

Clearly separate:

- `web-session/`: product decisions, design discussions, and Web AI coordination.
- `agent-session/`: implementation prompts, execution results, and engineering records.
- `docs/`: architecture, API documentation, competition materials, and verification evidence.

Avoid duplicating detailed reports in the README.

## Accuracy and Verification

Review the final repository before editing.

Verify every feature claim, command, dependency, directory path, screenshot, test result, and documentation link.

Distinguish implemented capabilities from verified results and known limitations.

Do not invent benchmarks, completion claims, model capabilities, or competition scores.

## Language and Presentation

Use Chinese as the primary language, with English where technically appropriate.

Preserve the project name, established terminology, and professional tone.

Use native GitHub Markdown, readable tables, concise Mermaid diagrams, and existing product screenshots.

Avoid excessive badges, emojis, marketing slogans, repetitive headings, and AI-generated filler.

## Attribution

Accurately document:

- Human decisions, supervision, and verification.
- ChatGPT Web for design and development coordination.
- Codex Agent for engineering implementation.
- GPT image generation for visual assets.
- DeepSeek API for runtime interview intelligence.
- SenseVoice for local speech recognition.
- Shadcn Admin and other upstream dependencies.

Retain the MIT license declaration for project-owned code and distinguish third-party licenses and asset provenance.

## Scope

Modify documentation only.

Do not redesign the application, introduce new features, restructure working code, or initiate another development cycle.

Preserve the current README's essential content and visual identity.

Deliver a polished, concise, factually accurate README that allows judges to understand, run, evaluate, and inspect the entire project from a single entry point.

Stop after completing the editorial review and link verification.
