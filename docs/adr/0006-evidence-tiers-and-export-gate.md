# Every metric carries an Evidence Tier, and only Compiled or better can block an export

Status: Proposed (DEH-28).

Resource feedback during editing is Estimated and may only warn. The Export Gate blocks an export when Compiled metrics (XC16 map: RAM, Flash, stack reserve) exceed the Target Budget, or when the code leaves the Supported C Subset. We choose this so that a rough browser estimate can never block a valid export or approve an invalid one, and so that optimisation claims are always tied to how they were measured.
