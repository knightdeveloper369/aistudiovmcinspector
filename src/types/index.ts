export type StatusType = 'pass' | 'fail' | 'warning' | 'info';

export interface StepGuide {
  step: number;
  title: string;
  description: string;
  commandOrSnippet?: string;
  snippetType?: 'dns' | 'xml' | 'config';
}

export interface SPFResult {
  status: StatusType;
  rawRecord: string | null;
  exists: boolean;
  versionValid: boolean;
  lookupCount: number;
  qualifier: 'fail' | 'softfail' | 'neutral' | 'pass' | 'none';
  multipleRecordsFound: boolean;
  allRecords: string[];
  issues: string[];
  recommendations: string[];
  guides: StepGuide[];
}

export interface DKIMResult {
  status: StatusType;
  selector: string;
  rawRecord: string | null;
  exists: boolean;
  keyType: string;
  keyLengthBits: number | null;
  issues: string[];
  recommendations: string[];
  testedSelectors?: string[];
  guides: StepGuide[];
}

export interface DMARCResult {
  status: StatusType;
  rawRecord: string | null;
  exists: boolean;
  policy: 'reject' | 'quarantine' | 'none' | 'invalid' | 'missing';
  subdomainPolicy?: 'reject' | 'quarantine' | 'none' | 'inherit';
  pct: number;
  rua: string[];
  ruf: string[];
  bimiEligible: boolean;
  issues: string[];
  recommendations: string[];
  guides: StepGuide[];
}

export interface VmcSubjectDnAttribute {
  present: boolean;
  value?: string;
}

export interface VmcSubjectDnCheck {
  organization: VmcSubjectDnAttribute;
  locality: VmcSubjectDnAttribute;
  stateOrProvince: VmcSubjectDnAttribute;
  country: VmcSubjectDnAttribute;
  markType?: string | null;
  markTypeOid?: string;
  blueCheckmarkEligible?: boolean;
  allRequiredPresent: boolean;
  googleGmailCompliant: boolean;
  missingAttributes: string[];
  rawSubject?: string;
  issuer?: string;
  validFrom?: string;
  validTo?: string;
  serialNumber?: string;
  message?: string;
}

export interface BIMIResult {
  status: StatusType;
  selector: string;
  rawRecord: string | null;
  exists: boolean;
  version: string | null;
  logoUrl: string | null;
  vmcCertUrl: string | null;
  isHttpsLogo: boolean;
  isHttpsCert: boolean;
  vmcStatus: 'vmc-configured' | 'self-asserted' | 'invalid' | 'missing';
  vmcSubjectDn?: VmcSubjectDnCheck;
  issues: string[];
  recommendations: string[];
  guides: StepGuide[];
}

export interface DomainInspectionResult {
  domain: string;
  timestamp: string;
  overallStatus: 'eligible' | 'partially-ready' | 'not-eligible';
  overallScore: number; // 0 to 100
  spf: SPFResult;
  dkim: DKIMResult;
  dmarc: DMARCResult;
  bimi: BIMIResult;
}

export interface SvgRuleCheck {
  id: string;
  title: string;
  category: 'specification' | 'security' | 'structure' | 'dimensions' | 'filesize';
  status: 'pass' | 'fail' | 'warning';
  message: string;
  details?: string;
  lineSnippet?: string;
  fixGuide?: string;
}

export interface SvgValidationResult {
  isValidTinyPs: boolean;
  score: number;
  checks: SvgRuleCheck[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
  metadata: {
    version?: string;
    baseProfile?: string;
    viewBox?: string;
    isSquare: boolean;
    aspectRatio?: string;
    dimensions?: { width: number; height: number };
    title?: string;
    sizeBytes: number;
    sizeFormatted: string;
    elementCount: number;
    hasForbiddenElements: boolean;
    hasStylesheets: boolean;
    hasScripts: boolean;
  };
  svgSource: string;
}

export interface FileHashDetail {
  fileName: string;
  fileSize: number;
  fileSizeFormatted: string;
  sha256: string;
  sha1: string;
  md5: string;
  lineEnding: 'CRLF (Windows)' | 'LF (Unix)' | 'CR (Classic Mac)' | 'Mixed' | 'Single Line / No Newlines';
  hasBOM: boolean;
  trailingNewline: boolean;
  rawContent?: string;
  isSvg: boolean;
}

export interface HashComparisonResult {
  identicalBytes: boolean;
  identicalSha256: boolean;
  file1: FileHashDetail;
  file2: FileHashDetail;
  differences: string[];
  vmcImpactAssessment: {
    status: 'safe' | 'critical-mismatch' | 'formatting-warning';
    title: string;
    description: string;
    resolution?: string;
  };
}

export interface EmailHeaderBlocker {
  id: string;
  severity: 'fatal-blocker' | 'warning' | 'info';
  title: string;
  description: string;
  technicalDetails?: string;
  relatedHeader?: string;
  rawSnippet?: string;
  fixRecommendation: string;
}

export interface AuthResultsSummary {
  spf: {
    result: 'pass' | 'fail' | 'softfail' | 'neutral' | 'none' | 'temperror' | 'permerror' | 'unknown';
    domain?: string;
    senderIp?: string;
    details?: string;
    alignedWithFrom: boolean;
  };
  dkim: {
    result: 'pass' | 'fail' | 'none' | 'temperror' | 'permerror' | 'unknown';
    domain?: string;
    selector?: string;
    bodyHashStatus: 'verified' | 'mismatch' | 'unknown';
    details?: string;
    alignedWithFrom: boolean;
    rawSignaturesCount: number;
  };
  dmarc: {
    result: 'pass' | 'fail' | 'none' | 'temperror' | 'permerror' | 'unknown';
    policy?: string;
    domain?: string;
    details?: string;
  };
  arc: {
    result: 'pass' | 'fail' | 'none' | 'unknown';
    sealStatus?: 'pass' | 'fail' | 'none';
    messageSignatureStatus?: 'pass' | 'fail' | 'none';
    bodyHashMismatchDetected: boolean;
    details?: string;
    instanceCount: number;
  };
  bimi: {
    result: 'pass' | 'fail' | 'skipped' | 'none' | 'unknown';
    selector?: string;
    indicatorHash?: string;
    declinedReason?: string;
    details?: string;
  };
}

export interface EmailHeaderAnalysisResult {
  fromHeader: string;
  fromDomain: string;
  returnPath: string;
  returnPathDomain: string;
  subject: string;
  date: string;
  messageId: string;
  receivingMta: string;
  contentAlteredDetected: boolean;
  googleReputationClause: string;
  authSummary: AuthResultsSummary;
  blockers: EmailHeaderBlocker[];
  bimiStatusVerdict: 'permitted' | 'blocked' | 'warning';
  bimiVerdictTitle: string;
  bimiVerdictDescription: string;
  rawHeadersParsedCount: number;
  parsedHeaders: { name: string; value: string }[];
  guides: StepGuide[];
}

