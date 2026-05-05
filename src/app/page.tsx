'use client';

import React, { useState, useRef } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  XCircle, 
  FileSearch, 
  ChevronRight, 
  Clock, 
  Crosshair,
  FileText,
  Loader2,
  Play,
  UploadCloud,
  Info,
  Trophy,
  Users,
  Target,
  BarChart,
  HelpCircle
} from 'lucide-react';

const getVerdictStyles = (verdict: string) => {
  switch (verdict) {
    case 'ELIGIBLE': return { color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200', Icon: ShieldCheck };
    case 'UNKNOWN': return { color: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', Icon: HelpCircle };
    case 'INELIGIBLE': case 'REJECTED': return { color: 'text-red-700', bg: 'bg-red-50', border: 'border-red-200', Icon: XCircle };
    default: return { color: 'text-slate-500', bg: 'bg-slate-100', border: 'border-slate-300', Icon: FileSearch };
  }
};

export default function ForensicAuditDashboard() {
  const [auditData, setAuditData] = useState<any>(null);
  const [selectedCriterion, setSelectedCriterion] = useState<any>(null);
  const [selectedBidderIdx, setSelectedBidderIdx] = useState<number>(0);
  
  const [tenderPdf, setTenderPdf] = useState<File | null>(null);
  const [bidderPdfs, setBidderPdfs] = useState<File[]>([]);
  
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const tenderInputRef = useRef<HTMLInputElement>(null);
  const bidderInputRef = useRef<HTMLInputElement>(null);

  const handleBidderUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setBidderPdfs(prev => [...prev, ...Array.from(e.target.files!)]);
    }
  };

  const removeBidder = (index: number) => {
    setBidderPdfs(prev => prev.filter((_, i) => i !== index));
  };

  const runAudit = async () => {
    if (!tenderPdf || bidderPdfs.length === 0) {
      setErrorMsg('Please upload a Tender Document and at least one Bidder PDF.');
      return;
    }
    
    setErrorMsg('');
    setIsLoading(true);
    setSelectedCriterion(null);
    setSelectedBidderIdx(0);
    setAuditData(null);
    
    try {
      const formData = new FormData();
      formData.append('tenderPdf', tenderPdf);
      bidderPdfs.forEach(pdf => formData.append('bidderPdfs', pdf));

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

  const activeBidder = auditData?.bidders?.[selectedBidderIdx];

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
            <span className="flex items-center gap-1"><Users className="w-4 h-4"/> Strict Multi-Bidder Evaluation</span>
            <span className="flex items-center gap-1"><Clock className="w-4 h-4"/> Evaluated: {auditData ? auditData.audit_meta?.timestamp?.replace('T', ' ').replace('Z', ' UTC') : '--'}</span>
          </p>
        </div>
      </header>

      {/* LIVE MULTIMODAL PDF UPLOAD SECTION */}
      <div className="mb-8 bg-[var(--card)] border border-[var(--border)] rounded-lg p-5 shadow-sm">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <FileText className="w-5 h-5 text-slate-400" />
          Multimodal PDF Ingestion (Gemini 2.5 Flash)
        </h2>
        
        {errorMsg && <div className="mb-4 text-red-700 bg-red-50 border border-red-200 p-3 rounded-md text-sm font-medium flex items-start gap-2"><AlertTriangle className="w-5 h-5 shrink-0" /> {errorMsg}</div>}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          {/* TENDER UPLOAD */}
          <div 
            onClick={() => tenderInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 bg-slate-50 rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500 transition min-h-[160px]"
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

          {/* BIDDERS UPLOAD */}
          <div className="flex flex-col gap-2">
            <div 
              onClick={() => bidderInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 bg-slate-50 rounded-md p-6 flex flex-col items-center justify-center cursor-pointer hover:border-emerald-500 transition min-h-[100px]"
            >
              <input 
                type="file" 
                accept="application/pdf" 
                multiple
                className="hidden" 
                ref={bidderInputRef}
                onChange={handleBidderUpload}
              />
              <div className="text-slate-500 flex flex-col items-center text-center">
                <Users className="w-6 h-6 mb-2 text-slate-400" />
                <span className="font-bold text-sm text-slate-700">Add Bidder Submissions (PDFs)</span>
                <span className="text-xs mt-1">Select one or multiple files</span>
              </div>
            </div>
            
            {bidderPdfs.length > 0 && (
              <div className="bg-slate-50 border border-slate-200 rounded-md p-3 max-h-[120px] overflow-y-auto">
                {bidderPdfs.map((pdf, idx) => (
                  <div key={idx} className="flex items-center justify-between py-1 border-b border-slate-100 last:border-0">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-sm font-medium text-slate-700 truncate">{pdf.name}</span>
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); removeBidder(idx); }}
                      className="text-slate-400 hover:text-red-500 transition ml-2 shrink-0"
                    >
                      <XCircle className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        <button 
          onClick={runAudit}
          disabled={isLoading || !tenderPdf || bidderPdfs.length === 0}
          className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-md font-bold tracking-wide transition flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {isLoading ? (
            <><Loader2 className="w-5 h-5 animate-spin" /> RUNNING STRICT EVALUATION...</>
          ) : (
            <><Play className="w-5 h-5" /> CALCULATE ELIGIBILITY & BEST FIT</>
          )}
        </button>
      </div>

      {isLoading && (
        <div className="h-64 flex flex-col items-center justify-center text-slate-500 border border-dashed border-[var(--border)] rounded-lg bg-[var(--card)] w-full">
          <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mb-4" />
          <p className="font-medium text-lg">Running Zero-Hallucination Audit...</p>
          <p className="text-sm text-slate-400 mt-2">Extracting requirements and verifying explicit evidence only.</p>
        </div>
      )}

      {!isLoading && !auditData && (
        <div className="h-64 flex flex-col items-center justify-center text-slate-500 border border-dashed border-slate-300 rounded-lg bg-slate-50 w-full">
          <Info className="w-10 h-10 text-slate-400 mb-4" />
          <p className="font-medium text-slate-600">No data. Upload a Tender and multiple Bidder PDFs to run the analysis.</p>
        </div>
      )}

      {!isLoading && auditData && (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
          
          {/* TOP SECTION: BEST FIT & EXTRACTED CRITERIA */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            
            {/* BEST FIT WIDGET */}
            <div className="bg-gradient-to-br from-slate-900 to-slate-800 rounded-xl p-6 shadow-xl text-white border border-slate-700">
              <div className="flex items-center gap-3 text-emerald-400 mb-4">
                <Trophy className="w-6 h-6" />
                <h2 className="text-lg font-bold tracking-widest uppercase">Best Fit Recommendation</h2>
              </div>
              <div className="mb-4">
                <div className="text-3xl font-black mb-1">{auditData.best_fit?.bidder_name || 'No Suitable Bidder'}</div>
                <div className="text-emerald-400/80 text-sm font-medium">Selected via strictest evidence standards</div>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-4 border border-slate-600/50 leading-relaxed text-slate-300 text-sm">
                {auditData.best_fit?.reasoning || 'No reasoning provided.'}
              </div>
            </div>

            {/* EXTRACTED TENDER CRITERIA */}
            <div className="bg-[var(--card)] rounded-xl p-6 border border-[var(--border)] shadow-sm">
              <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-slate-400" />
                Strict Tender Requirements
              </h2>
              <div className="max-h-[220px] overflow-y-auto pr-2 space-y-3">
                {auditData.tender_criteria?.map((crit: any, i: number) => (
                  <div key={i} className="flex gap-3 text-sm border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                    <div className="mt-0.5">
                      {crit.type?.toUpperCase() === 'MANDATORY' ? (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded">REQ</span>
                      ) : (
                        <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs font-bold rounded">OPT</span>
                      )}
                    </div>
                    <div>
                      <div className="font-bold text-slate-700">{crit.criteria_id} <span className="text-xs font-normal text-slate-400 ml-1">({crit.category})</span></div>
                      <div className="text-slate-600 mt-1 leading-snug">{crit.description}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* BIDDER TABS */}
          <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[var(--border)]">
            {auditData.bidders?.map((bidder: any, idx: number) => {
              const isActive = idx === selectedBidderIdx;
              const { color, border, bg } = getVerdictStyles(bidder.final_status);
              return (
                <button
                  key={idx}
                  onClick={() => {
                    setSelectedBidderIdx(idx);
                    setSelectedCriterion(null);
                  }}
                  className={`flex items-center gap-3 px-5 py-3 rounded-t-lg font-bold transition whitespace-nowrap border-t border-l border-r ${isActive ? 'bg-white border-slate-200 text-slate-900 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]' : 'bg-slate-50 border-transparent text-slate-500 hover:bg-slate-100'}`}
                >
                  {bidder.bidder_name}
                  <span className={`text-[10px] px-2 py-0.5 rounded-full border ${color} ${bg} ${border}`}>
                    {bidder.final_status}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ACTIVE BIDDER DETAILS */}
          {activeBidder && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* LEFT COLUMN: EVALUATION MATRIX */}
              <div className="lg:col-span-2 flex flex-col gap-4">
                <h2 className="text-xl font-bold text-slate-800 mb-2 flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-slate-400" />
                  Strict Criteria Evaluation
                </h2>
                
                {activeBidder.decision_reason && activeBidder.final_status === 'REJECTED' && (
                   <div className="mb-2 p-4 bg-red-50 border border-red-200 text-red-800 rounded-lg text-sm font-medium flex items-start gap-3">
                     <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                     {activeBidder.decision_reason}
                   </div>
                )}

                {activeBidder.criteria_evaluation?.map((crit: any) => {
                  const { color, bg, border, Icon } = getVerdictStyles(crit.status);
                  const isSelected = selectedCriterion?.criteria_id === crit.criteria_id;
                  
                  // Find the tender criteria description
                  const tenderCrit = auditData.tender_criteria?.find((c:any) => c.criteria_id === crit.criteria_id);
                  
                  return (
                    <div 
                      key={crit.criteria_id}
                      onClick={() => setSelectedCriterion(crit)}
                      className={`p-5 rounded-lg border cursor-pointer transition-all duration-200 hover:border-slate-400 shadow-sm ${isSelected ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/30' : `border-[var(--border)] bg-[var(--card)]`}`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex gap-4">
                          <div className={`p-3 rounded-md ${bg} ${border} border shrink-0`}>
                            <Icon className={`w-6 h-6 ${color}`} />
                          </div>
                          <div>
                            <div className="text-xs text-slate-400 font-mono font-bold mb-1 flex items-center gap-2">
                              {crit.criteria_id}
                              {tenderCrit && tenderCrit.type === 'MANDATORY' && <span className="text-[10px] bg-red-100 text-red-600 px-1 rounded">MANDATORY</span>}
                            </div>
                            <div className="font-bold text-lg text-slate-800">{tenderCrit?.description || crit.criteria_id}</div>
                            <div className="mt-2 text-slate-600 text-sm leading-relaxed">{crit.reason}</div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 ml-4">
                          <div className={`text-xs font-bold px-2 py-1 rounded ${bg} ${color} border ${border} inline-block`}>
                            {crit.status}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* RIGHT COLUMN: EVIDENCE & CONFIDENCE VIEWER */}
              <div className="lg:col-span-1 flex flex-col gap-6">
                
                {/* CONFIDENCE SCORE WIDGET */}
                {activeBidder.summary && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
                    <h2 className="text-sm font-bold text-slate-800 mb-4 flex items-center gap-2 uppercase tracking-wider text-slate-500">
                      <BarChart className="w-4 h-4" />
                      Bidder Confidence Score
                    </h2>
                    <div className="flex items-center gap-4 mb-4">
                      <div className="relative w-20 h-20 flex items-center justify-center rounded-full border-4 border-slate-100">
                        <svg className="absolute top-0 left-0 w-full h-full transform -rotate-90">
                          <circle cx="36" cy="36" r="36" fill="none" stroke="currentColor" strokeWidth="8" className="text-slate-100 translate-x-1 translate-y-1" />
                          <circle cx="36" cy="36" r="36" fill="none" stroke="currentColor" strokeWidth="8" strokeDasharray="226" strokeDashoffset={226 - (226 * (activeBidder.summary.confidence_score || 0)) / 100} className="text-emerald-500 translate-x-1 translate-y-1 transition-all duration-1000" />
                        </svg>
                        <span className="text-2xl font-black text-slate-800">{activeBidder.summary.confidence_score || 0}</span>
                      </div>
                      <div className="flex-1">
                        <div className="grid grid-cols-2 gap-2 text-xs font-bold text-slate-500">
                          <div className="bg-emerald-50 text-emerald-700 p-2 rounded">Eligible: {activeBidder.summary.eligible}</div>
                          <div className="bg-red-50 text-red-700 p-2 rounded">Ineligible: {activeBidder.summary.ineligible}</div>
                          <div className="bg-amber-50 text-amber-700 p-2 rounded">Unknown: {activeBidder.summary.unknown}</div>
                          <div className="bg-slate-50 p-2 rounded">Mandatory: {activeBidder.summary.total_mandatory}</div>
                        </div>
                      </div>
                    </div>
                    <div className="text-sm text-slate-600 bg-slate-50 p-3 rounded border border-slate-100 leading-relaxed">
                      <span className="font-bold text-slate-700 block mb-1">Reasoning:</span>
                      {activeBidder.summary.score_reasoning}
                    </div>
                  </div>
                )}

                {/* EVIDENCE VIEWER */}
                <div className="sticky top-6">
                  <h2 className="text-sm font-bold mb-3 flex items-center gap-2 uppercase tracking-wider text-slate-500">
                    <FileSearch className="w-4 h-4" />
                    Explicit Evidence Anchor
                  </h2>
                  
                  {selectedCriterion ? (
                    <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-sm overflow-hidden animate-in fade-in slide-in-from-right-4 duration-300">
                      <div className="bg-slate-50 px-4 py-3 border-b border-[var(--border)]">
                        <div className="text-xs font-bold text-slate-500 mb-1">EXTRACTED EVIDENCE</div>
                      </div>
                      
                      <div className="p-5">
                        <div className="relative">
                          <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-full ${selectedCriterion.status === 'ELIGIBLE' ? 'bg-emerald-500' : selectedCriterion.status === 'INELIGIBLE' ? 'bg-red-500' : 'bg-amber-500'}`}></div>
                          <p className="pl-4 text-slate-700 font-mono text-sm leading-relaxed bg-slate-50 p-4 rounded-r-lg border border-slate-100 italic">
                            "{selectedCriterion.evidence}"
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[var(--card)] border border-[var(--border)] border-dashed rounded-lg p-8 text-center flex flex-col items-center justify-center text-slate-400">
                      <FileSearch className="w-10 h-10 mb-3 opacity-50" />
                      <p className="text-sm font-medium">Select a criterion to view the explicit evidence.</p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
