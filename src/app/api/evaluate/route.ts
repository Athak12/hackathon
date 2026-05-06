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
8. If GST Validation details are provided in the prompt for a bidder, you MUST ensure that their GSTIN is listed as "Active". If it is "Inactive" or "Invalid" or if there's an error, mark any GST-related or registration-related criteria as INELIGIBLE.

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

async function extractGstin(ai: GoogleGenAI, bidderBase64: string, mimeType: string): Promise<string | null> {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: 'Extract the 15-character GSTIN (Goods and Services Tax Identification Number) from this document. If you find one, return ONLY the 15-character alphanumeric string without any other text. If you cannot find any GSTIN, return "NONE".' },
        { inlineData: { data: bidderBase64, mimeType } }
      ],
      config: { temperature: 0.0 }
    });
    const text = response.text?.trim() || 'NONE';
    if (text === 'NONE' || text.length < 15) return null;
    return text.replace(/[^A-Za-z0-9]/g, ''); // Ensure only alphanumeric
  } catch (err) {
    console.error("Error extracting GSTIN:", err);
    return null;
  }
}

async function verifyGst(ai: GoogleGenAI, gstin: string): Promise<any> {
  const maxRetries = 3;
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`[GST] Verifying GSTIN ${gstin} (Attempt ${attempt})`);
      const captchaRes = await fetch('http://127.0.0.1:5000/api/v1/getCaptcha');
      if (!captchaRes.ok) throw new Error("Failed to get captcha");
      const captchaData = await captchaRes.json();
      
      const sessionId = captchaData.sessionId;
      const base64Image = captchaData.image.replace('data:image/png;base64,', '');

      // Solve Captcha with Gemini
      const solveRes = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          { text: 'Read the characters in this CAPTCHA image. Return ONLY the characters as a plain string, with no other text, spaces, or formatting.' },
          { inlineData: { data: base64Image, mimeType: 'image/png' } }
        ],
        config: { temperature: 0.0 }
      });
      
      let captchaText = solveRes.text?.trim() || '';
      console.log(`[GST] Solved CAPTCHA as: ${captchaText}`);

      const gstRes = await fetch('http://127.0.0.1:5000/api/v1/getGSTDetails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId, GSTIN: gstin, captcha: captchaText })
      });
      const gstDetails = await gstRes.json();

      // If it says invalid captcha or something, we retry. 
      if (gstDetails.error && gstDetails.error.toLowerCase().includes('captcha')) {
        console.log("[GST] Captcha was incorrect, retrying...");
        continue;
      }
      
      return gstDetails;
    } catch (err) {
      console.error(`[GST] Error verifying GSTIN:`, err);
    }
  }
  return { error: "Failed to verify GST after retries." };
}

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
      const mimeType = bidderPdf.type || 'application/pdf';
      
      payload.push({ text: `--- BIDDER SUBMISSION ${i + 1} (${bidderPdf.name}) ---` });
      
      // Attempt GST Extraction
      const gstin = await extractGstin(ai, bidderBase64, mimeType);
      if (gstin) {
         console.log(`[Bidder ${i+1}] Extracted GSTIN: ${gstin}`);
         const gstResult = await verifyGst(ai, gstin);
         payload.push({ text: `[GST VALIDATION DATA FOR BIDDER ${i + 1}]\nExtracted GSTIN: ${gstin}\nValidation API Response: ${JSON.stringify(gstResult, null, 2)}\n(Use this to verify if their GST is valid and active. Note that if the result contains an error or if the status is not 'Active', you should reject their GST compliance.)`});
      } else {
         payload.push({ text: `[GST VALIDATION DATA FOR BIDDER ${i + 1}]\nNo GSTIN could be extracted from their submission.`});
      }
      
      payload.push({ inlineData: { data: bidderBase64, mimeType } });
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
