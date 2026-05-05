'use client';

import React, { useState, useRef } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  XCircle, 
  FileSearch, 
  ChevronRight, 
  Clock, 
  Fingerprint,
  Crosshair,
  FileText,
  Loader2,
  Play,
  UploadCloud,
  Info
} from 'lucide-react';

const getVerdictStyles = (verdict: string) => {
  switch (verdict) {
    case 'ELIGIBLE': return { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', Icon: ShieldCheck };
    case 'MANUAL_REVIEW': return { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', Icon: AlertTriangle };
    case 'INELIGIBLE': return { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', Icon: XCircle };
    default: return { color: 'text-slate-500', bg: 'bg-slate-100', border: 'border-slate-300', Icon: FileSearch };
  }
};

export default function ForensicAuditDashboard() {
  const [auditData, setAuditData] = useState<any>(null); // Start empty
  const [selectedCriterion, setSelectedCriterion] = useState<any>(null);
  
  const [tenderPdf, setTenderPdf] = useState<File | null>(null);
  const [bidderPdf, setBidderPdf] = useState<File | null>(null);
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const tenderInputRef = useRef<HTMLInputElement>(null);
  const bidderInputRef = useRef<HTMLInputElement>(null);

  const runAudit = async () => {
    if (!tenderPdf || !bidderPdf) {
      setErrorMsg('Please upload both PDF documents before running the audit.');
      return;
    }
    
    setErrorMsg('');
    setIsLoading(true);
    setSelectedCriterion(null);
    setAuditData(null); // Clear previous results
    
    try {
      const formData = new FormData();
      formData.append('tenderPdf', tenderPdf);
      formData.append('bidderPdf', bidderPdf);
      formData.append('bidderId', 'BID_APEX_LIVE_PDF');

      const response = await fetch('/api/evaluate', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Server responded with an error');
      }

      setAuditData(result);
    } catch (error: any) {
      console.error("Audit failed", error);
      setErrorMsg(`Real-time Evaluation Failed: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const overallStatus = auditData?.evaluation_matrix?.some((c: any) => c.verdict === 'MANUAL_REVIEW') 
    ? 'NEEDS REVIEW' 
    : auditData?.evaluation_matrix?.every((c: any) => c.verdict === 'ELIGIBLE') 
      ? 'CLEAR' 
      : 'REJECTED';

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] p-6 font-sans">
      
      {/* HEADER */}
      <header className="mb-8 border-b border-[var(--border)] pb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3 text-slate-900">
            <Crosshair className="w-8 h-8 text-emerald-600" />
            CRPF FORENSIC AUDITOR
          </h1>
          <p className="text-slate-500 mt-2 flex items-center gap-4 text-sm font-medium">
            <span className="flex items-center gap-1"><Fingerprint className="w-4 h-4"/> Bidder: {auditData ? auditData.audit_meta.bidder_id : 'PENDING UPLOAD'}</span>
            <span className="flex items-center gap-1"><Clock className="w-4 h-4"/> Evaluated: {auditData ? auditData.audit_meta.timestamp.replace('T', ' ').replace('Z', ' UTC') : '--'}</span>
          </p>
        </div>
        
        <div className="text-right">
          <div className="text-xs uppercase tracking-widest text-slate-500 mb-1 font-bold">Overall Verdict</div>
          {auditData ? (
            <div className={`px-4 py-2 rounded-md font-bold text-lg inline-flex items-center gap-2 border ${
              overallStatus === 'NEEDS REVIEW' ? 'border-amber-300 text-amber-700 bg-amber-50' :
              overallStatus === 'CLEAR' ? 'border-emerald-300 text-emerald-700 bg-emerald-50' :
              'border-red-300 text-red-700 bg-red-50'
            }`}>
              {overallStatus}
            </div>
          ) : (
             <div className="px-4 py-2 rounded-md font-bold text-lg inline-flex items-center gap-2 border border-slate-300 text-slate-400 bg-slate-50">
              AWAITING SCAN
            </div>
          )}
        </div>
      </header>

      {/* LIVE MULTIMODAL PDF UPLOAD SECTION */}
      <div className="mb-8 bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-slate-400" />
          Multimodal PDF Ingestion (Gemini 2.5 Pro)
        </h2>
        
        {errorMsg && <div className="mb-4 text-red-700 bg-red-50 border border-red-200 p-3 rounded-md text-sm font-medium flex items-start gap-2"><AlertTriangle className="w-5 h-5 shrink-0" /> {errorMsg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {/* TENDER UPLOAD */}
          <div 
            onClick={() => tenderInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 bg-slate-50 rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500 transition h-32"
          >
            <input 
              type="file" 
              accept="application/pdf" 
              className="hidden" 
              ref={tenderInputRef}
              onChange={(e) => setTenderPdf(e.target.files?.[0] || null)}
            />
            {tenderPdf ? (
              <div className="text-emerald-700 flex flex-col items-center text-center">
                <FileText className="w-8 h-8 mb-2" />
                <span className="font-bold text-sm truncate w-full max-w-xs">{tenderPdf.name}</span>
                <span className="text-xs text-emerald-600/70 mt-1 font-medium">{(tenderPdf.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
            ) : (
              <div className="text-slate-500 flex flex-col items-center text-center">
                <UploadCloud className="w-8 h-8 mb-2 text-slate-400" />
                <span className="font-bold text-sm text-slate-700">Upload Tender Document (PDF)</span>
                <span className="text-xs mt-1">Click to browse or drag and drop</span>
              </div>
            )}
          </div>

          {/* BIDDER UPLOAD */}
          <div 
            onClick={() => bidderInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 bg-slate-50 rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500 transition h-32"
          >
            <input 
              type="file" 
              accept="application/pdf" 
              className="hidden" 
              ref={bidderInputRef}
              onChange={(e) => setBidderPdf(e.target.files?.[0] || null)}
            />
            {bidderPdf ? (
              <div className="text-emerald-700 flex flex-col items-center text-center">
                <FileText className="w-8 h-8 mb-2" />
                <span className="font-bold text-sm truncate w-full max-w-xs">{bidderPdf.name}</span>
                <span className="text-xs text-emerald-600/70 mt-1 font-medium">{(bidderPdf.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
            ) : (
              <div className="text-slate-500 flex flex-col items-center text-center">
                <UploadCloud className="w-8 h-8 mb-2 text-slate-400" />
                <span className="font-bold text-sm text-slate-700">Upload Bidder Submission (PDF)</span>
                <span className="text-xs mt-1">Click to browse or drag and drop</span>
              </div>
            )}
          </div>
        </div>
        <button 
          onClick={runAudit}
          disabled={isLoading || (!tenderPdf || !bidderPdf)}
          className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-bold tracking-wide transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isLoading ? (
            <><Loader2 className="w-5 h-5 animate-spin" /> RUNNING MULTIMODAL AUDIT...</>
          ) : (
            <><Play className="w-5 h-5" /> CALCULATE ELIGIBILITY IN REAL-TIME</>
          )}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LEFT COLUMN: EVALUATION MATRIX */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <h2 className="text-xl font-bold text-slate-800 mb-2 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-slate-400" />
            Evaluation Matrix
          </h2>
          
          {isLoading ? (
            <div className="h-64 flex flex-col items-center justify-center text-slate-500 border border-dashed border-[var(--border)] rounded-lg bg-[var(--card)]">
              <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mb-4" />
              <p className="font-medium">Executing deep OCR and generating real-time audit report...</p>
            </div>
          ) : !auditData ? (
             <div className="h-64 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-300 rounded-lg bg-slate-50">
              <Info className="w-10 h-10 text-slate-400 mb-4" />
              <p className="font-medium text-slate-600">No data. Upload PDFs and run the audit to calculate eligibility.</p>
            </div>
          ) : (
            <>
              {auditData.evaluation_matrix?.map((crit: any) => {
                const { color, bg, border, Icon } = getVerdictStyles(crit.verdict);
                const isSelected = selectedCriterion?.criterion_id === crit.criterion_id;
                
                return (
                  <div 
                    key={crit.criterion_id}
                    onClick={() => setSelectedCriterion(crit)}
                    className={`p-5 rounded-lg border cursor-pointer transition-all duration-200 hover:border-slate-400 shadow-sm ${isSelected ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/30' : `border-[var(--border)] bg-[var(--card)]`}`}
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex gap-4">
                        <div className={`p-3 rounded-md ${bg} ${border} border`}>
                          <Icon className={`w-6 h-6 ${color}`} />
                        </div>
                        <div>
                          <div className="text-xs text-slate-400 font-mono font-bold mb-1">{crit.criterion_id}</div>
                          <div className="font-bold text-lg text-slate-800">{crit.name || crit.criterion_id}</div>
                          <div className="mt-2 text-slate-600 text-sm leading-relaxed">{crit.reasoning}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-xs font-bold px-2 py-1 rounded ${bg} ${color} border ${border} mb-2 inline-block`}>
                          {crit.verdict}
                        </div>
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                          <span>Confidence</span>
                          <div className="w-16 h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div className="h-full bg-slate-500" style={{ width: `${(crit.confidence || 0) * 100}%` }}></div>
                          </div>
                          <span>{((crit.confidence || 0) * 100).toFixed(0)}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* HUMAN INTERVENTION SECTION */}
              {auditData.human_intervention_needed?.length > 0 && (
                <div className="mt-8 border border-amber-200 bg-amber-50 rounded-lg p-5 shadow-sm">
                  <h3 className="text-amber-800 font-bold flex items-center gap-2 mb-4">
                    <AlertTriangle className="w-5 h-5" />
                    Required Officer Actions
                  </h3>
                  <ul className="space-y-3">
                    {auditData.human_intervention_needed.map((action: any, idx: number) => (
                      <li key={idx} className="flex gap-3 text-sm">
                        <ChevronRight className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                        <div>
                          <span className="font-bold text-amber-900">{action.issue}:</span>{' '}
                          <span className="text-amber-800">{action.suggested_action}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>

        {/* RIGHT COLUMN: EVIDENCE ANCHOR VIEWER */}
        <div className="lg:col-span-1">
          <div className="sticky top-6">
            <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
              <FileSearch className="w-5 h-5 text-slate-400" />
              Evidence Anchor
            </h2>
            
            {selectedCriterion && selectedCriterion.evidence_anchor ? (
              <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-md overflow-hidden animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="bg-slate-50 px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    {selectedCriterion.evidence_anchor.doc || 'Unknown Document'}
                  </div>
                  <div className="text-xs text-slate-600 font-bold bg-white border border-slate-200 px-2 py-1 rounded shadow-sm">
                    Page {selectedCriterion.evidence_anchor.page || 'N/A'}
                  </div>
                </div>
                
                <div className="p-5 space-y-6">
                  <div>
                    <div className="text-xs uppercase tracking-widest text-slate-400 mb-2 font-bold">Exact Match</div>
                    <div className="relative">
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-500 rounded-full"></div>
                      <p className="pl-4 text-slate-700 font-mono text-sm leading-relaxed bg-slate-50 p-3 rounded-r-lg border border-slate-100">
                        "{selectedCriterion.evidence_anchor.snippet}"
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs uppercase tracking-widest text-slate-400 mb-2 font-bold">Visual Confirmation</div>
                    <div className="flex gap-3 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                      <p className="text-sm text-slate-700 font-medium">
                        {selectedCriterion.evidence_anchor.visual_confirmation || 'No visual confirmation provided.'}
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[var(--border)]">
                    <button className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded transition text-sm font-bold border border-slate-300">
                      Open Original PDF
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-[var(--card)] border border-[var(--border)] border-dashed rounded-lg p-10 text-center flex flex-col items-center justify-center text-slate-400 transition-all">
                <FileSearch className="w-12 h-12 mb-4 opacity-50" />
                <p className="font-medium">Select a criterion from the Evaluation Matrix to view its forensic evidence anchor.</p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
