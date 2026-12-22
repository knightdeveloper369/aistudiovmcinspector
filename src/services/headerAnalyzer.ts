import {
  AuthResultsSummary,
  EmailHeaderAnalysisResult,
  EmailHeaderBlocker,
  StepGuide,
} from '../types';

/**
 * Parses raw RFC 822 / 5322 email headers
 */
export function parseEmailHeaders(rawHeaders: string): { name: string; value: string }[] {
  const normalized = rawHeaders.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const headers: { name: string; value: string }[] = [];
  let currentHeader: { name: string; value: string } | null = null;

  for (const line of lines) {
    // If line starts with space or tab, it is folded continuation of previous header
    if (/^[ \t]/.test(line)) {
      if (currentHeader) {
        currentHeader.value += ' ' + line.trim();
      }
    } else {
      const match = line.match(/^([A-Za-z0-9\-]+):(.*)$/);
      if (match) {
        if (currentHeader) {
          headers.push(currentHeader);
        }
        currentHeader = {
          name: match[1].trim(),
          value: match[2].trim(),
        };
      } else if (line.trim() === '') {
        // Empty line usually separates headers from message body
        break;
      }
    }
  }

  if (currentHeader) {
    headers.push(currentHeader);
  }

  return headers;
}

/**
 * Extract email address and domain from standard header strings like: "Name" <user@domain.com>
 */
function extractEmailAndDomain(headerValue: string): { email: string; domain: string } {
  if (!headerValue) return { email: '', domain: '' };

  const angleMatch = headerValue.match(/<([^>]+)>/);
  const rawEmail = angleMatch ? angleMatch[1] : headerValue.trim().split(/\s+/)[0];
  const cleanEmail = rawEmail.replace(/["']/g, '').trim().toLowerCase();

  const atIdx = cleanEmail.lastIndexOf('@');
  const domain = atIdx !== -1 ? cleanEmail.slice(atIdx + 1).replace(/>/g, '') : cleanEmail;

  return { email: cleanEmail, domain };
}

export const GOOGLE_REPUTATION_CLAUSE =
  "Possible checklist (no official Google source linked): senders are generally advised to maintain a High reputation tier in Google Postmaster Tools and test BIMI with regular automated transactional/bulk mail streams rather than one-off manual test emails.";

/**
 * Deep Analysis of Internet Email Headers for BIMI & VMC blockers
 */
export function analyzeEmailHeaders(rawHeaderText: string): EmailHeaderAnalysisResult {
  const parsedHeaders = parseEmailHeaders(rawHeaderText);

  // Helper to find all occurrences of a header (case-insensitive)
  const getHeaders = (name: string): string[] => {
    const lower = name.toLowerCase();
    return parsedHeaders
      .filter(h => h.name.toLowerCase() === lower)
      .map(h => h.value);
  };

  const getFirstHeader = (name: string): string => {
    const list = getHeaders(name);
    return list.length > 0 ? list[0] : '';
  };

  // Basic metadata
  const fromHeader = getFirstHeader('From');
  const { email: fromEmail, domain: fromDomain } = extractEmailAndDomain(fromHeader);

  const returnPath = getFirstHeader('Return-Path');
  const { domain: returnPathDomain } = extractEmailAndDomain(returnPath);

  const subject = getFirstHeader('Subject') || '(No Subject Header)';
  const date = getFirstHeader('Date') || '(No Date Header)';
  const messageId = getFirstHeader('Message-ID') || '(No Message-ID)';

  // Find receiving MTA and Authentication-Results
  const authResultsHeaders = getHeaders('Authentication-Results');
  const arcAuthResultsHeaders = getHeaders('ARC-Authentication-Results');
  const arcSealHeaders = getHeaders('ARC-Seal');
  const arcMsgSigHeaders = getHeaders('ARC-Message-Signature');
  const dkimSigHeaders = getHeaders('DKIM-Signature');
  const receivedSpfHeaders = getHeaders('Received-SPF');

  // Identify receiving MTA (e.g. mx.google.com, mail.protection.outlook.com)
  let receivingMta = 'Unknown MTA';
  if (authResultsHeaders.length > 0) {
    const mtaMatch = authResultsHeaders[0].match(/^([^;]+);/);
    if (mtaMatch) {
      receivingMta = mtaMatch[1].trim();
    }
  }

  // Combine auth results string for evaluation
  const fullAuthText = [
    ...authResultsHeaders,
    ...arcAuthResultsHeaders,
    ...receivedSpfHeaders,
  ].join('; ');

  // Parse SPF in headers
  const spfSummary = parseSpfFromHeaders(fullAuthText, fromDomain, returnPathDomain);

  // Parse DKIM in headers
  const dkimSummary = parseDkimFromHeaders(fullAuthText, fromDomain, dkimSigHeaders.length);

  // Parse DMARC in headers
  const dmarcSummary = parseDmarcFromHeaders(fullAuthText, fromDomain);

  // Parse ARC in headers
  const arcSummary = parseArcFromHeaders(
    fullAuthText,
    arcSealHeaders,
    arcMsgSigHeaders,
    arcAuthResultsHeaders.length
  );

  // Parse BIMI in headers
  const bimiSummary = parseBimiFromHeaders(fullAuthText);

  // Check DKIM Canonicalization across signatures
  const dkimCanonMatch = dkimSigHeaders.join(' ').match(/c=([a-zA-Z0-9\/-]+)/i);
  const dkimCanonicalization = dkimCanonMatch ? dkimCanonMatch[1].toLowerCase() : '';
  const isSimpleBodyCanon = dkimCanonicalization.endsWith('/simple') || dkimCanonicalization === 'simple';

  const authSummary: AuthResultsSummary = {
    spf: spfSummary,
    dkim: dkimSummary,
    dmarc: dmarcSummary,
    arc: arcSummary,
    bimi: bimiSummary,
  };

  // Compile Blockers and Step-by-Step guides
  const blockers: EmailHeaderBlocker[] = [];
  const guides: StepGuide[] = [];

  // Informational metadata only (ARC body hash mismatch and fragile canonicalization
  // are NOT added as blockers or warnings).
  const isArcBodyMismatch =
    arcSummary.bodyHashMismatchDetected || /body hash/i.test(arcSummary.details || '');
  const isArcFail =
    arcSummary.result === 'fail' || arcSummary.sealStatus === 'fail';
  const isDkimBodyMismatch =
    dkimSummary.bodyHashStatus === 'mismatch' || /body hash/i.test(dkimSummary.details || '');
  const hasContentAlterationText =
    /body hash mismatch/i.test(fullAuthText) ||
    /body hash did not verify/i.test(fullAuthText) ||
    /content altered in transit/i.test(fullAuthText);

  const contentAlteredDetected =
    isArcBodyMismatch || isArcFail || isDkimBodyMismatch || hasContentAlterationText;

  // ==========================================
  // FATAL BLOCKER 2: DKIM Signature Verification Failed
  // ==========================================
  if (dkimSummary.result === 'fail' && !isDkimBodyMismatch) {
    blockers.push({
      id: 'dkim-sig-fail',
      severity: 'fatal-blocker',
      title: 'DKIM Signature Verification Failed',
      description:
        'The cryptographic DKIM signature failed verification. The public key in DNS did not validate the signature header.',
      technicalDetails: dkimSummary.details || 'dkim=fail',
      relatedHeader: 'Authentication-Results',
      fixRecommendation:
        'Verify the DKIM public key published at the selector TXT record in DNS matches the private key on the sending mail server.',
    });
  }

  // Check DKIM Signature Verification Failed (above) — simple canonicalization is not flagged as a blocker or warning.

  // ==========================================
  // FATAL BLOCKER 3: DMARC Authentication Failure
  // ==========================================
  if (dmarcSummary.result === 'fail' || dmarcSummary.result === 'none') {
    blockers.push({
      id: 'dmarc-auth-fail',
      severity: 'fatal-blocker',
      title: 'DMARC Authentication Failed or Not Enforced (Fatal BIMI Blocker)',
      description:
        `DMARC evaluated to "${dmarcSummary.result}". BIMI and Verified Mark Certificates (VMC) strictly REQUIRE that DMARC evaluates to "pass" on the exact domain displayed in the From: header (${fromDomain || 'your domain'}). Without a passing DMARC result, mail receivers will not display your brand logo.`,
      technicalDetails: dmarcSummary.details || `dmarc=${dmarcSummary.result}`,
      relatedHeader: 'Authentication-Results',
      fixRecommendation:
        'Ensure at least one authentication mechanism (SPF or DKIM) passes and aligns with the RFC5322 From: header domain.',
    });

    guides.push({
      step: 4,
      title: 'Enforce DMARC Alignment with RFC5322 From Domain',
      description:
        `Verify that emails sent with From: ...@${fromDomain || 'yourdomain.com'} are signed with a DKIM signature where d=${fromDomain || 'yourdomain.com'}, or envelope Return-Path matches ${fromDomain || 'yourdomain.com'}.`,
    });
  }

  // ==========================================
  // FATAL BLOCKER 4: DMARC Alignment Disconnect
  // ==========================================
  if (!dkimSummary.alignedWithFrom && !spfSummary.alignedWithFrom && fromDomain) {
    blockers.push({
      id: 'dmarc-alignment-mismatch',
      severity: 'fatal-blocker',
      title: 'DMARC Alignment Mismatch: Neither SPF nor DKIM Align with From: Header',
      description:
        `The RFC5322 From: domain is "${fromDomain}". However, DKIM signed for "${dkimSummary.domain || 'none'}" and SPF envelope sender is "${spfSummary.domain || returnPathDomain || 'none'}". Even if DKIM or SPF passed independently on third-party ESP domains, DMARC requires domain alignment with the From: header for BIMI eligibility.`,
      technicalDetails: `From: ${fromDomain} | DKIM d=: ${dkimSummary.domain || 'N/A'} | Return-Path: ${returnPathDomain || 'N/A'}`,
      relatedHeader: 'From / Return-Path / DKIM-Signature',
      fixRecommendation:
        `Configure your email service provider (e.g. SendGrid, Mailchimp, Amazon SES, Salesforce) to use custom domain DKIM signing (d=${fromDomain}) and custom Return-Path (e.g. bounces.${fromDomain}).`,
    });
  }

  // ==========================================
  // BLOCKER 5: Explicit BIMI Header Declination
  // ==========================================
  if (bimiSummary.result === 'fail' || bimiSummary.result === 'skipped') {
    blockers.push({
      id: 'bimi-mta-declined',
      severity: 'fatal-blocker',
      title: `Mailbox Provider Declined BIMI Display (${bimiSummary.result.toUpperCase()})`,
      description:
        `The receiving mailbox provider evaluated BIMI for this message and declined to render the mark. Reason: ${bimiSummary.declinedReason || bimiSummary.details || 'Declined by provider policy'}.`,
      technicalDetails: bimiSummary.details || `bimi=${bimiSummary.result}`,
      relatedHeader: 'Authentication-Results (bimi=...)',
      fixRecommendation:
        'Common reasons for bimi=skipped or bimi=fail include low domain sender reputation in Google Postmaster Tools, unverified VMC certificate chain, or missing VMC PEM authority (a= tag in DNS).',
    });
  }

  // Add the Postmaster Tools & Bulk Stream Possible Checklist Guide
  guides.push({
    step: guides.length + 1,
    title: 'Possible Checklist: Postmaster Tools & Bulk Stream Hygiene',
    description: GOOGLE_REPUTATION_CLAUSE,
  });

  // ==========================================
  // WARNING: SPF Softfail or Missing Alignment
  // ==========================================
  if (spfSummary.result === 'softfail' || spfSummary.result === 'fail') {
    blockers.push({
      id: 'spf-softfail-warning',
      severity: 'warning',
      title: `SPF Evaluation Warning (${spfSummary.result.toUpperCase()})`,
      description:
        `SPF returned "${spfSummary.result}". While DMARC can still pass if DKIM is aligned and verified, any failure in DKIM will cause complete DMARC failure when SPF fails.`,
      technicalDetails: spfSummary.details || `spf=${spfSummary.result}`,
      relatedHeader: 'Received-SPF / Authentication-Results',
      fixRecommendation:
        'Add the sending mail server IP to your domain SPF record (v=spf1 ...).',
    });
  }

  // Determine overall BIMI Verdict from Header Inspection
  let bimiStatusVerdict: EmailHeaderAnalysisResult['bimiStatusVerdict'] = 'permitted';
  let bimiVerdictTitle = 'BIMI Permitted: No Header Blockers Detected';
  let bimiVerdictDescription =
    'The received email header passed authentication checks (DMARC, DKIM, and SPF) without fatal BIMI blockers. Mailbox providers may render the logo and blue checkmark depending on your domain DNS BIMI record, VMC Subject Mark Type (OID 1.3.6.1.4.1.53087.1.13), and sender reputation.';

  const fatalCount = blockers.filter(b => b.severity === 'fatal-blocker').length;
  const warningCount = blockers.filter(b => b.severity === 'warning').length;

  if (fatalCount > 0) {
    bimiStatusVerdict = 'blocked';
    bimiVerdictTitle = `BIMI BLOCKED: ${fatalCount} Fatal Header Obstacle(s) Detected`;
    bimiVerdictDescription =
      'This received email CANNOT display a Verified Mark Certificate (VMC) or BIMI avatar. The email failed critical authentication checks (such as DMARC failure, unaligned DKIM, or provider declination).';
  } else if (warningCount > 0) {
    bimiStatusVerdict = 'warning';
    bimiVerdictTitle = 'BIMI Allowed with Warnings (Review Recommended)';
    bimiVerdictDescription =
      'No fatal blockers were found, but minor warnings (such as SPF softfail/fail) were detected. As long as DMARC passes with aligned DKIM, BIMI can still function.';
  }

  return {
    fromHeader,
    fromDomain,
    returnPath,
    returnPathDomain,
    subject,
    date,
    messageId,
    receivingMta,
    contentAlteredDetected,
    googleReputationClause: GOOGLE_REPUTATION_CLAUSE,
    authSummary,
    blockers,
    bimiStatusVerdict,
    bimiVerdictTitle,
    bimiVerdictDescription,
    rawHeadersParsedCount: parsedHeaders.length,
    parsedHeaders,
    guides: guides.map((g, idx) => ({ ...g, step: idx + 1 })),
  };
}

/**
 * Sub-parsers for Authentication-Results tags
 */
function parseSpfFromHeaders(
  text: string,
  fromDomain: string,
  returnPathDomain: string
): AuthResultsSummary['spf'] {
  let result: AuthResultsSummary['spf']['result'] = 'unknown';
  let domain = returnPathDomain || '';
  let details = '';

  const spfMatch = text.match(/\bspf=([a-z]+)([^;]*)/i);
  if (spfMatch) {
    const rawRes = spfMatch[1].toLowerCase();
    if (['pass', 'fail', 'softfail', 'neutral', 'none', 'temperror', 'permerror'].includes(rawRes)) {
      result = rawRes as any;
    }
    details = (spfMatch[0] || '').trim();

    const domainMatch = spfMatch[2].match(/smtp\.mailfrom="?([^"\s;]+)"?/i);
    if (domainMatch) {
      domain = domainMatch[1].replace(/["']/g, '').replace(/.*@/, '').toLowerCase();
    }
  }

  const alignedWithFrom = Boolean(
    fromDomain &&
      domain &&
      (fromDomain.toLowerCase() === domain.toLowerCase() ||
        domain.toLowerCase().endsWith('.' + fromDomain.toLowerCase()))
  );

  return {
    result,
    domain,
    details,
    alignedWithFrom,
  };
}

function parseDkimFromHeaders(
  text: string,
  fromDomain: string,
  rawSignaturesCount: number
): AuthResultsSummary['dkim'] {
  let result: AuthResultsSummary['dkim']['result'] = 'unknown';
  let domain = '';
  let selector = '';
  let bodyHashStatus: AuthResultsSummary['dkim']['bodyHashStatus'] = 'unknown';
  let details = '';

  const dkimMatch = text.match(/\bdkim=([a-z]+)([^;]*)/i);
  if (dkimMatch) {
    const rawRes = dkimMatch[1].toLowerCase();
    if (['pass', 'fail', 'none', 'temperror', 'permerror'].includes(rawRes)) {
      result = rawRes as any;
    }
    details = (dkimMatch[0] || '').trim();

    // Check for body hash mismatch in dkim details
    if (/body hash/i.test(dkimMatch[2]) || /bodyhash/i.test(dkimMatch[2])) {
      bodyHashStatus = 'mismatch';
    } else if (result === 'pass') {
      bodyHashStatus = 'verified';
    }

    const domainMatch = dkimMatch[2].match(/header\.[id]=@?([^\s;]+)/i);
    if (domainMatch) {
      domain = domainMatch[1].toLowerCase();
    }

    const selectorMatch = dkimMatch[2].match(/header\.s=([^\s;]+)/i);
    if (selectorMatch) {
      selector = selectorMatch[1];
    }
  }

  const alignedWithFrom = Boolean(
    fromDomain &&
      domain &&
      (fromDomain.toLowerCase() === domain.toLowerCase() ||
        domain.toLowerCase().endsWith('.' + fromDomain.toLowerCase()))
  );

  return {
    result,
    domain,
    selector,
    bodyHashStatus,
    details,
    alignedWithFrom,
    rawSignaturesCount,
  };
}

function parseDmarcFromHeaders(text: string, fromDomain: string): AuthResultsSummary['dmarc'] {
  let result: AuthResultsSummary['dmarc']['result'] = 'unknown';
  let policy = '';
  let domain = fromDomain;
  let details = '';

  const dmarcMatch = text.match(/\bdmarc=([a-z]+)([^;]*)/i);
  if (dmarcMatch) {
    const rawRes = dmarcMatch[1].toLowerCase();
    if (['pass', 'fail', 'none', 'temperror', 'permerror'].includes(rawRes)) {
      result = rawRes as any;
    }
    details = (dmarcMatch[0] || '').trim();

    const pMatch = dmarcMatch[2].match(/p=([a-z]+)/i);
    if (pMatch) {
      policy = pMatch[1].toLowerCase();
    }

    const dMatch = dmarcMatch[2].match(/header\.from=([^\s;]+)/i);
    if (dMatch) {
      domain = dMatch[1].toLowerCase();
    }
  }

  return {
    result,
    policy,
    domain,
    details,
  };
}

function parseArcFromHeaders(
  text: string,
  arcSeals: string[],
  arcMsgSigs: string[],
  instanceCount: number
): AuthResultsSummary['arc'] {
  let result: AuthResultsSummary['arc']['result'] = 'none';
  let sealStatus: AuthResultsSummary['arc']['sealStatus'] = 'none';
  let messageSignatureStatus: AuthResultsSummary['arc']['messageSignatureStatus'] = 'none';
  let bodyHashMismatchDetected = false;
  let details = '';

  const arcMatch = text.match(/\barc=([a-z]+)([^;]*)/i);
  if (arcMatch) {
    const rawRes = arcMatch[1].toLowerCase();
    if (['pass', 'fail', 'none'].includes(rawRes)) {
      result = rawRes as any;
    }
    details = (arcMatch[0] || '').trim();

    if (/body hash/i.test(arcMatch[2])) {
      bodyHashMismatchDetected = true;
    }
  }

  // Inspect ARC-Seal headers (cv=pass vs cv=fail)
  if (arcSeals.length > 0) {
    const lastSeal = arcSeals[arcSeals.length - 1];
    if (/cv=fail/i.test(lastSeal)) {
      sealStatus = 'fail';
      result = 'fail';
      details += ' [ARC-Seal cv=fail]';
    } else if (/cv=pass/i.test(lastSeal)) {
      sealStatus = 'pass';
    }
  }

  // Inspect ARC-Message-Signature headers
  if (arcMsgSigs.length > 0) {
    messageSignatureStatus = 'pass';
  }

  return {
    result,
    sealStatus,
    messageSignatureStatus,
    bodyHashMismatchDetected,
    details,
    instanceCount: Math.max(instanceCount, arcSeals.length),
  };
}

function parseBimiFromHeaders(text: string): AuthResultsSummary['bimi'] {
  let result: AuthResultsSummary['bimi']['result'] = 'none';
  let selector = '';
  let indicatorHash = '';
  let declinedReason = '';
  let details = '';

  const bimiMatch = text.match(/\bbimi=([a-z]+)([^;]*)/i);
  if (bimiMatch) {
    const rawRes = bimiMatch[1].toLowerCase();
    if (['pass', 'fail', 'skipped', 'none'].includes(rawRes)) {
      result = rawRes as any;
    }
    details = (bimiMatch[0] || '').trim();

    const reasonMatch = bimiMatch[2].match(/\(([^)]+)\)/);
    if (reasonMatch) {
      declinedReason = reasonMatch[1].trim();
    }

    const selMatch = bimiMatch[2].match(/header\.selector=([^\s;]+)/i);
    if (selMatch) {
      selector = selMatch[1];
    }
  }

  return {
    result,
    selector,
    indicatorHash,
    declinedReason,
    details,
  };
}
