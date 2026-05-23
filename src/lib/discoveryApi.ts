export async function fetchDiscoveryDoc(serviceUrl: string) {
  try {
    const parsedUrl = new URL(serviceUrl);
    const hostname = parsedUrl.hostname;
    const apiName = hostname.split('.')[0];
    const pathParts = parsedUrl.pathname.split('/');
    const versionMatch = pathParts.find(p => p.match(/^v[0-9]+(beta[0-9]*)?$/));
    const version = versionMatch || 'v1';

    let discoveryUrlToFetch = '';

    try {
      const res = await fetch('https://www.googleapis.com/discovery/v1/apis');
      if (res.ok) {
        const directory = await res.json();
        const matches = directory.items.filter((i: any) => i.name === apiName);
        if (matches.length > 0) {
          const preferred = matches.find((i: any) => i.preferred) || matches[0];
          discoveryUrlToFetch = preferred.discoveryRestUrl;
        }
      }
    } catch (e) {
      // Ignore directory fetch errors and fallback
    }

    if (!discoveryUrlToFetch) {
      discoveryUrlToFetch = `https://${hostname}/$discovery/rest?version=${version}`;
    }

    const docRes = await fetch(discoveryUrlToFetch);
    if (!docRes.ok) {
      const errorText = await docRes.text();
      throw new Error(`Failed to load discovery document from ${discoveryUrlToFetch} (${docRes.status} ${docRes.statusText}): ${errorText.slice(0, 100)}`);
    }
    
    // Some endpoints may return HTML for 404s despite having docRes.ok due to proxies, so parse carefully
    let docData;
    try {
        docData = await docRes.json();
    } catch (jsonErr) {
        throw new Error(`Invalid JSON received from ${discoveryUrlToFetch}`);
    }
    
    if (docData.error) throw new Error(docData.error.message || 'Error in discovery document');
    
    return docData;
  } catch (e: any) {
    throw new Error(e.message || 'Failed to fetch discovery document');
  }
}
