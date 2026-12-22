import {
  BIMIResult,
  DKIMResult,
  DMARCResult,
  DomainInspectionResult,
  SPFResult,
  StepGuide,
  VmcSubjectDnCheck,
} from '../types';

/**
 * Fetch TXT records via local backend proxy with fallbacks to Google and Cloudflare DoH
 */
export async function queryDnsTxt(domain: string): Promise<string[]> {
  const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!cleanDomain) return [];

  // Try 1: Local server backend API
  try {
    const res = await fetch(`/api/dns?name=${encodeURIComponent(cleanDomain)}&type=TXT`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.records) && data.records.length > 0) {
        return data.records;
      }
    }
  } catch (e) {
    console.warn('Backend DNS query failed, falling back to DoH:', e);
  }

  // Try 2: Google DNS over HTTPS
  try {
    const googleRes = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(cleanDomain)}&type=TXT`);
    if (googleRes.ok) {
      const gData = await googleRes.json();
      if (gData.Answer && Array.isArray(gData.Answer)) {
        return gData.Answer.map((ans: any) => {
          // Google DNS TXT data is wrapped in quotes
          const raw = ans.data || '';
          return raw.replace(/^"|"$/g, '').replace(/"\s*"/g, '');
        });
      }
    }
  } catch (e) {
    console.warn('Google DoH failed:', e);
  }

  // Try 3: Cloudflare DNS over HTTPS
  try {
    const cfRes = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(cleanDomain)}&type=TXT`, {
      headers: { Accept: 'application/dns-json' },
    });
    if (cfRes.ok) {
      const cfData = await cfRes.json();
      if (cfData.Answer && Array.isArray(cfData.Answer)) {
        return cfData.Answer.map((ans: any) => {
          const raw = ans.data || '';
          return raw.replace(/^"|"$/g, '').replace(/"\s*"/g, '');
        });
      }
    }
  } catch (e) {
    console.warn('Cloudflare DoH failed:', e);
  }

  return [];
}

/**
 * 1. SPF Inspection
 */
export function analyzeSPF(domain: string, records: string[]): SPFResult {
  const spfRecords = records.filter(r => r.trim().startsWith('v=spf1') || r.trim().includes('v=spf1 '));

  if (spfRecords.length === 0) {
    const guides: StepGuide[] = [
      {
        step: 1,
        title: 'Create an SPF TXT Record',
        description: 'Log in to your DNS provider (Cloudflare, AWS Route 53, GoDaddy, etc.) and create a new TXT record at the root domain.',
        commandOrSnippet: `${domain}. IN TXT "v=spf1 include:_spf.google.com ~all"`,
        snippetType: 'dns',
      },
      {
        step: 2,
        title: 'Specify All Legitimate Sending Mail Servers',
        description: 'Add your email service providers (e.g. Google Workspace `include:_spf.google.com`, Microsoft 365 `include:spf.protection.outlook.com`, SendGrid, Mailchimp).',
      },
      {
        step: 3,
        title: 'Enforce a Hard or Soft Fail Policy',
        description: 'Conclude your SPF record with `~all` (soft fail) or `-all` (hard fail). Do not use `?all` or `+all`.',
      },
    ];

    return {
      status: 'fail',
      rawRecord: null,
      exists: false,
      versionValid: false,
      lookupCount: 0,
      qualifier: 'none',
      multipleRecordsFound: false,
      allRecords: [],
      issues: ['No SPF (v=spf1) record was found for this domain.'],
      recommendations: [
        'SPF is mandatory for BIMI/VMC email authentication.',
        'Publish a TXT record starting with "v=spf1" and terminating with "~all" or "-all".',
      ],
      guides,
    };
  }

  const primaryRecord = spfRecords[0].trim();
  const multipleRecordsFound = spfRecords.length > 1;
  const issues: string[] = [];
  const recommendations: string[] = [];
  const guides: StepGuide[] = [];

  if (multipleRecordsFound) {
    issues.push(`Multiple SPF records detected (${spfRecords.length}). RFC 7208 Section 3.2 strictly forbids more than one SPF record; receivers will return a PermError!`);
    recommendations.push('Merge all your SPF records into a single consolidated record.');
    guides.push({
      step: 1,
      title: 'Consolidate Duplicate SPF Records',
      description: 'Find all existing TXT records starting with "v=spf1" in your DNS editor and combine all "include:", "ip4:", and "ip6:" mechanisms into a single record.',
      commandOrSnippet: `v=spf1 include:service1.com include:service2.com ip4:192.0.2.1 ~all`,
      snippetType: 'dns',
    });
  }

  // Count DNS lookups (RFC 7208 max 10 lookups)
  const tokens = primaryRecord.split(/\s+/);
  let lookupCount = 0;
  for (const token of tokens) {
    if (
      token.startsWith('include:') ||
      token.startsWith('a:') ||
      token === 'a' ||
      token.startsWith('mx:') ||
      token === 'mx' ||
      token.startsWith('ptr:') ||
      token === 'ptr' ||
      token.startsWith('exists:') ||
      token.startsWith('redirect=')
    ) {
      lookupCount++;
    }
  }

  if (lookupCount > 10) {
    issues.push(`SPF exceeds the 10 DNS lookup limit (found ~${lookupCount} lookup mechanisms). This causes PermError failures in email receivers.`);
    recommendations.push('Flatten or optimize your SPF record to stay below 10 DNS lookups.');
    guides.push({
      step: 2,
      title: 'Flatten SPF Lookups',
      description: 'Remove deprecated services or use SPF flattening tools / IP address ranges instead of nested includes.',
    });
  }

  // Check qualifier
  let qualifier: SPFResult['qualifier'] = 'none';
  const allMechanism = tokens.find(t => t.endsWith('all'));

  if (allMechanism === '-all') {
    qualifier = 'fail';
  } else if (allMechanism === '~all') {
    qualifier = 'softfail';
  } else if (allMechanism === '?all') {
    qualifier = 'neutral';
    issues.push('SPF ends with "?all" (Neutral). While syntactically valid, strict DMARC/BIMI deployments recommend "-all" (Fail) or "~all" (SoftFail).');
    recommendations.push('Change "?all" to "~all" or "-all".');
  } else if (allMechanism === '+all') {
    qualifier = 'pass';
    issues.push('CRITICAL SECURITY RISK: SPF ends with "+all", allowing ANY server on the internet to send mail pretending to be your domain.');
    recommendations.push('Immediately change "+all" to "-all" or "~all".');
  } else {
    issues.push('No terminal "all" mechanism found (e.g. "~all" or "-all").');
    recommendations.push('Append "~all" or "-all" to end of the SPF record.');
  }

  // Status computation
  let status: SPFResult['status'] = 'pass';
  if (multipleRecordsFound || qualifier === 'pass' || lookupCount > 10) {
    status = 'fail';
  } else if (qualifier === 'neutral' || qualifier === 'none' || lookupCount > 8) {
    status = 'warning';
  }

  return {
    status,
    rawRecord: primaryRecord,
    exists: true,
    versionValid: true,
    lookupCount,
    qualifier,
    multipleRecordsFound,
    allRecords: spfRecords,
    issues,
    recommendations,
    guides,
  };
}

/**
 * 2. DKIM Inspection
 */
export async function analyzeDKIM(domain: string, preferredSelector?: string): Promise<DKIMResult> {
  const commonSelectors = preferredSelector
    ? [preferredSelector.trim()]
    : ['default', 'google', 'k1', 's1', 'selector1', 'mail', 'k2', 'smtp', 'dkim'];

  let matchedSelector = '';
  let rawRecord: string | null = null;
  const tested: string[] = [];

  for (const selector of commonSelectors) {
    if (!selector) continue;
    tested.push(selector);
    const host = `${selector}._domainkey.${domain}`;
    const txts = await queryDnsTxt(host);
    const dkimRecord = txts.find(t => t.includes('v=DKIM1') || t.includes('p='));
    if (dkimRecord) {
      matchedSelector = selector;
      rawRecord = dkimRecord;
      break;
    }
  }

  if (!rawRecord) {
    return {
      status: 'warning',
      selector: preferredSelector || 'default',
      rawRecord: null,
      exists: false,
      keyType: 'unknown',
      keyLengthBits: null,
      testedSelectors: tested,
      issues: [
        preferredSelector
          ? `No DKIM record found at selector "${preferredSelector}._domainkey.${domain}".`
          : `No DKIM record detected on standard selectors (${tested.slice(0, 5).join(', ')}). A custom selector may be in use by your mail provider.`,
      ],
      recommendations: [
        'DKIM alignment is required for BIMI/VMC. If you use a custom DKIM selector (e.g. from Google Workspace, Microsoft 365, Mailgun, SendGrid), specify it in the selector input above.',
      ],
      guides: [
        {
          step: 1,
          title: 'Obtain DKIM Selector & Key from Mail Provider',
          description: 'In your Google Workspace Admin Console, Microsoft 365 Admin, or ESP settings, navigate to Email Authentication -> DKIM to retrieve your active selector and public key (1024-bit is accepted for BIMI; 2048-bit is optional).',
        },
        {
          step: 2,
          title: 'Publish DKIM TXT Record',
          description: `Add a TXT record at "<selector>._domainkey.${domain}" with the value provided by your email host.`,
          commandOrSnippet: `selector1._domainkey.${domain}. IN TXT "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA..."`,
          snippetType: 'dns',
        },
        {
          step: 3,
          title: 'Activate DKIM Signing',
          description: 'Return to your email provider admin console and click "Start Authentication / Activate DKIM".',
        },
      ],
    };
  }

  // Parse DKIM fields
  const keyTypeMatch = rawRecord.match(/k=([a-zA-Z0-9]+)/i);
  const keyType = keyTypeMatch ? keyTypeMatch[1].toLowerCase() : 'rsa';

  const pMatch = rawRecord.match(/p=([A-Za-z0-9+/=]+)/);
  let keyLengthBits: number | null = null;
  const issues: string[] = [];
  const recommendations: string[] = [];
  const guides: StepGuide[] = [];

  if (pMatch && pMatch[1]) {
    const base64Len = pMatch[1].length;
    // Standard RSA 1024-bit public key base64 length is ~216 chars
    // Standard RSA 2048-bit public key base64 length is ~392 chars
    if (base64Len >= 360) {
      keyLengthBits = 2048;
    } else if (base64Len >= 180) {
      keyLengthBits = 1024;
    } else {
      keyLengthBits = Math.round(base64Len * 6 / 8 * 8);
    }
  }

  let status: DKIMResult['status'] = 'pass';

  if (!pMatch || !pMatch[1]) {
    status = 'fail';
    issues.push('DKIM record has an empty or missing public key "p=" parameter.');
    recommendations.push('Re-publish the complete public key from your mail host.');
  }

  return {
    status,
    selector: matchedSelector,
    rawRecord,
    exists: true,
    keyType,
    keyLengthBits,
    testedSelectors: tested,
    issues,
    recommendations,
    guides,
  };
}

/**
 * 3. DMARC Inspection (Strict VMC Requirements)
 */
export async function analyzeDMARC(domain: string): Promise<DMARCResult> {
  const dmarcHost = `_dmarc.${domain}`;
  const txts = await queryDnsTxt(dmarcHost);
  const dmarcRecord = txts.find(t => t.trim().startsWith('v=DMARC1'));

  if (!dmarcRecord) {
    const guides: StepGuide[] = [
      {
        step: 1,
        title: 'Publish DMARC Record for BIMI / VMC',
        description: `BIMI and VMC strictly require a DMARC record at "_dmarc.${domain}" with an enforcement policy of "quarantine" (with pct=100) or "reject". "p=none" will NOT work for VMC.`,
        commandOrSnippet: `_dmarc.${domain}. IN TXT "v=DMARC1; p=reject; pct=100; rua=mailto:dmarc-reports@${domain}; aspf=r; adkim=r;"`,
        snippetType: 'dns',
      },
      {
        step: 2,
        title: 'Include Aggregate Reporting (rua)',
        description: 'Provide an active mailbox or DMARC reporting service (Valimail, Postmark, EasyDMARC, etc.) to receive XML feedback reports.',
      },
    ];

    return {
      status: 'fail',
      rawRecord: null,
      exists: false,
      policy: 'missing',
      pct: 0,
      rua: [],
      ruf: [],
      bimiEligible: false,
      issues: [
        `No DMARC record found at "${dmarcHost}".`,
        'BIMI and Verified Mark Certificates (VMC) REQUIRE a strictly enforced DMARC record.',
      ],
      recommendations: [
        'Publish a DMARC TXT record with "p=quarantine" (pct=100) or "p=reject".',
        'Setup aggregate reporting (rua=mailto:...) to monitor authentication alignment.',
      ],
      guides,
    };
  }

  // Parse DMARC tags
  const tags: Record<string, string> = {};
  const pairs = dmarcRecord.split(';');
  for (const pair of pairs) {
    const [rawKey, ...valParts] = pair.split('=');
    if (rawKey && valParts.length > 0) {
      const key = rawKey.trim().toLowerCase();
      const val = valParts.join('=').trim();
      tags[key] = val;
    }
  }

  const policy = (tags['p'] || 'missing').toLowerCase() as DMARCResult['policy'];
  const spPolicy = tags['sp'] ? (tags['sp'].toLowerCase() as DMARCResult['subdomainPolicy']) : undefined;
  const pct = tags['pct'] !== undefined ? parseInt(tags['pct'], 10) : 100; // default pct is 100 per RFC 7489
  const rua = tags['rua'] ? tags['rua'].split(',').map(s => s.trim()) : [];
  const ruf = tags['ruf'] ? tags['ruf'].split(',').map(s => s.trim()) : [];

  const issues: string[] = [];
  const recommendations: string[] = [];
  const guides: StepGuide[] = [];

  let bimiEligible = true;

  // Rule 1: Policy must be quarantine or reject
  if (policy === 'none') {
    bimiEligible = false;
    issues.push('DMARC policy is set to "p=none" (monitoring only). BIMI / VMC strictly PROHIBITS "p=none"; mailbox providers (Google, Apple, Yahoo) will not display your Verified Mark Certificate.');
    recommendations.push('Upgrade your DMARC policy to "p=quarantine" or "p=reject".');
    guides.push({
      step: 1,
      title: 'Upgrade Policy to Quarantine or Reject',
      description: 'Once you have confirmed that legitimate email passes SPF and DKIM alignment, edit your DMARC record to set p=quarantine or p=reject.',
      commandOrSnippet: `_dmarc.${domain}. IN TXT "v=DMARC1; p=reject; pct=100; rua=mailto:dmarc-reports@${domain};"`,
      snippetType: 'dns',
    });
  } else if (policy !== 'quarantine' && policy !== 'reject') {
    bimiEligible = false;
    issues.push(`Unrecognized or invalid DMARC policy "p=${policy}". Must be "quarantine" or "reject".`);
  }

  // Rule 2: If quarantine, pct MUST be 100
  if (policy === 'quarantine' && pct < 100) {
    bimiEligible = false;
    issues.push(`DMARC pct is set to ${pct}%. For BIMI/VMC compliance with "p=quarantine", "pct" MUST be 100 (or omitted). Partial quarantine is disqualified.`);
    recommendations.push('Set pct=100 or remove the pct tag from your DMARC record.');
    guides.push({
      step: 2,
      title: 'Set DMARC pct to 100%',
      description: 'Change pct tag to pct=100 to enforce 100% quarantine.',
      commandOrSnippet: `pct=100`,
      snippetType: 'config',
    });
  }

  // Rule 3: Subdomain policy "sp" must not be none
  if (spPolicy === 'none') {
    bimiEligible = false;
    issues.push('Subdomain policy "sp=none" is configured. BIMI requires that subdomains are also protected with quarantine or reject.');
    recommendations.push('Change sp to "sp=quarantine" or "sp=reject", or remove "sp=" so subdomains inherit the root policy.');
  }

  // Rule 4: Reporting
  if (rua.length === 0) {
    issues.push('No aggregate reporting (rua) tag defined. While not an RFC disqualifier, major mailbox providers strongly mandate rua to verify active compliance monitoring.');
    recommendations.push('Add "rua=mailto:dmarc@yourdomain.com" to receive aggregate reports.');
  }

  const status: DMARCResult['status'] = bimiEligible
    ? (rua.length > 0 ? 'pass' : 'warning')
    : 'fail';

  return {
    status,
    rawRecord: dmarcRecord,
    exists: true,
    policy,
    subdomainPolicy: spPolicy,
    pct: isNaN(pct) ? 100 : pct,
    rua,
    ruf,
    bimiEligible,
    issues,
    recommendations,
    guides,
  };
}

/**
 * 4. BIMI Record Inspection
 */
export async function analyzeBIMI(domain: string, preferredSelector?: string): Promise<BIMIResult> {
  const selector = preferredSelector ? preferredSelector.trim() : 'default';
  const bimiHost = `${selector}._bimi.${domain}`;
  const txts = await queryDnsTxt(bimiHost);
  const bimiRecord = txts.find(t => t.trim().startsWith('v=BIMI1'));

  if (!bimiRecord) {
    const guides: StepGuide[] = [
      {
        step: 1,
        title: 'Obtain an SVG Tiny P/S Logo',
        description: 'Design or convert your company trademark logo into the SVG Tiny Portable/Secure format. Use the SVG Validator tool in this app to ensure compliance.',
      },
      {
        step: 2,
        title: 'Obtain a Verified Mark Certificate (VMC)',
        description: 'Apply for a VMC through an authorized Certificate Authority (DigiCert or Entrust). You will need a registered trademark with an official intellectual property office.',
      },
      {
        step: 3,
        title: 'Publish BIMI DNS TXT Record',
        description: `Publish a TXT record at "${bimiHost}" with both the logo URL (l=) and the VMC certificate PEM URL (a=).`,
        commandOrSnippet: `${bimiHost}. IN TXT "v=BIMI1; l=https://${domain}/bimi/logo.svg; a=https://${domain}/bimi/certificate.pem;"`,
        snippetType: 'dns',
      },
    ];

    return {
      status: 'fail',
      selector,
      rawRecord: null,
      exists: false,
      version: null,
      logoUrl: null,
      vmcCertUrl: null,
      isHttpsLogo: false,
      isHttpsCert: false,
      vmcStatus: 'missing',
      issues: [
        `No BIMI record found at "${bimiHost}".`,
        'Mailbox providers will not display your logo without a valid BIMI record.',
      ],
      recommendations: [
        `Create a TXT record at "${bimiHost}".`,
        'Both "l=" (HTTPS SVG) and "a=" (HTTPS VMC Certificate) must be defined for Gmail and Apple Mail support.',
      ],
      guides,
    };
  }

  // Parse BIMI record tags
  const tags: Record<string, string> = {};
  const pairs = bimiRecord.split(';');
  for (const pair of pairs) {
    const [rawKey, ...valParts] = pair.split('=');
    if (rawKey && valParts.length > 0) {
      const key = rawKey.trim().toLowerCase();
      const val = valParts.join('=').trim();
      tags[key] = val;
    }
  }

  const version = tags['v'] || null;
  const logoUrl = tags['l'] || null;
  const vmcCertUrl = tags['a'] || null;

  const isHttpsLogo = logoUrl ? logoUrl.startsWith('https://') : false;
  const isHttpsCert = vmcCertUrl ? vmcCertUrl.startsWith('https://') : false;

  const issues: string[] = [];
  const recommendations: string[] = [];
  const guides: StepGuide[] = [];

  let vmcStatus: BIMIResult['vmcStatus'] = 'missing';

  if (!logoUrl) {
    issues.push('BIMI record is missing the required "l=" (logo URL) tag.');
    recommendations.push('Add "l=https://.../logo.svg" pointing to your hosted SVG Tiny P/S logo.');
  } else if (!isHttpsLogo) {
    issues.push(`Logo URL "${logoUrl}" does not use HTTPS. Insecure HTTP is strictly rejected by BIMI.`);
    recommendations.push('Host the SVG file on a secure HTTPS server with valid SSL/TLS certificate.');
  }

  if (!vmcCertUrl || vmcCertUrl === '') {
    vmcStatus = 'self-asserted';
    issues.push('BIMI record has no Verified Mark Certificate (a= tag is empty or absent). This is a "self-asserted" BIMI record.');
    recommendations.push('Google (Gmail) and Apple Mail REQUIRE a Verified Mark Certificate (VMC) to display your brand logo and verified checkmark. Self-asserted logos only work in Yahoo/Fastmail.');
    guides.push({
      step: 1,
      title: 'Acquire a Verified Mark Certificate (VMC)',
      description: 'Contact DigiCert or Entrust to validate your trademark and issue a VMC certificate PEM chain.',
    });
    guides.push({
      step: 2,
      title: 'Add "a=" Tag to BIMI Record',
      description: 'Host the certificate PEM file on your HTTPS server and reference it in the "a=" parameter.',
      commandOrSnippet: `${bimiHost}. IN TXT "v=BIMI1; l=${logoUrl || `https://${domain}/logo.svg`}; a=https://${domain}/vmc-certificate.pem;"`,
      snippetType: 'dns',
    });
  } else if (!isHttpsCert) {
    vmcStatus = 'invalid';
    issues.push(`VMC Certificate URL "${vmcCertUrl}" does not use HTTPS. The certificate must be served via HTTPS.`);
    recommendations.push('Update the "a=" URL to use HTTPS.');
  } else {
    vmcStatus = 'vmc-configured';
  }

  let vmcSubjectDn: VmcSubjectDnCheck | undefined = undefined;

  let status: BIMIResult['status'] = 'pass';
  if (!logoUrl || !isHttpsLogo) {
    status = 'fail';
  } else if (vmcStatus === 'self-asserted') {
    status = 'warning';
  } else if (vmcStatus === 'invalid') {
    status = 'fail';
  }

  // Advisory Checklist: Inspect VMC Subject DN for Gmail-preferred O, L, ST, C & Mark Type OID
  if (vmcStatus === 'vmc-configured' && vmcCertUrl && isHttpsCert) {
    try {
      const vmcRes = await fetch('/api/inspect-vmc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: vmcCertUrl }),
      });
      if (vmcRes.ok) {
        const vmcData = await vmcRes.json();
        vmcSubjectDn = {
          organization: vmcData.subjectAttributes?.organization || { present: false },
          locality: vmcData.subjectAttributes?.locality || { present: false },
          stateOrProvince: vmcData.subjectAttributes?.stateOrProvince || { present: false },
          country: vmcData.subjectAttributes?.country || { present: false },
          markType: vmcData.markType ?? null,
          markTypeOid: vmcData.markTypeOid || '1.3.6.1.4.1.53087.1.13',
          blueCheckmarkEligible: Boolean(vmcData.blueCheckmarkEligible),
          allRequiredPresent: Boolean(vmcData.allRequiredPresent),
          googleGmailCompliant: Boolean(vmcData.googleGmailCompliant),
          missingAttributes: vmcData.missingAttributes || [],
          rawSubject: vmcData.rawSubject,
          issuer: vmcData.issuer,
          validFrom: vmcData.validFrom,
          validTo: vmcData.validTo,
          serialNumber: vmcData.serialNumber,
          markTypeOid: vmcData.markTypeOid,
          markType: vmcData.markType,
          blueCheckmarkEligible: Boolean(vmcData.blueCheckmarkEligible),
          message: vmcData.message,
        };

        if (!vmcData.allRequiredPresent) {
          issues.push(
            `VMC Subject DN Incomplete (Gmail-Preferred Advisory Check): A Gmail Subject Matter Expert advised including Organization (O), Locality (L), State/Province (ST), and Country (C) in the VMC Subject DN, though Google has not published an official requirement. Missing: [${vmcData.missingAttributes.join(', ')}].`
          );
          recommendations.push(
            `Consider asking your Certificate Authority (DigiCert, Entrust, Sectigo, etc.) to re-issue your VMC certificate with all 4 Gmail-preferred Subject DN fields (${vmcData.missingAttributes.join(', ')}).`
          );
          guides.push({
            step: guides.length + 1,
            title: 'Optional: Re-issue VMC Certificate with Complete Subject DN (O, L, ST, C)',
            description: `Based on advisory guidance preferred by Gmail (not officially documented by Google), consider including Organization (O), Locality (L), State/Province (ST), and Country (C) in the Subject Distinguished Name. Currently missing: ${vmcData.missingAttributes.join(', ')}.`,
          });
          status = 'warning';
        }

        if (!vmcData.blueCheckmarkEligible) {
          const detectedLabel = vmcData.markType ? `"${vmcData.markType}"` : 'Not Found';
          issues.push(
            `Mark Type Check (OID 1.3.6.1.4.1.53087.1.13 = ${detectedLabel}): Gmail only displays the blue verified checkmark for "Registered Mark" or "Government Mark" Verified Mark Certificates. "Prior Use Mark" and "Modified Registered Mark" do not receive the blue checkmark.`
          );
          recommendations.push(
            'To qualify for the Gmail blue verified checkmark, use a VMC issued with Subject OID 1.3.6.1.4.1.53087.1.13 set to "Registered Mark" or "Government Mark".'
          );
        }
      } else {
        const errData = await vmcRes.json().catch(() => ({}));
        const errMsg = errData?.error || `HTTP ${vmcRes.status} while fetching VMC PEM`;
        issues.push(`Unable to fetch or parse VMC PEM certificate from "${vmcCertUrl}": ${errMsg}.`);
        recommendations.push('Verify the VMC PEM URL is publicly accessible without bot-blocking or WAF challenges (such as HTTP 403).');
        status = 'warning';
      }
    } catch (e: any) {
      issues.push(`Network error while inspecting VMC PEM certificate: ${e?.message || 'Unknown error'}.`);
      status = 'warning';
    }
  }

  return {
    status,
    selector,
    rawRecord: bimiRecord,
    exists: true,
    version,
    logoUrl,
    vmcCertUrl,
    isHttpsLogo,
    isHttpsCert,
    vmcStatus,
    vmcSubjectDn,
    issues,
    recommendations,
    guides,
  };
}

/**
 * Full domain inspection combining all 4 checks
 */
export async function inspectDomain(domain: string, preferredDkimSelector?: string): Promise<DomainInspectionResult> {
  const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

  // 1. Fetch root TXT records for SPF
  const rootTxts = await queryDnsTxt(cleanDomain);
  const spf = analyzeSPF(cleanDomain, rootTxts);

  // 2. Inspect DKIM
  const dkim = await analyzeDKIM(cleanDomain, preferredDkimSelector);

  // 3. Inspect DMARC
  const dmarc = await analyzeDMARC(cleanDomain);

  // 4. Inspect BIMI
  const bimi = await analyzeBIMI(cleanDomain);

  // Calculate overall score & status
  let score = 0;
  if (spf.status === 'pass') score += 25;
  else if (spf.status === 'warning') score += 15;

  if (dkim.status === 'pass') score += 25;
  else if (dkim.status === 'warning') score += 15;

  if (dmarc.status === 'pass' && dmarc.bimiEligible) score += 25;
  else if (dmarc.status === 'warning' && dmarc.bimiEligible) score += 20;

  if (bimi.status === 'pass' && bimi.vmcStatus === 'vmc-configured') score += 25;
  else if (bimi.status === 'warning' || bimi.vmcStatus === 'self-asserted') score += 15;

  let overallStatus: DomainInspectionResult['overallStatus'] = 'not-eligible';
  if (
    spf.status === 'pass' &&
    dkim.status === 'pass' &&
    dmarc.status === 'pass' &&
    dmarc.bimiEligible &&
    bimi.status === 'pass' &&
    bimi.vmcStatus === 'vmc-configured'
  ) {
    overallStatus = 'eligible';
  } else if (dmarc.bimiEligible || bimi.exists || spf.status === 'pass' || dkim.status === 'pass') {
    overallStatus = 'partially-ready';
  }

  return {
    domain: cleanDomain,
    timestamp: new Date().toISOString(),
    overallStatus,
    overallScore: score,
    spf,
    dkim,
    dmarc,
    bimi,
  };
}
