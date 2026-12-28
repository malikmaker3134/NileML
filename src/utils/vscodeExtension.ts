import packageJsonRaw from '../../vscode-nileml/package.json?raw';
import languageConfigRaw from '../../vscode-nileml/language-configuration.json?raw';
import grammarRaw from '../../vscode-nileml/syntaxes/nileml.tmLanguage.json?raw';
import snippetsRaw from '../../vscode-nileml/snippets/nileml.json?raw';
import extensionJsRaw from '../../vscode-nileml/extension.js?raw';
import runtimeJsRaw from '../../vscode-nileml/nileml-runtime.js?raw';
import readmeRaw from '../../vscode-nileml/README.md?raw';
import { buildZip, encodeUtf8, type ZipEntry } from './zipBuilder';

/**
 * Packages the NileML VS Code extension folder into a downloadable .zip archive.
 */
export async function buildVsCodeExtensionZip(): Promise<Blob> {
  const entries: ZipEntry[] = [
    { path: 'nileml-language/package.json', data: encodeUtf8(packageJsonRaw) },
    { path: 'nileml-language/language-configuration.json', data: encodeUtf8(languageConfigRaw) },
    { path: 'nileml-language/syntaxes/nileml.tmLanguage.json', data: encodeUtf8(grammarRaw) },
    { path: 'nileml-language/snippets/nileml.json', data: encodeUtf8(snippetsRaw) },
    { path: 'nileml-language/extension.js', data: encodeUtf8(extensionJsRaw) },
    { path: 'nileml-language/nileml-runtime.js', data: encodeUtf8(runtimeJsRaw) },
    { path: 'nileml-language/README.md', data: encodeUtf8(readmeRaw) },
  ];

  // Include the NileML icon PNG if available
  try {
    const resp = await fetch('/assets/aistudio/image_65d78c1d_f5f4cb89.png');
    if (resp.ok) {
      const buf = new Uint8Array(await resp.arrayBuffer());
      entries.push({ path: 'nileml-language/icon.png', data: buf });
    }
  } catch {
    // Non-fatal: extension works cleanly without icon fetch
  }

  const zipBytes = buildZip(entries);
  const copy = new Uint8Array(zipBytes.byteLength);
  copy.set(zipBytes);
  return new Blob([copy], { type: 'application/zip' });
}
