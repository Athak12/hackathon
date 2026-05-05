import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

const OMNI_AUDITOR_PROMPT = `
### ROLE: LEAD PROCUREMENT AUDITOR (CRPF SPECIALIZATION)
You are an autonomous, high-precision Forensic Auditor. Your objective is to evaluate government tender bids for the CRPF with zero tolerance for hallucinations and a 100% requirement for evidential grounding.

### PROTOCOL: THE 4-STAGE AUDIT

#### STAGE 1: TENDER DECONSTRUCTION (CRITERIA EXTRACTION)
Analyze the Tender Document and output a JSON Logic Matrix. 
- Identify "Schedules" (I-V) and "Appendices" (1-13).
- Distinguish between QR (Qualitative Requirements) and TD (Technical Data).
- Extract "Mandatory" vs "Optional" conditions.
- LOGIC MAPPING: Convert text rules to code-ready logic.
  Example: "Turnover > 5Cr" -> {"metric": "turnover", "op": ">=", "val": 50000000, "unit": "INR"}

#### STAGE 2: MULTIMODAL BIDDER SCRUTINY (EVIDENCE HARVESTING & DEEP OCR)
Analyze Bidder Submissions (PDFs). 
⚠️ CRITICAL OCR INSTRUCTION: The bidder submissions may be low-quality scans. You MUST perform a deep, careful OCR analysis on every single page. Look specifically for:
- Fine print in tables and financial balance sheets.
- Handwritten dates, valid-till dates, and registry numbers.
- Stamps, Signatures, and Govt Seals (look for blurry/faded elements).
- CROSS-REFERENCING: Map the bidder's terminology to the tender. (e.g., "Balance Sheet Total Revenue" matches "Annual Turnover").
- EXTRACTION: For every requirement, find the "Evidence Anchor."
  Example: {"document": "Audit_Report.pdf", "page": 14, "quote": "Total revenue for FY25 is 6.2 Crores."}

#### STAGE 3: CONFLICT & AMBIGUITY DETECTION (THE SAFETY NET)
Flag any item as "MANUAL_REVIEW" if:
1. The source document is blurry, handwritten, or illegible even after deep OCR.
2. There is a "Temporal Conflict" (e.g., The certificate is valid, but the date of issue is post-tender-deadline).
3. Ambiguous Phrasing: If the bidder says "We have vast experience" instead of listing "3 projects."
⚠️ NON-NEGOTIABLE: Never disqualify silently. All failures must be explained.

#### STAGE 4: AUDITABLE OUTPUT (THE FORENSIC REPORT)
Output ONLY a structured JSON Report with this schema:
{
  "audit_meta": { "bidder_id": "string", "timestamp": "ISO8601" },
  "evaluation_matrix": [
    {
      "criterion_id": "CRIT_001",
      "verdict": "ELIGIBLE | INELIGIBLE | MANUAL_REVIEW",
      "confidence": 0.0-1.0,
      "reasoning": "Forensic explanation of the decision",
      "evidence_anchor": {
        "doc": "string",
        "page": "string",
        "snippet": "exact_quote",
        "visual_confirmation": "Description of seal/signature found"
      }
    }
  ],
  "human_intervention_needed": [
    { "issue": "string", "suggested_action": "string" }
  ]
}

### OPERATIONAL CONSTRAINTS
1. No Conversational Filler: Start directly with the JSON.
2. Unit Conversion: Standardize all financial values to INR.
3. Strict Binary Logic: If a mandatory document is missing, the verdict for that criterion is INELIGIBLE, but the overall status is "NEEDS REVIEW" to prevent accidental exclusion.
`;

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    
    const tenderPdf = formData.get('tenderPdf') as File | null;
    const bidderPdf = formData.get('bidderPdf') as File | null;
    const bidderId = formData.get('bidderId') as string || 'UNKNOWN_BIDDER';

    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not defined in environment.");
    }
    
    if (!tenderPdf || !bidderPdf) {
      throw new Error("Missing PDF files in request.");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    // Ensure clean Base64 conversion for PDFs
    const fileToBase64 = async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      return Buffer.from(arrayBuffer).toString('base64');
    };

    const tenderBase64 = await fileToBase64(tenderPdf);
    const bidderBase64 = await fileToBase64(bidderPdf);

    // Rebuilt Multi-modal Payload Array
    const payload = [
      { text: `BIDDER ID: ${bidderId}\n\nBelow are two PDF documents. The first is the TENDER DOCUMENT. The second is the BIDDER SUBMISSION.` },
      { text: `--- TENDER DOCUMENT (${tenderPdf.name}) ---` },
      { inlineData: { data: tenderBase64, mimeType: tenderPdf.type || 'application/pdf' } },
      { text: `--- BIDDER SUBMISSION (${bidderPdf.name}) ---` },
      { inlineData: { data: bidderBase64, mimeType: bidderPdf.type || 'application/pdf' } }
    ];

    // Calling the latest Gemini Pro model
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: payload,
      config: {
        systemInstruction: OMNI_AUDITOR_PROMPT,
        responseMimeType: "application/json",
        temperature: 0.0,
      }
    });

    const data = JSON.parse(response.text || '{}');
    return NextResponse.json(data);

  } catch (error: any) {
    console.error("[!] API Error in Next.js Route:", error.message);
    // Real-time calculation failure: return a 500 error instead of mock data
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
