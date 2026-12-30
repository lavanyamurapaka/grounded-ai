export interface AuthUser {
  id: string;
  fullName: string;
  email: string;
  createdAt: string;
}

export type ComplianceStatus =
  | 'SUPPORTED'
  | 'PARTIALLY SUPPORTED'
  | 'UNSUPPORTED'
  | 'INSUFFICIENT EVIDENCE';

export type RiskSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export type RemediationStatus = 'Open' | 'In Progress' | 'Resolved';

export type ExtractionStatus = 'processed' | 'ocr_needed' | 'failed';

export type ClassificationType = 'supporting' | 'partial' | 'contradicting' | 'irrelevant';

export const REQUIREMENT_CATEGORIES = [
  'Authentication',
  'Authorization',
  'Data Protection',
  'Encryption',
  'API Security',
  'Logging and Monitoring',
  'Access Control',
  'Privacy',
  'Secure Configuration',
] as const;

export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];

export interface DocumentRecord {
  id: string;
  name: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  pageCount: number | null;
  passageCount: number;
  embeddedCount: number;
  extractionStatus: ExtractionStatus;
  extractionNote: string | null;
  versionDate: string | null;
  isDemo: boolean;
  uploadedAt: string;
}

export interface PassageRecord {
  id: string;
  documentId: string;
  documentName?: string;
  pageNumber: number | null;
  sectionHeading: string | null;
  content: string;
  charOffset: number;
  hasEmbedding?: boolean;
  similarityScore?: number;
}

export interface RequirementRecord {
  id: string;
  code: string;
  title: string;
  description: string;
  category: string;
  severityHint: RiskSeverity;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SubCheck {
  condition: string;
  met: boolean | 'partial' | 'unknown';
  note: string;
}

export interface EvidenceRef {
  id: string;
  analysisId: string;
  passageId: string | null;
  documentId: string | null;
  documentName: string;
  pageNumber: number | null;
  sectionHeading: string | null;
  quotation: string;
  relevanceScore: number;
  classification: ClassificationType;
  reasoning: string;
}

export interface RiskFindingRecord {
  id: string;
  auditRunId: string;
  analysisId: string;
  requirementId: string;
  requirementCode: string;
  title: string;
  explanation: string;
  findingType: 'Verified Contradiction' | 'Control Gap' | 'Documentation Gap' | 'Outdated Documentation';
  severity: RiskSeverity;
  sourceEvidence: string;
  documentName: string | null;
  pageNumber: number | null;
  suggestedAction: string;
  createdAt: string;
}

export interface RemediationItemRecord {
  id: string;
  analysisId: string;
  requirementId: string;
  requirementCode: string;
  requirementTitle: string;
  complianceStatus: ComplianceStatus;
  whatIsMissing: string;
  whyItMatters: string;
  recommendedAction: string;
  exampleDocumentation: string;
  verificationSteps: string[];
  trackingStatus: RemediationStatus;
  updatedAt: string;
}

export interface AnalysisRecord {
  id: string;
  auditRunId: string;
  requirementId: string;
  requirementCode: string;
  requirementTitle: string;
  requirementCategory: string;
  status: ComplianceStatus;
  confidenceLabel: 'High' | 'Medium' | 'Low';
  confidenceScore: number;
  requirementSummary: string;
  subChecks: SubCheck[];
  reasoning: string;
  missingEvidence: string;
  contradictoryEvidence: string;
  nextSteps: string;
  humanReviewRequired: boolean;
  humanReviewReason: string;
  retrievalMethod: 'semantic_embeddings' | 'lexical_fallback';
  modelUsed: string;
  evidence: EvidenceRef[];
  analyzedAt: string;
}

export interface AuditRunRecord {
  id: string;
  projectName: string;
  isDemo: boolean;
  documentCount: number;
  requirementCount: number;
  supportedCount: number;
  partialCount: number;
  unsupportedCount: number;
  insufficientCount: number;
  coveragePct: number;
  retrievalMode: string;
  status: 'running' | 'completed' | 'failed';
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface ComparisonRecord {
  id: string;
  requirementId: string | null;
  requirementText: string;
  keywordTerms: string[];
  keywordMatchCount: number;
  keywordTopMatches: Array<{
    passageId: string;
    documentName: string;
    pageNumber: number | null;
    sectionHeading: string | null;
    content: string;
    matchedTerms: string[];
    keywordScore: number;
  }>;
  keywordVerdict: string;
  semanticTopMatches: Array<{
    passageId: string;
    documentName: string;
    pageNumber: number | null;
    sectionHeading: string | null;
    content: string;
    similarityScore: number;
  }>;
  aiStatus: ComplianceStatus;
  aiExplanation: string;
  differenceSummary: string;
  falsePositiveDetected: boolean;
  falsePositiveReason: string;
  retrievalMethod: 'semantic_embeddings' | 'lexical_fallback';
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  auditRunId: string;
  projectName: string;
  format: 'PDF' | 'CSV';
  documentCount: number;
  requirementCount: number;
  coveragePct: number;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  type: 'document' | 'requirement' | 'audit' | 'remediation' | 'report' | 'comparison';
  title: string;
  detail: string;
  timestamp: string;
}

export interface AppSettings {
  projectName: string;
  organizationName: string;
  topKPassages: number;
  minRelevanceScore: number;
  strictEvidenceMode: boolean;
  requireHumanReviewBelow: number;
}

export interface DashboardSummary {
  totalDocuments: number;
  ocrNeededDocuments: number;
  totalPassages: number;
  embeddedPassages: number;
  totalRequirements: number;
  analyzedRequirements: number;
  supportedCount: number;
  partialCount: number;
  unsupportedCount: number;
  insufficientCount: number;
  complianceCoveragePct: number;
  highRiskCount: number;
  criticalRiskCount: number;
  openRemediations: number;
  latestAudit: AuditRunRecord | null;
  riskDistribution: Array<{ severity: RiskSeverity; count: number }>;
  topUnresolved: Array<{
    id: string;
    requirementCode: string;
    requirementTitle: string;
    category: string;
    status: ComplianceStatus;
    missingEvidence: string;
  }>;
  documentStats: Array<{
    id: string;
    name: string;
    pageCount: number | null;
    passageCount: number;
    embeddedCount: number;
    extractionStatus: ExtractionStatus;
    uploadedAt: string;
  }>;
  recentActivity: ActivityEvent[];
  geminiConfigured: boolean;
}
