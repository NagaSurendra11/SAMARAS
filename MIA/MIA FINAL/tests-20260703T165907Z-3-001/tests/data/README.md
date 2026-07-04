# Test Data Management

This folder contains all test data for the MIA Form automation tests in JSON format.

## Folder Structure

```
tests/
├── data/
│   ├── README.md (this file)
│   ├── eent.json
│   ├── pulmonary.json
│   ├── cardiovascular.json
│   ├── gastrointestinal.json
│   ├── endocrine.json
│   ├── hepatic.json
│   ├── musculoskeletal.json
│   ├── neurological.json
│   ├── hematologic.json
│   ├── immunologic.json
│   ├── allergy.json
│   ├── dermatologic.json
│   ├── infectious.json
│   └── genitourinary.json
├── sanity/
│   └── dynamicFlow_Yes_No.spec.js
└── ...
```

## JSON Data Format

Each JSON file follows this structure:

```json
{
  "section": "Section Name",
  "cases": [
    {
      "caseNum": 1,
      "name": "Condition Name",
      "conditionLabel": "Condition Label",
      "scopeAttr": "data-scope-attribute",
      "onset": { "month": "May", "day": "30", "year": "2016" },
      "med1": { "search": "medication name", "select": "medication name" },
      "startDate": { "month": "June", "day": "1", "year": "2016" },
      "doseUnit": "mg",
      "dose": "500",
      "route": "Oral",
      "frequency": "Twice a day",
      "med2": { "search": "medication 2", "select": "medication 2" },
      "med3": { "search": "medication 3", "select": "medication 3" },
      "observeBelow": "Next Condition Name"
    }
  ]
}
```

## How to Update Test Data

### 1. **Add/Update Cases**

Edit the corresponding JSON file (e.g., `pulmonary.json`):

```json
{
  "section": "Pulmonary/Respiratory",
  "cases": [
    {
      "caseNum": 1,
      "name": "Asthma",
      "conditionLabel": "Asthma",
      ...
    },
    {
      "caseNum": 2,
      "name": "Bronchitis",
      "conditionLabel": "Bronchitis",
      ...
    }
  ]
}
```

### 2. **Medication Fields**

```json
"med1": { 
  "search": "what you type in the search box",
  "select": "what you select from the dropdown"
}
```

### 3. **Date Fields**

```json
"onset": { "month": "May", "day": "30", "year": "2016" },
"startDate": { "month": "June", "day": "1", "year": "2016" }
```

### 4. **Dose Configuration**

For standard dose units (mg, mcg):
```json
"doseUnit": "mg",
"dose": "500",
"route": "Oral"
```

For custom dose units:
```json
"doseUnit": "Other",
"doseUnitOther": "mcg/actuation",
"dose": "17",
"route": "Other",
"routeOther": "inhl"
```

## How the Test Loads Data

1. **At test startup**, the data loader reads all JSON files
2. **Automatically maps** to test variables:
   - `pulmonary.json` → `PULMONARY_CASES`
   - `cardiovascular.json` → `CARDIO_CASES`
   - etc.
3. **Test runs** using the loaded data

## Advantages

✅ **Easy to update** — Edit JSON, no code changes  
✅ **Version control** — Track data changes in git  
✅ **Reusable** — Share data across projects  
✅ **Multiple datasets** — Create variants (dev, prod, etc.)  
✅ **Better organization** — Data separate from test logic  

## Converting from Text to JSON

From your Google Drive text files:

```
2.Pulmonary/Respiratory:
1.Asthma
1. Are you currently taking any medications? → YES
Medication Details
Name of Medications – tiotropium bromide
Start Date – Feb / 14 / 2024
Dose Unit – mcg
Dose – 18
Route – Other (inhl)
Frequency – Twice a day
```

Convert to JSON:

```json
{
  "caseNum": 1,
  "name": "Asthma",
  "conditionLabel": "Asthma",
  "med1": { "search": "tiotropium bromide", "select": "tiotropium bromide" },
  "startDate": { "month": "Feb", "day": "14", "year": "2024" },
  "doseUnit": "Other",
  "doseUnitOther": "mcg",
  "dose": "18",
  "route": "Other",
  "routeOther": "inhl",
  "frequency": "Twice a day"
}
```

## Next Steps

1. Download all test data from Google Drive
2. Populate each JSON file with your data
3. Run the test — it will automatically load from JSON files
4. No code changes needed to update test data!
