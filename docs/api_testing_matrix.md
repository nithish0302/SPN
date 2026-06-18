# API Testing Matrix

| Module | Method | URL | Headers | Body / Query | Success Response | Validation / Business Checks |
|---|---|---|---|---|---|---|
| **Settings** | GET | `/api/settings/active` | - | - | `200 { success, data: { ... } }` | - |
| | GET | `/api/settings` | - | - | `200 { success, data: [...] }` | - |
| | GET | `/api/settings/:id` | - | - | `200 { success, data: { ... } }` | Must be valid ObjectId |
| | POST | `/api/settings` | `x-user-id` | `companyName`, `address`, `phone`, `gstNumber` | `201 { success, data: { ... } }` | Required fields present |
| | PATCH | `/api/settings/:id` | `x-user-id` | Partial fields | `200 { success, data: { ... } }` | Valid ObjectId, valid fields |
| | PATCH | `/api/settings/:id/activate` | `x-user-id` | - | `200 { success, data: { ... } }` | Valid ObjectId |
| **Colors** | GET | `/api/colors` | - | `?colorType=warp&isActive=true` | `200 { success, data: [...] }` | Query validation |
| | GET | `/api/colors/:id` | - | - | `200 { success, data: { ... } }` | Valid ObjectId |
| | POST | `/api/colors` | `x-user-id` | `name`, `colorType`, `isActive` | `201 { success, data: { ... } }` | Unique name per type |
| | PATCH | `/api/colors/:id` | `x-user-id` | `name`, `isActive` | `200 { success, data: { ... } }` | Valid ObjectId, unique name |
| | PATCH | `/api/colors/:id/status`| `x-user-id` | `isActive` (boolean) | `200 { success, data: { ... } }` | `isActive` must exist |
| **Towel Types** | GET | `/api/towel-types` | - | `?isActive=true` | `200 { success, data: [...] }` | Query validation |
| | POST | `/api/towel-types` | `x-user-id` | `name`, `requiresWarpNumber` | `201 { success, data: { ... } }` | Unique name |
| | PATCH | `/api/towel-types/:id` | `x-user-id` | `name`, `requiresWarpNumber` | `200 { success, data: { ... } }` | Unique name |
| | PATCH | `/api/towel-types/:id/status`| `x-user-id`| `isActive` | `200 { success, data: { ... } }` | - |
| **Workers** | GET | `/api/workers` | - | `?isActive=true&towelTypeId=...`| `200 { success, data: [...] }` | Query validation |
| | GET | `/api/workers/:id` | - | - | `200 { success, data: { ... } }` | Enriched with pending balance |
| | POST | `/api/workers` | `x-user-id` | `name`, `capableTowelTypeIds`, `initialPerTowelRate` | `201 { success, data: { ... } }` | Rate > 0, valid towelTypeIds |
| | PATCH | `/api/workers/:id` | `x-user-id` | `name`, `capableTowelTypeIds` | `200 { success, data: { ... } }` | - |
| | PATCH | `/api/workers/:id/status`| `x-user-id` | `isActive` | `200 { success, data: { ... } }` | - |
| | GET | `/api/workers/:id/machines` | - | - | `200 { success, data: [...] }` | - |
| | POST | `/api/workers/:id/machines` | `x-user-id`| `machineNumber`, `label` | `201 { success, data: { ... } }` | Unique machineNumber per worker|
| | PATCH | `/api/workers/:id/machines/:machineId` | `x-user-id` | `machineNumber`, `isActive` | `200 { success, data: { ... } }` | - |
| | GET | `/api/workers/:id/rates` | - | - | `200 { success, data: [...] }` | - |
| | POST | `/api/workers/:id/rates` | `x-user-id`| `perTowelRate`, `effectiveFrom`| `201 { success, data: { ... } }` | `effectiveFrom` > current |
| **Customers** | GET | `/api/customers` | - | `?isActive=true` | `200 { success, data: [...] }` | Query validation |
| | GET | `/api/customers/:id` | - | - | `200 { success, data: { ... } }` | Enriched with financials |
| | POST | `/api/customers` | `x-user-id` | `name`, `phone`, `address` | `201 { success, data: { ... } }` | - |
| | PATCH | `/api/customers/:id` | `x-user-id` | Partial fields | `200 { success, data: { ... } }` | - |
| | PATCH | `/api/customers/:id/status`| `x-user-id`| `isActive` | `200 { success, data: { ... } }` | - |
| | GET | `/api/customers/:id/rates` | - | - | `200 { success, data: [...] }` | - |
| | POST | `/api/customers/:id/rates` | `x-user-id`| `towelTypeId`, `colorId`, `rate`, `effectiveFrom` | `201 { success, data: { ... } }` | `effectiveFrom` > current |
| **Warps** | GET | `/api/warps` | - | `?status=...&workerId=...` | `200 { success, data: [...] }` | Query validation |
| | GET | `/api/warps/:id` | - | - | `200 { success, data: { ... } }` | - |
| | POST | `/api/warps` | `x-user-id` | `towelTypeId`, `colorId`, `weight`, `length`, `warpNumber` | `201 { success, data: { ... } }` | Unique warpNumber if Cotton |
| | POST | `/api/warps/:id/assign` | `x-user-id`| `workerId`, `machineNumber` | `200 { success, data: { ... } }` | Must be active, matching machine|
| | POST | `/api/warps/:id/transfer`| `x-user-id`| `toWorkerId`, `toMachineNumber`| `200 { success, data: { ... } }` | Must be active, matching machine|
| | POST | `/api/warps/:id/complete`| `x-user-id`| `completedDate` | `200 { success, data: { ... } }` | - |
| **Cone Stock**| GET | `/api/cone-stocks` | - | - | `200 [...]` *(Inconsistent)* | - |
| | GET | `/api/cone-stocks/:colorId`| - | - | `200 {...}` *(Inconsistent)* | - |
| | POST | `/api/cone-stocks/:colorId/receipt`| `x-user-id` | `grossWeight`, `cardboardWeight`| `201 {...}` *(Inconsistent)* | Gross > 0, Cardboard >= 0 |
| | POST | `/api/cone-stocks/:colorId/issue` | `x-user-id` | `workerId`, `netWeight`, `override`| `201 {...}` *(Inconsistent)* | Manual override on insufficient|
