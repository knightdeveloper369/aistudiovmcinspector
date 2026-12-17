import express from 'express';
import dns from 'dns/promises';

const app = express();
app.use(express.json({ limit: '15mb' }));

// Helper: DNS Resolver with custom fallback
const resolver = new dns.Resolver();
resolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);

// API 1: Query DNS TXT records
app.get('/api/dns', async (req, res) => {
  const hostname = req.query.name as string;
  const type = ((req.query.type as string) || 'TXT').toUpperCase();

  if (!hostname || typeof hostname !== 'string') {
    return res.status(400).json({ error: 'Missing "name" query parameter' });
  }

  const cleanHost = hostname.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

  try {
    if (type === 'TXT') {
      const records = await resolver.resolveTxt(cleanHost);
      const formatted = records.map(chunk => chunk.join(''));
      return res.json({ name: cleanHost, type: 'TXT', records: formatted });
    } else if (type === 'A') {
      const records = await resolver.resolve4(cleanHost);
      return res.json({ name: cleanHost, type: 'A', records });
    } else if (type === 'MX') {
      const records = await resolver.resolveMx(cleanHost);
      return res.json({ name: cleanHost, type: 'MX', records });
    } else {
      return res.status(400).json({ error: `Unsupported record type ${type}` });
    }
  } catch (err: any) {
    const code = err.code || 'UNKNOWN';
    return res.json({
      name: cleanHost,
      type,
      records: [],
      error: code,
      message: err.message || 'No DNS records found'
    });
  }
});

// API 2: Fetch remote hosted SVG securely
app.post('/api/fetch-svg', async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing url in request body' });
  }

  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
      return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are allowed' });
    }

    const host = parsedUrl.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('172.16.') ||
      host.endsWith('.local')
    ) {
      return res.status(403).json({ error: 'Access to private and local network addresses is prohibited' });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const startTime = Date.now();
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'VMC-Inspector/1.0 (BIMI-SVG-Compliance-Checker)',
        'Accept': 'image/svg+xml,image/*,*/*;q=0.8'
      }
    });
    clearTimeout(timeoutId);

    const durationMs = Date.now() - startTime;
    const contentType = response.headers.get('content-type') || '';
    const contentLengthHeader = response.headers.get('content-length');
    const etag = response.headers.get('etag') || '';
    const cacheControl = response.headers.get('cache-control') || '';

    if (!response.ok) {
      return res.status(response.status).json({
        error: `HTTP ${response.status} ${response.statusText}`,
        statusCode: response.status,
        url
      });
    }

    const text = await response.text();
    const sizeBytes = Buffer.byteLength(text, 'utf8');

    return res.json({
      url,
      statusCode: response.status,
      durationMs,
      contentType,
      contentLength: contentLengthHeader ? parseInt(contentLengthHeader, 10) : sizeBytes,
      sizeBytes,
      etag,
      cacheControl,
      content: text
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err.name === 'AbortError' ? 'Request timed out after 10 seconds' : (err.message || 'Failed to fetch SVG'),
      url
    });
  }
});

// API 3: Inspect VMC PEM Certificate and validate Subject DN (Google Gmail Requirement)
app.post('/api/inspect-vmc', async (req, res) => {
  const { url, pemContent } = req.body;
  let pem = pemContent;

  if (!pem && (!url || typeof url !== 'string')) {
    return res.status(400).json({ error: 'Missing "url" or "pemContent" in request body' });
  }

  try {
    if (!pem) {
      const parsedUrl = new URL(url);
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are allowed' });
      }

      const host = parsedUrl.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('172.16.')
      ) {
        return res.status(403).json({ error: 'Access to private network addresses is prohibited' });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) {
        return res.status(response.status).json({
          error: `Failed to fetch VMC certificate: HTTP ${response.status}`,
          url
        });
      }
      pem = await response.text();
    }

    const certMatch = pem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/);
    if (!certMatch) {
      return res.status(400).json({
        error: 'No valid X.509 certificate found in PEM data',
        hasValidPem: false
      });
    }

    const crypto = await import('crypto');
    const cert = new crypto.X509Certificate(certMatch[0]);
    const rawSubject = cert.subject;

    const parseSubjectAttr = (key: string): string | undefined => {
      const lineMatch = rawSubject.match(new RegExp(`(?:^|\\n)${key}=([^\\n]+)`, 'i'));
      if (lineMatch) {
        return lineMatch[1].replace(/\\,/g, ',').replace(/\\\\/g, '\\').trim();
      }
      const fallbackMatch = rawSubject.match(new RegExp(`(?:^|/|,\\s*)${key}=([^/]+?)(?=[,/]|$)`, 'i'));
      return fallbackMatch ? fallbackMatch[1].replace(/\\,/g, ',').trim() : undefined;
    };

    const organization = parseSubjectAttr('O');
    const locality = parseSubjectAttr('L');
    const stateOrProvince = parseSubjectAttr('ST') || parseSubjectAttr('S');
    const country = parseSubjectAttr('C');

    const missingAttributes: string[] = [];
    if (!organization) missingAttributes.push('Organization (O)');
    if (!locality) missingAttributes.push('Locality (L)');
    if (!stateOrProvince) missingAttributes.push('State/Province (ST)');
    if (!country) missingAttributes.push('Country (C)');

    const allRequiredPresent = missingAttributes.length === 0;

    return res.json({
      url,
      hasValidPem: true,
      rawSubject,
      issuer: cert.issuer,
      validFrom: cert.validFrom,
      validTo: cert.validTo,
      serialNumber: cert.serialNumber,
      subjectAttributes: {
        organization: { present: Boolean(organization), value: organization },
        locality: { present: Boolean(locality), value: locality },
        stateOrProvince: { present: Boolean(stateOrProvince), value: stateOrProvince },
        country: { present: Boolean(country), value: country },
      },
      missingAttributes,
      allRequiredPresent,
      googleGmailCompliant: allRequiredPresent,
      status: allRequiredPresent ? 'compliant' : 'non-compliant',
      message: allRequiredPresent
        ? 'VMC certificate Subject DN satisfies Google Gmail requirements (Org, Locality, State, Country present).'
        : `Google Gmail Requirement Violated: Missing ${missingAttributes.join(', ')} in Subject DN.`
    });
  } catch (err: any) {
    return res.status(500).json({
      error: err.message || 'Failed to inspect VMC certificate',
      url
    });
  }
});

export default app;
