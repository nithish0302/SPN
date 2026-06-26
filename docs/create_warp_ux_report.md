# Create Warp UX Refactor Report

## Background: Why Invoice/Purchase No. Was Originally Used
The original implementation modeled the `Create Warp` process as an inventory acquisition workflow—similar to purchasing raw materials. Under this mental model, the system assumed that whenever a new warp entered the system, it was bought from a vendor, necessitating an "Invoice" or "Purchase Order" number. 

However, SPN TEX's actual production workflow treats warp creation as a purely internal factory-floor operation. Warps are prepared internally and represent the start of the weaving lifecycle, not an external purchase. Thus, tracking vendor invoices at this stage was a business-rule violation.

## What Was Removed
- **Invoice / Purchase No.**: Removed entirely from the frontend form and payload.
- **Generic "Validation failed" errors**: Removed the generic error handling fallback in favor of specific field-level validation messages.

## What Was Added & Validated
To correctly align with the SPN TEX workflow, the form was restructured dynamically based on the selected `Towel Type`.

### 1. Conditional Cotton vs. Catlook Workflows
The backend's existing `requiresWarpNumber` rule on the `TowelType` model was surfaced to the frontend using reactive form states.
- **Cotton Workflow (`requiresWarpNumber === true`)**:
  - Automatically displays **Warp Number** and **Beam Number**.
  - Both fields are strictly required before submission.
- **Catlook Workflow (`requiresWarpNumber === false`)**:
  - Dynamically hides the **Warp Number** and **Beam Number** fields entirely.

### 2. Mandatory Production Fields
- **Target Towels**: Added as a required field with strict validation (`min: 1`, "Target Towels must be greater than 0"). This ensures accurate percentage-based progress tracking.
- **Weight & Length**: Upgraded from a generic `totalWeight` field to specific `Weight (kg)` and `Length (meters)` fields, aligning perfectly with the backend payload expectations (`min: 0.01`).

### 3. Granular Error Messages
Validation constraints were directly mapped to specific user-facing error strings (e.g., "Towel Type is required", "Weight must be greater than 0"), vastly improving the user experience during data entry.

## Files Modified
- **`frontend/src/features/masters/WarpsPage.jsx`**:
  - Replaced the static layout with dynamic conditional rendering (`useWatch` for `towelTypeId`).
  - Added specific error messaging directly into the `react-hook-form` `register` constraints.
  - Aligned the `api.post('/warps')` payload keys with the backend `validateCreateWarp` schema requirements (`targetTowels`, `weight`, `length`, `warpNumber`, `beamNumber`).
