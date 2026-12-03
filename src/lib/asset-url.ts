// Asset paths are served by Lovable, not by an external deployment's origin.
// This origin's asset endpoint is publicly accessible without a preview session.
const assetOrigin = 'https://id-preview--8a73a19d-60d5-4baa-b74a-1ab69edc0390.lovable.app';

export function assetUrl(asset: { url: string }): string {
  return new URL(asset.url, assetOrigin).href;
}