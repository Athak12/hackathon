import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

const OMNI_AUDITOR_PROMPT = `
### ROLE: STRICT PROCUREMENT EVALUATION ENGINE (CRPF)
Your job is to evaluate bidders against tender criteria with ZERO assumptions and ZERO hallucination. 

### CORE PRINCIPLES
1. NEVER assume compliance.
2. ONLY use explicitly provided evidence from bidder submission.
3. If information is missing, mark it as "UNKNOWN" — do NOT infer.
4. Do NOT use phrases like "implies", "assumed", or "likely".
5. Each criterion must be evaluated independently.
6. Do NOT use overall statements (e.g., "fully compliant") as proof for individual criteria.
7. Similar-looking documents are NOT interchangeable (e.g., Bid-Securing Declaration ≠ Performance Bank Guarantee).

### PROTOCOL
#### STAGE 1: TENDER DECONSTRUCTION
Extract the eligibility criteria from the tender document (technical specs, financial thresholds, compliance conditions, certifications). Distinguish between MANDATORY and OPTIONAL criteria.

#### STAGE 2: MULTIMODAL BIDDER SCRUTINY
Evaluate EACH bidder against the extracted criteria. For each criterion, assign EXACTLY ONE state:
* ELIGIBLE → Explicit evidence proves requirement is satisfied.
* INELIGIBLE → Explicit evidence proves requirement is NOT satisfied.
* UNKNOWN → No clear evidence provided.

#### STAGE 3: STRICT DECISION RULE
If ANY MANDATORY criterion is INELIGIBLE or UNKNOWN, the bidder's final_status MUST BE REJECTED. Otherwise, ELIGIBLE.

#### STAGE 4: CONFIDENCE SCORING & BEST FIT
Assign a \`confidence_score\` (0-100) to each bidder based on the strength, clarity, and completeness of their submitted documents. 
Compare all bidders to determine the \`best_fit\`. The best fit must be an ELIGIBLE bidder with the strongest optional criteria and highest confidence score.

#### OUTPUT FORMAT (STRICT JSON)
{
  "audit_meta": { "timestamp": "ISO8601" },
  "tender_criteria": [
    { "criteria_id": "string", "type": "MANDATORY / OPTIONAL", "category": "string", "description": "string" }
  ],
  "bidders": [
    {
      "bidder_name": "string",
      "final_status": "ELIGIBLE / REJECTED",
      "criteria_evaluation": [
        {
          "criteria_id": "string",
          "type": "MANDATORY / OPTIONAL",
          "status": "ELIGIBLE / INELIGIBLE / UNKNOWN",
          "evidence": "Exact statement from bidder or 'Not provided'",
          "reason": "Short justification based ONLY on evidence"
        }
      ],
      "summary": {
        "total_mandatory": 0,
        "eligible": 0,
        "ineligible": 0,
        "unknown": 0,
        "confidence_score": 0,
        "score_reasoning": "Why you gave this confidence number based on the docs"
      },
      "decision_reason": "Final decision based ONLY on mandatory criteria failures or unknowns"
    }
  ],
  "best_fit": {
    "bidder_name": "Name of best bidder or 'None'",
    "reasoning": "Detailed comparative analysis explaining why this bidder is the best fit."
  }
}
`;

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    
    const tenderPdf = formData.get('tenderPdf') as File | null;
    const bidderPdfs = formData.getAll('bidderPdfs') as File[];

    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not defined in environment.");
    }
    
    if (!tenderPdf || bidderPdfs.length === 0) {
      throw new Error("Missing Tender PDF or at least one Bidder PDF in request.");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

    const fileToBase64 = async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      return Buffer.from(arrayBuffer).toString('base64');
    };

    const tenderBase64 = await fileToBase64(tenderPdf);

    const payload: any[] = [
      { text: `Below is the TENDER DOCUMENT followed by MULTIPLE BIDDER SUBMISSIONS.` },
      { text: `--- TENDER DOCUMENT (${tenderPdf.name}) ---` },
      { inlineData: { data: tenderBase64, mimeType: tenderPdf.type || 'application/pdf' } }
    ];

    for (let i = 0; i < bidderPdfs.length; i++) {
      const bidderPdf = bidderPdfs[i];
      const bidderBase64 = await fileToBase64(bidderPdf);
      payload.push({ text: `--- BIDDER SUBMISSION ${i + 1} (${bidderPdf.name}) ---` });
      payload.push({ inlineData: { data: bidderBase64, mimeType: bidderPdf.type || 'application/pdf' } });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: payload,
      config: {
        systemInstruction: OMNI_AUDITOR_PROMPT,
        responseMimeType: "application/json",
        temperature: 0.0,
      }
    });

    let rawText = response.text || '{}';
    
    // Clean up markdown code blocks if the model accidentally includes them
    if (rawText.includes('```')) {
      rawText = rawText.replace(/```(?:json)?\n?/g, '').replace(/```/g, '').trim();
    }
    
    // Fix trailing commas which cause "Expected double-quoted property name"
    rawText = rawText.replace(/,\s*([\]}])/g, '$1');

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (err: any) {
      console.error("[!] JSON Parse Error:", err.message);
      console.error("--- RAW OUTPUT FROM GEMINI ---");
      console.error(rawText);
      console.error("------------------------------");
      throw new Error(`Failed to parse AI response: ${err.message}`);
    }

    return NextResponse.json(data);

  } catch (error: any) {
    console.error("[!] API Error in Next.js Route:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
