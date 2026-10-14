# Reference engine (test oracle)

`ErosIQ_reference_engine.py` is a **byte-identical copy** of
`../../../important documents/ErosIQ_reference_engine.py` (sha256
`5d558b444256dc8112efb4cc17e8bd35991bea874f5987265865d8d1c09300cb`). Never edit it here; if the
original changes, copy it again and update the hash.

It is the oracle for `packages/engine` (architecture: "Verification against the Python reference").
The golden-vector generator and parity tests arrive in Milestone 2.

Known gaps between this file and Mathematical Architecture v4, logged in `docs/decisions.md` (D-003):
it describes itself as "simplified" and omits the constraint layer, band display rule, confidence and
quality grades, guardrail and coverage floors, and uses `DEFF = 1.5` where v4 sets κ = 1.25.
