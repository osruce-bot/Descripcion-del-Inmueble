import type { VercelRequest, VercelResponse } from '@vercel/node';
import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAuth } from './_auth.js';

interface StoredRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
  sections: Array<{ heading: string; type: string; content: string[] }>;
  plainText: string;
  sources: Array<{ title: string; url?: string; note?: string }>;
  metadata: Record<string, unknown>;
  rawInput: string;
  exactAddress?: string;
  esConstructora: boolean;
  omitirCertificadoVencido: boolean;
  repoPath?: string;
  sha?: string;
}

const RECORDS_DIR = 'registros';

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER || 'osruce-bot';
  const repo = process.env.GITHUB_REPO || 'Descripcion-del-Inmueble';
  const branch = process.env.GITHUB_BRANCH || 'main';
  return {
    configured: Boolean(token),
    token,
    owner,
    repo,
    branch,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

async function githubRequest(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  return fetch(url, {
    cache: 'no-store',
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store',
      Pragma: 'no-cache',
      ...(options.headers || {}),
    },
  });
}

async function listLocalRecords(): Promise<StoredRecord[]> {
  const dirPath = path.join(process.cwd(), RECORDS_DIR);
  try {
    await fs.mkdir(dirPath, { recursive: true });
    const files = await fs.readdir(dirPath);
    const jsonFiles = files.filter((f) => f.endsWith('.json'));
    const records: StoredRecord[] = [];
    for (const file of jsonFiles) {
      const content = await fs.readFile(path.join(dirPath, file), 'utf-8');
      const parsed = JSON.parse(content) as StoredRecord;
      records.push({ ...parsed, repoPath: `${RECORDS_DIR}/${file}` });
    }
    return records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

async function saveLocalRecord(record: StoredRecord): Promise<StoredRecord> {
  const dirPath = path.join(process.cwd(), RECORDS_DIR);
  await fs.mkdir(dirPath, { recursive: true });
  const fileName = `${slugify(record.title || 'inmueble')}-${record.id}.json`;
  const repoPath = `${RECORDS_DIR}/${fileName}`;
  const fullPath = path.join(process.cwd(), repoPath);
  const toSave = { ...record, repoPath };
  await fs.writeFile(fullPath, JSON.stringify(toSave, null, 2), 'utf-8');
  return toSave;
}

async function deleteLocalRecord(repoPath: string): Promise<void> {
  const safeName = path.basename(repoPath);
  const fullPath = path.join(process.cwd(), RECORDS_DIR, safeName);
  await fs.unlink(fullPath);
}

async function getLatestGitHubSha(
  fileUrl: string,
  token: string,
  branch: string,
  repoInfo?: { owner: string; repo: string; repoPath: string }
): Promise<string | undefined> {
  if (repoInfo) {
    try {
      const refRes = await githubRequest(
        `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/ref/heads/${branch}?_t=${Date.now()}`,
        token
      );
      if (refRes.ok) {
        const refData = (await refRes.json()) as { object?: { sha?: string } };
        const commitSha = refData.object?.sha;
        if (commitSha) {
          const treeRes = await githubRequest(
            `https://api.github.com/repos/${repoInfo.owner}/${repoInfo.repo}/git/trees/${commitSha}?recursive=1`,
            token
          );
          if (treeRes.ok) {
            const treeData = (await treeRes.json()) as {
              tree?: Array<{ path: string; sha: string }>;
            };
            const match = treeData.tree?.find((t) => t.path === repoInfo.repoPath);
            if (match?.sha) return match.sha;
          }
        }
      }
    } catch {
      // fallback to contents endpoint below
    }
  }
  const checkRes = await githubRequest(`${fileUrl}?ref=${branch}&_t=${Date.now()}`, token);
  if (!checkRes.ok) return undefined;
  const existing = (await checkRes.json()) as { sha?: string };
  return existing.sha;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req)) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión para continuar.' });
  }
  const gh = getGitHubConfig();

  if (req.method === 'GET') {
    if (!gh.configured || !gh.token) {
      const records = await listLocalRecords();
      return res.status(200).json({
        records,
        storage: {
          mode: 'local',
          repo: `${gh.owner}/${gh.repo}`,
          branch: gh.branch,
          configured: false,
        },
      });
    }

    try {
      const listUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${RECORDS_DIR}?ref=${gh.branch}`;
      const listRes = await githubRequest(listUrl, gh.token);
      if (listRes.status === 404) {
        return res.status(200).json({
          records: [],
          storage: {
            mode: 'github',
            repo: `${gh.owner}/${gh.repo}`,
            branch: gh.branch,
            configured: true,
          },
        });
      }
      if (!listRes.ok) {
        const errText = await listRes.text();
        throw new Error(`GitHub API error (${listRes.status}): ${errText}`);
      }

      const items = (await listRes.json()) as Array<{
        name: string;
        path: string;
        sha: string;
        download_url: string;
        type: string;
      }>;

      const jsonItems = items.filter((item) => item.type === 'file' && item.name.endsWith('.json'));
      const records = await Promise.all(
        jsonItems.map(async (item) => {
          const fileRes = await githubRequest(
            `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${item.path}?ref=${gh.branch}`,
            gh.token!
          );
          const fileData = (await fileRes.json()) as { content: string; sha: string };
          const decoded = Buffer.from(fileData.content, 'base64').toString('utf-8');
          const parsed = JSON.parse(decoded) as StoredRecord;
          return {
            ...parsed,
            repoPath: item.path,
            sha: fileData.sha,
          };
        })
      );

      records.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

      return res.status(200).json({
        records,
        storage: {
          mode: 'github',
          repo: `${gh.owner}/${gh.repo}`,
          branch: gh.branch,
          configured: true,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error leyendo registros de GitHub.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'POST') {
    const record = req.body as StoredRecord;
    if (!record || !record.id || !record.title) {
      return res.status(400).json({ error: 'Registro inválido.' });
    }

    if (!gh.configured || !gh.token) {
      // On Vercel production without GITHUB_TOKEN, fs is read-only. Inform client gracefully.
      if (process.env.VERCEL) {
        return res.status(400).json({
          error:
            'GITHUB_TOKEN no está configurado en Vercel. Configura GITHUB_TOKEN para guardar registros directamente en tu repositorio GitHub.',
        });
      }
      const saved = await saveLocalRecord(record);
      return res.status(200).json({ record: saved, mode: 'local' });
    }

    try {
      const fileName = `${slugify(record.title || 'inmueble')}-${record.id}.json`;
      const repoPath = record.repoPath || `${RECORDS_DIR}/${fileName}`;
      const putUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${repoPath}`;

      // Always resolve the latest sha from GitHub to avoid 409 stale-sha conflicts
      let existingSha =
        (await getLatestGitHubSha(putUrl, gh.token, gh.branch, {
          owner: gh.owner,
          repo: gh.repo,
          repoPath,
        })) || record.sha;

      const payloadToStore: StoredRecord = {
        ...record,
        repoPath,
      };
      delete payloadToStore.sha;

      const contentBase64 = Buffer.from(JSON.stringify(payloadToStore, null, 2), 'utf-8').toString('base64');

      const putPayload = (shaVal?: string) =>
        JSON.stringify({
          message: `chore(registros): guardar anuncio "${record.title.slice(0, 60)}"`,
          content: contentBase64,
          branch: gh.branch,
          ...(shaVal ? { sha: shaVal } : {}),
        });

      let putRes = await githubRequest(putUrl, gh.token, {
        method: 'PUT',
        body: putPayload(existingSha),
      });

      for (let attempt = 1; attempt <= 5 && putRes.status === 409; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 350 * attempt));
        const refreshedSha = await getLatestGitHubSha(
          putUrl,
          gh.token,
          gh.branch,
          attempt % 2 === 1
            ? { owner: gh.owner, repo: gh.repo, repoPath }
            : undefined
        );
        if (refreshedSha) {
          existingSha = refreshedSha;
        }
        putRes = await githubRequest(putUrl, gh.token, {
          method: 'PUT',
          body: putPayload(existingSha),
        });
      }

      if (!putRes.ok) {
        const errText = await putRes.text();
        throw new Error(`Error al guardar en GitHub (${putRes.status}): ${errText}`);
      }

      const putData = (await putRes.json()) as { content: { sha: string; path: string } };
      return res.status(200).json({
        record: {
          ...payloadToStore,
          repoPath: putData.content.path,
          sha: putData.content.sha,
        },
        mode: 'github',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error guardando en GitHub.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'DELETE') {
    const { repoPath, sha } = req.body as { repoPath?: string; sha?: string };
    if (!repoPath) {
      return res.status(400).json({ error: 'Falta repoPath.' });
    }

    if (!gh.configured || !gh.token) {
      if (process.env.VERCEL) {
        return res.status(400).json({ error: 'GITHUB_TOKEN no está configurado en Vercel.' });
      }
      await deleteLocalRecord(repoPath);
      return res.status(200).json({ ok: true });
    }

    try {
      const delUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${repoPath}`;
      const targetSha = (await getLatestGitHubSha(delUrl, gh.token, gh.branch)) || sha;

      const delRes = await githubRequest(delUrl, gh.token, {
        method: 'DELETE',
        body: JSON.stringify({
          message: `chore(registros): eliminar ${path.basename(repoPath)}`,
          sha: targetSha,
          branch: gh.branch,
        }),
      });

      if (!delRes.ok) {
        const errText = await delRes.text();
        throw new Error(`Error eliminando en GitHub (${delRes.status}): ${errText}`);
      }

      return res.status(200).json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error eliminando registro.';
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
