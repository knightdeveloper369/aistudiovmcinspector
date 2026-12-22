import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dns from 'dns/promises';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

function isPrivateOrLocalHost(host: string): boolean {
  const h = host.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.startsWith('10.') ||
    h.startsWith('192.168.') ||
    h.startsWith('169.254.') ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  const match172 = h.match(/^172\.(\d+)\./);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  return false;
}

async function startServer() {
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
        // resolveTxt returns string[][] where each entry can be chunked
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
      // Return structured response even on not-found (NXDOMAIN / ENODATA)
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

      // Enforce protocol
      if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
        return res.status(400).json({ error: 'Only HTTP and HTTPS URLs are allowed' });
      }

      // Basic SSRF protection - disallow localhost and private IP ranges
      if (isPrivateOrLocalHost(parsedUrl.hostname)) {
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

        if (isPrivateOrLocalHost(parsedUrl.hostname)) {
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

      // Extract first certificate block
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

      // Parse an OID dotted string into its DER content bytes (without tag/length)
      const encodeOidBytes = (oid: string): Buffer => {
        const parts = oid.split('.').map(Number);
        const bytes: number[] = [40 * parts[0] + parts[1]];
        for (let i = 2; i < parts.length; i++) {
          let val = parts[i];
          if (val === 0) {
            bytes.push(0);
          } else {
            const sub: number[] = [];
            while (val > 0) {
              sub.unshift(val & 0x7f);
              val = Math.floor(val / 128);
            }
            for (let j = 0; j < sub.length - 1; j++) {
              sub[j] |= 0x80;
            }
            bytes.push(...sub);
          }
        }
        return Buffer.from(bytes);
      };

      // Extract UTF8String/PrintableString/IA5String/BMPString value immediately following an OID inside DER
      const extractOidStringFromDer = (der: Buffer, oid: string): string | undefined => {
        const oidContent = encodeOidBytes(oid);
        const pattern = Buffer.concat([Buffer.from([0x06, oidContent.length]), oidContent]);
        let searchIdx = 0;
        while (searchIdx < der.length) {
          const pos = der.indexOf(pattern, searchIdx);
          if (pos === -1) break;
          let cursor = pos + pattern.length;
          if (cursor >= der.length) break;
          const tag = der[cursor++];
          if (cursor >= der.length) break;
          let len = der[cursor++];
          if (len & 0x80) {
            const numLenBytes = len & 0x7f;
            if (numLenBytes === 0 || numLenBytes > 4 || cursor + numLenBytes > der.length) {
              searchIdx = pos + 1;
              continue;
            }
            len = 0;
            for (let i = 0; i < numLenBytes; i++) {
              len = (len << 8) | der[cursor++];
            }
          }
          if (cursor + len > der.length) {
            searchIdx = pos + 1;
            continue;
          }
          // Common ASN.1 string tags: UTF8String(0x0c), PrintableString(0x13), T61String(0x14), IA5String(0x16), BMPString(0x1e)
          if (tag === 0x0c || tag === 0x13 || tag === 0x14 || tag === 0x16 || tag === 0x1e) {
            const valBuf = der.subarray(cursor, cursor + len);
            if (tag === 0x1e) {
              // UTF-16BE BMPString
              const chars: string[] = [];
              for (let i = 0; i + 1 < valBuf.length; i += 2) {
                chars.push(String.fromCharCode((valBuf[i] << 8) | valBuf[i + 1]));
              }
              return chars.join('').trim();
            }
            return valBuf.toString('utf8').trim();
          }
          searchIdx = pos + 1;
        }
        return undefined;
      };

      // Extract Subject DN components (Node X509Certificate formats subject with \n delimiters)
      const parseSubjectAttr = (key: string): string | undefined => {
        const escapedKey = key.replace(/\./g, '\\.');
        // Line-based match first
        const lineMatch = rawSubject.match(new RegExp(`(?:^|\\n)${escapedKey}=([^\\n]+)`, 'i'));
        if (lineMatch) {
          return lineMatch[1].replace(/\\,/g, ',').replace(/\\\\/g, '\\').trim();
        }
        // Fallback for comma-separated or slash-separated string
        const fallbackMatch = rawSubject.match(new RegExp(`(?:^|/|,\\s*)${escapedKey}=([^/]+?)(?=[,/]|$)`, 'i'));
        return fallbackMatch ? fallbackMatch[1].replace(/\\,/g, ',').trim() : undefined;
      };

      const organization = parseSubjectAttr('O');
      const locality = parseSubjectAttr('L');
      const stateOrProvince = parseSubjectAttr('ST') || parseSubjectAttr('S');
      const country = parseSubjectAttr('C');

      const MARK_TYPE_OID = '1.3.6.1.4.1.53087.1.13';
      let markType =
        parseSubjectAttr(MARK_TYPE_OID) ||
        parseSubjectAttr('markType') ||
        extractOidStringFromDer(cert.raw, MARK_TYPE_OID);

      // Handle RFC 4514 hex-encoded DER string values (e.g., #0c0f52656769737465726564204d61726b)
      if (markType && /^#[0-9a-f]+$/i.test(markType)) {
        const hexBuf = Buffer.from(markType.slice(1), 'hex');
        if (hexBuf.length >= 2) {
          const valBuf = hexBuf.subarray(2);
          markType = valBuf.toString('utf8').trim();
        }
      }

      const normalizedMarkType = (markType || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const blueCheckmarkEligible =
        normalizedMarkType === 'registered mark' ||
        normalizedMarkType === 'government mark';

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
        markTypeOid: MARK_TYPE_OID,
        markType: markType || null,
        blueCheckmarkEligible,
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
          ? 'VMC certificate Subject DN includes all Gmail-preferred attributes (Org, Locality, State, Country).'
          : `Gmail-Preferred Checklist Incomplete: Missing ${missingAttributes.join(', ')} in Subject DN (advisory requirement).`
      });
    } catch (err: any) {
      return res.status(500).json({
        error: err.message || 'Failed to inspect VMC certificate',
        url
      });
    }
  });

  // Client SPA routing
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VMC Inspector server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
