# Open Questions for Owner Review

This document lists unresolved TODOs and decisions requiring owner input before launch. No legal text has been invented here.

## 1. Legal TODOs and Review Questions

Found TODO comments:
- `src/pages/PrivacyPolicy.tsx:4`: `/* TODO: Legal text must be reviewed by the owner before launch. */`
- `src/pages/TermsOfService.tsx:4`: `/* TODO: Legal text must be reviewed by the owner before launch. */`

### Questions for `src/pages/PrivacyPolicy.tsx`
1. **Legal Operator Identity:** Who is the legal owner or entity ("we") behind Campus Compass for privacy inquiries?
2. **Contact Email (`src/pages/PrivacyPolicy.tsx:7`, `vite.config.ts:8`):** Is `VITE_CONTACT_EMAIL` configured to a live, monitored inbox (currently falling back to `support@campuscompass.app`)?
3. **Last Updated Date (`src/pages/PrivacyPolicy.tsx:11`):** Should `Last updated: November 24, 2026` be updated to the launch date?
4. **Gemini API Data Processing Claims (`src/pages/PrivacyPolicy.tsx:83`):** Line 83 states: `"The provider does not use your requests to train public models."` Does your provisioned Google Gemini API billing tier/plan contractually guarantee zero model training on prompts, or should this wording be revised to match your exact API tier?
5. **Hosting Provider & Access Logs (`src/pages/PrivacyPolicy.tsx:74`):** Should the hosting provider (Vercel) and its IP/log retention window be named explicitly, and do regional privacy regulations (for example DPDP, GDPR, or CCPA) require specific user-rights disclosures or age requirements?
6. **Stored Data Scope (`src/pages/PrivacyPolicy.tsx:52-57, 94-98`):** Section 3 lists tasks, protein tracker, expense tracker, and assistant settings. Should UI theme preference (`campus_compass_theme_v1`) also be listed, and should Section 7 reflect that JSON backups now also export and restore assistant settings and theme?

### Questions for `src/pages/TermsOfService.tsx`
1. **Governing Law and Liability:** `TermsOfService.tsx` currently includes an "As Is" disclaimer (`lines 40-45`) and health/financial disclaimer (`lines 49-54`), but does not specify governing law, dispute jurisdiction, minimum age requirement, or limitation of liability cap. What jurisdiction and liability terms should be reviewed/added by counsel?
2. **Contact Email and Effective Date (`src/pages/TermsOfService.tsx:7, 11`):** Confirm the final `VITE_CONTACT_EMAIL` and `Last updated` date for launch.
3. **Acceptable Use (`src/pages/TermsOfService.tsx:58-63`):** Confirm whether any explicit limits (such as the 30 requests/minute IP limit and 1,000-character transcript cap in `api/parse.ts:18-19`) or termination/blocking rights need to be stated.

---

## 2. Product and Technical Decisions to Review

1. **Example Data Settings Snapshot (`src/app/dataManagement.ts`):** Currently, `loadExampleAppData` snapshots any existing `ProteinSettings` and `ExpenseSettings` and `removeExampleAppData` restores that snapshot (or clears temporary example settings keys if none existed previously). What if a user loads example data and then explicitly edits `ProteinSettings` or `ExpenseSettings` before removing example data: should removing example data still revert to the pre-example snapshot, or preserve settings edited while example data was active?
2. **Maximum Protein Entry Limit (`src/features/protein/logic/proteinLogic.ts:4`):** `MAX_PROTEIN_ENTRY_GRAMS` is shared as `500` across `ProteinCard` and `dataBackup.ts` (matching `intentValidation.ts:253` and `proteinLogic.ts:89`). Confirm `500g` per single entry is the desired ceiling.
3. **Orphaned Legacy Components:** Several older Tailwind components (`AppHeader.tsx`, `BottomNav.tsx`, `Card.tsx`, `Chip.tsx`, `ProgressBar.tsx`, `ProgressRing.tsx`, `Badge.tsx`, `Button.tsx`, `EmptyState.tsx`, `IconButton.tsx`, `ExpenseList.tsx`, `ProteinEntryList.tsx`, `ProteinQuickAdd.tsx`) are unreferenced by `App.tsx`. Should they be removed in a dedicated cleanup PR?
4. **ESLint Setup:** ESLint and its React/TypeScript plugins are not installed in `package.json`, and adding dependencies was excluded for this batch. Should ESLint (`eslint`, `@eslint/js`, `typescript-eslint`, `eslint-plugin-react-hooks`) be added in a separate tooling PR?
5. **Gemini Model Default (`api/parse.ts:160`, `.env.example:2`):** Confirm `gemini-3.8-flash` is the intended default model identifier for production deployments when `GEMINI_MODEL` is unset.
