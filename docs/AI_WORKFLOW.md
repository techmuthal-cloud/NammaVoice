# Complaint intelligence

Normalize script-safe whitespace and classify into a controlled category such as pothole, waste, drainage, streetlight, water or unknown. Extract description, landmarks and observed timing with provenance from the transcript. Validate provider JSON with Zod and reject invented details. When a required field is missing, ask one localized clarification and accept the user's edit as authoritative.

The keyless path applies Kannada, English and Hindi keyword rules and leaves uncertain categories for confirmation. Identify the processing mode in the review UI. For duplicate candidates, rank nearby reports with compatible category and recency using PostGIS. Keep the candidate advisory until reviewed. Resolve authorities using verified jurisdiction and available submission modes, otherwise route to internal tracking.
