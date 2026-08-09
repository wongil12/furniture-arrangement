# TF-10 test catalog gap handoff

- From: TF-02 / Backend Developer
- To: TF-10 contract owner and Reviewer
- Date: 2026-08-09

The approved `TEST_CONTRACT.md` defines and assigns GEO-V1-01~19, HASH-01~04,
VER-01~10, and MIG-01~11. TF-02 uses only those approved identifiers.

The implementation map names future publication and transaction families, but
the approved test contract does not yet define exact `PUB-*` or `TX-*` case IDs.
TF-02 therefore does not invent, assert, skip, or place those undefined IDs in
CI. TF-10 must approve their exact scenarios and identifiers before TF-03/04 or
TF-07 treats them as acceptance evidence.

Completion condition for this gap: approved catalog text defines each exact ID,
scenario, expected status/error/atomicity result, owning task, and required CI
gate without renumbering the existing approved GEO/HASH/VER/MIG catalog.
