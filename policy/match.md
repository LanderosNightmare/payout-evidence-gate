# Match | Independent statement
Require a bijection between cash events and bank rows by reference, direction, amount and currency. Both feeds may retry an exact event. Deduplicate before aggregation. A reused reference with different contents invalidates the result. Missing or extra rows are unresolved even if two differences cancel each other out. Require the closing balance to reconcile.

Coteja cada referencia con el estado de cuenta. Si dos faltantes se compensan, el saldo puede cuadrar aun cuando faltan comprobantes.
