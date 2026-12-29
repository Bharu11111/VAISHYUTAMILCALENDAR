# Source Provenance, Verification & Commercial Licensing Governance

## 1. Authoritative Primary Sources
1. ***Vākyakaraṇa* with Sundararāja's *Laghuprakāśikā*** (ed. T. S. Kuppanna Sastry [1900–1982] & K. V. Sarma [1919–2005], Kuppuswami Sastri Research Institute, Madras, **1962**, `xxxii, 302 pp.`):
   - **Chapter 1:** *Sūrya* (12-Rāśi lengths, *Manda*, *Bhujāntara*), *Candra* (`1600984 / 12372 / 3031 / 248`), Mean *Rāhu/Ketu*, *Deśāntara*.
   - **Chapters 2–3:** Five star-planets (*Kuja, Budha, Guru, Śukra, Śani*).
   - **Chapter 4:** *Triprasna*, *Palabhā*, *Carāntara* sunrise/sunset.
   - **Appendices I–II:** **Vararuci's 248 *Candravākyāni*** (original Tamil set beginning *Gīrṇaḥ śreyaḥ*, NOT Mādhava's 1403 CE Kerala *Veṇvāroha* set!).
   - **Appendix III (pp. 135–249):** ***Kujādi-pañcagraha-mahāvākyāni*** — Kuja (`570`), Budha (`528`), Guru (`231`), Śukra (`195`), Śani (`551`) = `2,075` entries.
2. **Robert Sewell & S. B. Dikshit, *The Indian Calendar* (1896):** 100% public domain reference for Julian/Gregorian ↔ Kali *Ahargaṇa* conversion cross-checks.
3. **K. Chandra Hari, *"Vākyakaraṇa — A Study"*, *IJHS* Vol. 36 (3–4), pp. 127–149 (2001):** Scholarly algorithmic reference.
4. **Living Tamil Printed Vakya Almanacs (Verification Benchmarks ONLY):** *Pambu Panchangam (Asal No. 28, Manonmani Vilasam Press)*, *Srirangam Kovil Vakya Panchangam*, *Arcot Suddha Vakya Panchangam*, and *Nithra Tamil Calendar* (Chennai captures).

## 2. Commercial Copyright & Clean-Room Rules
- **Public Domain (Permitted):** The 1282 CE *Vākyakaraṇa* text, 4th–7th c. CE Vararuci 248 *Candravākyas*, c. 1500 CE *Laghuprakāśikā*, and all mathematical equations, historical astronomical constants, and decoded numerical values.
- **Protected Prose (DO NOT COPY):** Under the Indian Copyright Act 1957 (Sec. 22, 60 years post-mortem), K. V. Sarma's 2005 passing keeps KSRI's 1962 English introduction and commentary prose under copyright until **2065**. Printed modern almanacs (Pambu / Srirangam / Arcot / Nithra) are proprietary publications; **never copy their text, artwork, or unlicensed PDFs**.

## 3. Mandatory Five-Field Entry Provenance
Every table file AND every individual numerical entry must carry:
1. `sourceReference` — Exact treatise / work title.
2. `edition` — Publisher, editors, year.
3. `pageNumber` — Exact page, appendix, and row/verse reference.
4. `verificationStatus` — One of:
   - `PENDING_VERIFICATION` (not yet transcribed — blocks execution)
   - `TRANSCRIBED_UNVERIFIED` (initial entry — blocks production use)
   - `CHECKSUM_VERIFIED` (passed mathematical invariants, awaiting second reviewer)
   - `INDEPENDENTLY_CONFIRMED` (passed checksums + independent second transcription confirmation — eligible for Phase B/C)
5. `independentTranscriptionConfirmation` — Structured record containing `confirmed`, `primaryTranscriber`, `independentVerifier`, `verifiedAtUtc`, `checksumPassed`, and `notes`.

## 4. Mandatory Mathematical Checksums (Enforced in Phase B)
- **248 *Chandravākyas*:** Symmetry invariant `V[n] + V[248 - n] == V[248]` (for all `1 <= n <= 247`, modulo 360°) where `V[248] = 0r 27° 44'`.
- ***Sūryavākya* 12 *Rāśis*:** Total duration sum of all 12 solar months equals the exact *Vākyakaraṇa* sidereal solar year (`365d 15n 31v 15p`).
- ***Grahavākyas*:** Exact entry count (`570 / 528 / 231 / 195 / 551`) and synodic cycle closure invariants; `Ketu == (Rahu + 180°) mod 360°`.
