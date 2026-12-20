# Product Specification — ChopMoney

A practical Ghanaian household budgeting and chop-money manager helping couples and extended families track weekly market/food budgets, trotro transport, utility bills (ECG/GWCL/LPG), family contributions, and savings goals without exposing household finances across households or beyond what the owner permits.

## Roles
- `household_owner`: Creates household, sets weekly budget, manages member permissions, records income/contributions, bills, expenses, savings goals.
- `household_member`: Sees only modules explicitly permitted by the household owner (e.g., food spending & market list).
- `platform_admin`: Maintains non-private system categories and support settings.
