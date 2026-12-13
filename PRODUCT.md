# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Ordinary people in Malaysia who are not lawyers, checking an agreement (a tenancy, a job offer, a service contract) before they sign it. They read on a phone or a laptop, often in English or Malay, often with little time and some worry. A small number of admins manage accounts and saved work.

## Product Purpose

Plainsight reviews, drafts and improves agreements. It explains contract wording in plain words and points out clauses worth a closer look, each tied to the source wording, so a reader can decide what to ask about before signing. Success: a reader finishes a review knowing which clauses matter and what to do about each, without feeling overwhelmed.

## Positioning

Every finding is checked against the agreement's own wording and shown next to it, so the reader sees the evidence, not just an AI opinion.

## Operating Context

- Agreement review: upload PDF, DOCX or TXT (scanned PDFs via English and Malay OCR) or paste text; up to 10 MiB and 100,000 characters.
- Results: flagged clauses with explanations and the source wording; document chat for follow-up questions on a saved analysis; compare.
- Drafting: generate an agreement from a brief, edit sections, compare saved versions.
- Document editor: import a document, review suggested edits, export DOCX or TXT.
- History, profile, settings; admin console (users, analyses, saved agreements, private documents with titles hidden).
- Built as a UiTM Computer Science final-year project. React 18 + Vite frontend, FastAPI backend, Supabase, Gemini.

## Capabilities and Constraints

- Two themes: dark and light.
- Liquid glass (the @zakisheriff/liquid-glass library, refraction included) is on for every device; no device-class gating.
- User-facing errors never mention the server, backend, Gemini or other internals; they say what the person can do.
- Admins never see private document titles or contents.

## Brand Commitments

- Name: Plainsight. Voice: plain, calm, short sentences, everyday words.
- Palette pinned by the user (2026-12-13): #0F1F17, #1E3A2E, #3E5A3F, #6B7F67, #C7CBB8, #3D4337.
- Liquid glass is a binding material of the brand.

## Evidence on Hand

- Demo account with seeded analyses; no real testimonials, customer names or usage figures. Do not invent any.

## Product Principles

1. One task per screen; show less at once and reveal detail on request.
2. Plain words before legal words; the original wording is always one step away.
3. Evidence beside every claim.
4. Calm under worry: nothing shouts unless it needs action.

## Accessibility & Inclusion

WCAG 2.2 AA: contrast, full keyboard use, visible focus, reduced-motion respected, 200% text zoom.
