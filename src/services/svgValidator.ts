import { SvgRuleCheck, SvgValidationResult } from '../types';

export function validateSvgTinyPs(svgString: string): SvgValidationResult {
  const checks: SvgRuleCheck[] = [];
  const raw = svgString.trim();
  const sizeBytes = new Blob([raw]).size;

  // Trackers
  let hasXmlDecl = false;
  let hasDoctype = false;
  let version = '';
  let baseProfile = '';
  let viewBox = '';
  let isSquare = false;
  let title = '';
  let hasScripts = false;
  let hasStylesheets = false;
  let hasForbiddenElements = false;
  let elementCount = 0;
  let parsedDimensions: { width: number; height: number } | undefined;

  // 1. Check XML Declaration
  if (/^<\?xml\s+version=["']1\.[0-9]["']/i.test(raw)) {
    hasXmlDecl = true;
    checks.push({
      id: 'xml-decl',
      title: 'XML Declaration',
      category: 'structure',
      status: 'pass',
      message: 'Valid XML declaration found at start of file.',
      lineSnippet: raw.slice(0, Math.min(raw.indexOf('>') + 1, 80)),
    });
  } else {
    checks.push({
      id: 'xml-decl',
      title: 'XML Declaration',
      category: 'structure',
      status: 'fail',
      message: 'Missing or malformed XML declaration at start of file.',
      details: 'SVG Tiny P/S requires the file to begin with <?xml version="1.0" encoding="utf-8"?>.',
      fixGuide: 'Add `<?xml version="1.0" encoding="utf-8"?>` as the very first line of your SVG file.',
    });
  }

  // 2. Check DOCTYPE (PROHIBITED)
  if (/<!DOCTYPE/i.test(raw)) {
    hasDoctype = true;
    const doctypeMatch = raw.match(/<!DOCTYPE[^>]+>/i);
    checks.push({
      id: 'doctype-prohibited',
      title: 'Prohibited DOCTYPE Declaration',
      category: 'security',
      status: 'fail',
      message: 'DOCTYPE declaration detected. DOCTYPE is strictly PROHIBITED in SVG Tiny P/S.',
      details: 'DOCTYPE is forbidden by BIMI to eliminate XML External Entity (XXE) vulnerabilities and SSRF vectors.',
      lineSnippet: doctypeMatch ? doctypeMatch[0] : '<!DOCTYPE ...>',
      fixGuide: 'Delete the entire `<!DOCTYPE ...>` block from your SVG file.',
    });
  } else {
    checks.push({
      id: 'doctype-prohibited',
      title: 'No Prohibited DOCTYPE',
      category: 'security',
      status: 'pass',
      message: 'No DOCTYPE declaration found (Compliant with XXE security rule).',
    });
  }

  // Parse with DOMParser
  let doc: Document | null = null;
  let parseError = false;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(raw, 'image/svg+xml');
    const parserErrorNode = doc.querySelector('parsererror');
    if (parserErrorNode) {
      parseError = true;
      checks.push({
        id: 'xml-syntax',
        title: 'XML Syntax Validity',
        category: 'specification',
        status: 'fail',
        message: 'XML Parsing error detected: ' + (parserErrorNode.textContent?.slice(0, 120) || 'Invalid XML syntax'),
        details: 'The SVG must be strictly well-formed XML.',
        fixGuide: 'Check for unclosed tags, unquoted attributes, or invalid characters.',
      });
    }
  } catch (err: any) {
    parseError = true;
    checks.push({
      id: 'xml-syntax',
      title: 'XML Syntax Validity',
      category: 'specification',
      status: 'fail',
      message: 'Fatal XML parser error: ' + (err.message || 'Unknown error'),
      fixGuide: 'Ensure the file is standard well-formed XML.',
    });
  }

  const svgElement = doc?.querySelector('svg');

  if (!svgElement) {
    checks.push({
      id: 'svg-root',
      title: 'Root <svg> Element',
      category: 'structure',
      status: 'fail',
      message: 'No root <svg> element found.',
      fixGuide: 'Ensure your vector file has an <svg> enclosing tag.',
    });

    return assembleResult(false, checks, {
      sizeBytes,
      sizeFormatted: formatBytes(sizeBytes),
      isSquare: false,
      elementCount: 0,
      hasForbiddenElements: true,
      hasStylesheets: false,
      hasScripts: false,
    }, raw);
  }

  // Count elements
  const allElements = doc!.querySelectorAll('*');
  elementCount = allElements.length;

  // 3. Root attributes: version="1.2"
  version = svgElement.getAttribute('version') || '';
  if (version === '1.2') {
    checks.push({
      id: 'svg-version',
      title: 'SVG Version (1.2)',
      category: 'specification',
      status: 'pass',
      message: 'Root <svg> specifies version="1.2".',
    });
  } else {
    checks.push({
      id: 'svg-version',
      title: 'SVG Version (1.2)',
      category: 'specification',
      status: 'fail',
      message: `Invalid SVG version "${version || 'missing'}". BIMI mandates version="1.2".`,
      details: 'Most graphic software exports SVG 1.1 by default. BIMI requires SVG Tiny 1.2.',
      fixGuide: 'Set version="1.2" on the root <svg> tag.',
    });
  }

  // 4. Root attributes: baseProfile="tiny-ps"
  baseProfile = (svgElement.getAttribute('baseProfile') || '').toLowerCase();
  if (baseProfile === 'tiny-ps') {
    checks.push({
      id: 'base-profile',
      title: 'Base Profile (tiny-ps)',
      category: 'specification',
      status: 'pass',
      message: 'Root <svg> specifies baseProfile="tiny-ps".',
    });
  } else if (baseProfile === 'tiny') {
    checks.push({
      id: 'base-profile',
      title: 'Base Profile (tiny-ps)',
      category: 'specification',
      status: 'fail',
      message: 'baseProfile is set to "tiny". BIMI / VMC requires baseProfile="tiny-ps" (Portable/Secure).',
      details: 'The "tiny-ps" profile restricts stylesheets, external references, and scripts.',
      fixGuide: 'Change baseProfile="tiny" to baseProfile="tiny-ps" on the root <svg> tag.',
    });
  } else {
    checks.push({
      id: 'base-profile',
      title: 'Base Profile (tiny-ps)',
      category: 'specification',
      status: 'fail',
      message: `Invalid baseProfile "${baseProfile || 'missing'}". Must be "tiny-ps".`,
      fixGuide: 'Add baseProfile="tiny-ps" attribute to the root <svg> tag.',
    });
  }

  // 5. xmlns check
  const xmlns = svgElement.getAttribute('xmlns');
  if (xmlns === 'http://www.w3.org/2000/svg') {
    checks.push({
      id: 'xmlns-attr',
      title: 'Namespace (xmlns)',
      category: 'specification',
      status: 'pass',
      message: 'Correct XML namespace xmlns="http://www.w3.org/2000/svg".',
    });
  } else {
    checks.push({
      id: 'xmlns-attr',
      title: 'Namespace (xmlns)',
      category: 'specification',
      status: 'fail',
      message: 'Missing or incorrect XML namespace. Must be xmlns="http://www.w3.org/2000/svg".',
      fixGuide: 'Add xmlns="http://www.w3.org/2000/svg" to the root <svg> element.',
    });
  }

  // 6. <title> element inside <svg>
  const titleEl = svgElement.querySelector('title');
  if (titleEl && titleEl.textContent?.trim()) {
    title = titleEl.textContent.trim();
    checks.push({
      id: 'title-element',
      title: '<title> Element',
      category: 'structure',
      status: 'pass',
      message: `<title> element present: "${title}".`,
    });
  } else {
    checks.push({
      id: 'title-element',
      title: '<title> Element',
      category: 'structure',
      status: 'fail',
      message: 'Missing required <title> element inside <svg>.',
      details: 'BIMI and SVG Tiny 1.2 require a <title> element as a direct child of <svg> for brand naming and accessibility.',
      fixGuide: 'Insert `<title>Your Brand Name</title>` directly inside the <svg> opening tag.',
    });
  }

  // 7. viewBox check and 1:1 Square aspect ratio
  viewBox = svgElement.getAttribute('viewBox') || '';
  if (!viewBox) {
    checks.push({
      id: 'viewbox-square',
      title: 'viewBox & Square Aspect Ratio (1:1)',
      category: 'dimensions',
      status: 'fail',
      message: 'Missing required "viewBox" attribute.',
      details: 'BIMI requires a square 1:1 aspect ratio defined via viewBox="minX minY width height" where width === height.',
      fixGuide: 'Add a square viewBox, e.g. viewBox="0 0 500 500".',
    });
  } else {
    const vbParts = viewBox.trim().split(/[\s,]+/).map(Number);
    if (vbParts.length === 4 && !isNaN(vbParts[2]) && !isNaN(vbParts[3])) {
      const vbWidth = vbParts[2];
      const vbHeight = vbParts[3];
      parsedDimensions = { width: vbWidth, height: vbHeight };

      if (vbWidth > 0 && vbHeight > 0 && Math.abs(vbWidth - vbHeight) < 0.001) {
        isSquare = true;
        checks.push({
          id: 'viewbox-square',
          title: 'viewBox & Square Aspect Ratio (1:1)',
          category: 'dimensions',
          status: 'pass',
          message: `Square viewBox verified: ${viewBox} (1:1 aspect ratio: ${vbWidth}x${vbHeight}).`,
        });
      } else {
        isSquare = false;
        checks.push({
          id: 'viewbox-square',
          title: 'viewBox & Square Aspect Ratio (1:1)',
          category: 'dimensions',
          status: 'fail',
          message: `Non-square viewBox: ${vbWidth} x ${vbHeight} (Aspect ratio ${(vbWidth / vbHeight).toFixed(2)}:1). Must be 1:1.`,
          details: 'Mailbox providers display BIMI logos in circular and square avatars. Rectangular logos will be rejected or distorted.',
          fixGuide: `Adjust the canvas or viewBox to square dimensions (e.g. viewBox="0 0 ${Math.max(vbWidth, vbHeight)} ${Math.max(vbWidth, vbHeight)}").`,
        });
      }
    } else {
      checks.push({
        id: 'viewbox-square',
        title: 'viewBox & Square Aspect Ratio (1:1)',
        category: 'dimensions',
        status: 'fail',
        message: `Malformed viewBox attribute: "${viewBox}". Expected 4 numeric values.`,
        fixGuide: 'Format viewBox as 4 numbers: `viewBox="0 0 500 500"`.',
      });
    }
  }

  // 8. FORBIDDEN: <script> elements
  const scriptEls = doc!.querySelectorAll('script');
  if (scriptEls.length > 0 || /<script[\s>]/i.test(raw)) {
    hasScripts = true;
    hasForbiddenElements = true;
    checks.push({
      id: 'no-scripts',
      title: 'Prohibited <script> Elements',
      category: 'security',
      status: 'fail',
      message: `CRITICAL: Found ${scriptEls.length || 1} <script> element(s). Active scripts are prohibited.`,
      details: 'Executable scripts present an arbitrary code execution and XSS risk and will cause instant rejection by email clients.',
      fixGuide: 'Remove all `<script>` tags and embedded JavaScript handlers.',
    });
  } else {
    checks.push({
      id: 'no-scripts',
      title: 'No Executable Scripts',
      category: 'security',
      status: 'pass',
      message: 'Zero <script> tags or active scripting found.',
    });
  }

  // 9. FORBIDDEN: <style> elements (Stylesheets prohibited in SVG-P/S)
  const styleEls = doc!.querySelectorAll('style');
  if (styleEls.length > 0 || /<style[\s>]/i.test(raw)) {
    hasStylesheets = true;
    hasForbiddenElements = true;
    checks.push({
      id: 'no-style-tag',
      title: 'Prohibited <style> Tags (Embedded CSS)',
      category: 'security',
      status: 'fail',
      message: `Found ${styleEls.length || 1} <style> element(s). In SVG Tiny P/S, embedded stylesheets are PROHIBITED.`,
      details: 'SVG-P/S mandates that all visual styling (fill, stroke, opacity, font-family) must be inlined as element presentation attributes (e.g. <path fill="#ff0000" ... />) rather than CSS selectors in a <style> block.',
      fixGuide: 'Convert all CSS rules from the <style> tag into inline presentation attributes (fill, stroke) on each shape, then delete the <style> block.',
    });
  } else {
    checks.push({
      id: 'no-style-tag',
      title: 'No Embedded <style> Tags',
      category: 'specification',
      status: 'pass',
      message: 'No embedded <style> stylesheets found (Styles properly inlined as presentation attributes).',
    });
  }

  // 10. FORBIDDEN: <foreignObject>
  const foreignObjects = doc!.querySelectorAll('foreignObject');
  if (foreignObjects.length > 0 || /<foreignObject/i.test(raw)) {
    hasForbiddenElements = true;
    checks.push({
      id: 'no-foreign-object',
      title: 'Prohibited <foreignObject>',
      category: 'security',
      status: 'fail',
      message: 'Found <foreignObject> tag. Prohibited in SVG Tiny P/S.',
      details: 'foreignObject allows embedding external HTML/DOM content which violates the isolated vector model.',
      fixGuide: 'Remove all <foreignObject> elements.',
    });
  }

  // 11. FORBIDDEN: Raster Images (<image>)
  const imageEls = doc!.querySelectorAll('image');
  if (imageEls.length > 0 || /<image[\s>]/i.test(raw)) {
    hasForbiddenElements = true;
    checks.push({
      id: 'no-raster-images',
      title: 'Prohibited Raster Images (<image>)',
      category: 'specification',
      status: 'fail',
      message: `Found ${imageEls.length || 1} <image> tag(s). Embedded PNG/JPEG/GIF bitmaps are prohibited.`,
      details: 'BIMI requires trademarks to be rendered purely in vector geometry (paths, polygons, rects, circles) for infinite resolution scaling.',
      fixGuide: 'Vectorize all raster images into vector paths (e.g. using trace tool in Illustrator or Inkscape).',
    });
  } else {
    checks.push({
      id: 'no-raster-images',
      title: 'Pure Vector Geometry (No Raster)',
      category: 'specification',
      status: 'pass',
      message: 'No raster bitmap images detected. Graphic is pure vector.',
    });
  }

  // 12. FORBIDDEN: External References (href / xlink:href pointing to external URLs)
  const elementsWithHref = Array.from(doc!.querySelectorAll('[href], [*|href]'));
  let externalRefFound = false;
  let externalRefSample = '';
  for (const el of elementsWithHref) {
    const hrefVal = el.getAttribute('href') || el.getAttribute('xlink:href') || '';
    if (
      hrefVal.startsWith('http://') ||
      hrefVal.startsWith('https://') ||
      hrefVal.startsWith('//') ||
      (hrefVal.startsWith('data:') && !hrefVal.startsWith('#'))
    ) {
      externalRefFound = true;
      externalRefSample = hrefVal;
      break;
    }
  }

  if (externalRefFound || /href=["']https?:\/\//i.test(raw) || /xlink:href=["']https?:\/\//i.test(raw)) {
    hasForbiddenElements = true;
    checks.push({
      id: 'no-external-resources',
      title: 'Prohibited External References',
      category: 'security',
      status: 'fail',
      message: 'Found external reference link: ' + (externalRefSample || 'http/https link'),
      details: 'SVG Tiny P/S logos must be completely self-contained. External fonts, images, or files cannot be loaded.',
      fixGuide: 'Remove external href/xlink:href attributes. Convert any linked fonts to vector outlines (paths).',
    });
  } else {
    checks.push({
      id: 'no-external-resources',
      title: 'Self-Contained (No External URLs)',
      category: 'security',
      status: 'pass',
      message: 'Zero external network links detected. File is fully self-contained.',
    });
  }

  // 13. FORBIDDEN: Animation elements
  const animEls = doc!.querySelectorAll('animate, animateTransform, animateMotion, animateColor, set');
  if (animEls.length > 0 || /<animate/i.test(raw)) {
    hasForbiddenElements = true;
    checks.push({
      id: 'no-animations',
      title: 'Prohibited Animation Tags',
      category: 'specification',
      status: 'fail',
      message: 'Animation elements detected. BIMI mandates static vector logos.',
      details: 'Animated SVGs are rejected by mailbox providers to prevent distraction and performance degradation.',
      fixGuide: 'Remove all <animate>, <animateTransform>, and <set> elements.',
    });
  } else {
    checks.push({
      id: 'no-animations',
      title: 'Static Graphic (No Animations)',
      category: 'specification',
      status: 'pass',
      message: 'Graphic is completely static (no animation tags).',
    });
  }

  // 14. FORBIDDEN: Filters (<filter>)
  const filterEls = doc!.querySelectorAll('filter');
  if (filterEls.length > 0 || /<filter[\s>]/i.test(raw)) {
    checks.push({
      id: 'no-filters',
      title: 'SVG Filter Effects (<filter>)',
      category: 'specification',
      status: 'warning',
      message: `Found ${filterEls.length || 1} <filter> element(s). Filters are not supported in SVG Tiny 1.2.`,
      details: 'SVG Tiny 1.2 profile does not support complex filter effects like feGaussianBlur or feDropShadow.',
      fixGuide: 'Bake drop shadows or blurs into vector gradients or remove <filter> definitions.',
    });
  }

  // 15. File size check (<= 32 KB recommended, <= 128 KB max)
  const sizeKb = sizeBytes / 1024;
  if (sizeKb <= 32) {
    checks.push({
      id: 'file-size',
      title: 'Optimal File Size (<= 32 KB)',
      category: 'filesize',
      status: 'pass',
      message: `File size is ${formatBytes(sizeBytes)} (${sizeKb.toFixed(1)} KB), well within BIMI recommendation (<= 32 KB).`,
    });
  } else if (sizeKb <= 64) {
    checks.push({
      id: 'file-size',
      title: 'File Size (32 KB - 64 KB)',
      category: 'filesize',
      status: 'warning',
      message: `File size is ${formatBytes(sizeBytes)}. BIMI strongly recommends <= 32 KB for optimal email client performance.`,
      fixGuide: 'Simplify complex vector paths, reduce precision of decimal points, or clean unused defs.',
    });
  } else {
    checks.push({
      id: 'file-size',
      title: 'File Size Exceeded (> 64 KB)',
      category: 'filesize',
      status: 'fail',
      message: `File size is ${formatBytes(sizeBytes)}. This exceeds the recommended BIMI threshold (<= 32 KB).`,
      fixGuide: 'Minify the SVG, remove unnecessary groups/metadata, and convert complex paths.',
    });
  }

  return assembleResult(
    !parseError &&
      hasXmlDecl &&
      !hasDoctype &&
      version === '1.2' &&
      baseProfile === 'tiny-ps' &&
      isSquare &&
      Boolean(title) &&
      !hasScripts &&
      !hasStylesheets &&
      !hasForbiddenElements,
    checks,
    {
      version,
      baseProfile,
      viewBox,
      isSquare,
      aspectRatio: isSquare ? '1:1' : parsedDimensions ? `${(parsedDimensions.width / parsedDimensions.height).toFixed(2)}:1` : 'Unknown',
      dimensions: parsedDimensions,
      title,
      sizeBytes,
      sizeFormatted: formatBytes(sizeBytes),
      elementCount,
      hasForbiddenElements,
      hasStylesheets,
      hasScripts,
    },
    raw
  );
}

function assembleResult(
  isValid: boolean,
  checks: SvgRuleCheck[],
  meta: SvgValidationResult['metadata'],
  raw: string
): SvgValidationResult {
  const passed = checks.filter(c => c.status === 'pass').length;
  const failed = checks.filter(c => c.status === 'fail').length;
  const warnings = checks.filter(c => c.status === 'warning').length;
  const total = checks.length;
  const score = total > 0 ? Math.round((passed / total) * 100) : 0;

  return {
    isValidTinyPs: isValid && failed === 0,
    score,
    checks,
    summary: { total, passed, failed, warnings },
    metadata: meta,
    svgSource: raw,
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Generate a compliant SVG Tiny P/S skeleton / example template
 */
export function generateCompliantTinyPsSvg(brandName: string = 'Brand Name'): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<svg version="1.2" baseProfile="tiny-ps" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="100%" height="100%">
  <title>${brandName}</title>
  <!-- Background Shape (Square Canvas) -->
  <rect x="0" y="0" width="500" height="500" rx="100" fill="#2563eb" />
  <!-- Centered Vector Logo Mark (Safe for circular 50% avatar clipping) -->
  <path d="M250 110 L370 340 L130 340 Z" fill="#ffffff" />
  <circle cx="250" cy="270" r="45" fill="#2563eb" />
</svg>`;
}
