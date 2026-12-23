import type { VercelRequest, VercelResponse } from '@vercel/node';
import fs from 'node:fs/promises';
import path from 'node:path';
import { requireAuth } from './_auth.js';

export interface MetaCampaignRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  codigo: string;
  tipoInmueble: string;
  operacion: string;
  distrito: string;
  precio: string;
  url: string;
  tone: string;
  useEmojis: boolean;
  summary: Record<string, string>;
  rawDescription: string;
  primaryTexts: string[];
  headlines: string[];
  descriptions: string[];
  recommendedCTA: string;
  repoPath?: string;
  sha?: string;
}

const CAMPAIGNS_DIR = 'campanas-meta';

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN;
  const owner = process.env.GITHUB_OWNER || 'osruce-bot';
  const repo = process.env.GITHUB_REPO || 'Descripcion-del-Inmueble';
  const branch = process.env.GITHUB_BRANCH || 'main';
  return { configured: Boolean(token), token, owner, repo, branch };
}

async function githubRequest(url: string, token: string, options: RequestInit = {}) {
  return fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
}

async function listLocal(): Promise<MetaCampaignRecord[]> {
  const dir = path.join(process.cwd(), CAMPAIGNS_DIR);
  try {
    await fs.mkdir(dir, { recursive: true });
    const files = (await fs.readdir(dir)).filter((f) => f.endsWith('.json'));
    const out: MetaCampaignRecord[] = [];
    for (const file of files) {
      const raw = await fs.readFile(path.join(dir, file), 'utf-8');
      out.push({ ...(JSON.parse(raw) as MetaCampaignRecord), repoPath: `${CAMPAIGNS_DIR}/${file}` });
    }
    return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [];
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireAuth(req)) {
    return res.status(401).json({ error: 'No autorizado. Inicia sesión para continuar.' });
  }

  const gh = getGitHubConfig();

  if (req.method === 'GET') {
    if (!gh.configured || !gh.token) {
      const campaigns = await listLocal();
      return res.status(200).json({ campaigns });
    }

    try {
      const listUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${CAMPAIGNS_DIR}?ref=${gh.branch}`;
      const listRes = await githubRequest(listUrl, gh.token);
      if (listRes.status === 404) {
        return res.status(200).json({ campaigns: [] });
      }
      if (!listRes.ok) {
        throw new Error(`GitHub API error (${listRes.status})`);
      }

      const items = (await listRes.json()) as Array<{
        name: string;
        path: string;
        type: string;
      }>;
      const jsonItems = items.filter((i) => i.type === 'file' && i.name.endsWith('.json'));
      const campaigns = await Promise.all(
        jsonItems.map(async (item) => {
          const fileRes = await githubRequest(
            `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${item.path}?ref=${gh.branch}`,
            gh.token!
          );
          const fileData = (await fileRes.json()) as { content: string; sha: string };
          const parsed = JSON.parse(
            Buffer.from(fileData.content, 'base64').toString('utf-8')
          ) as MetaCampaignRecord;
          return { ...parsed, repoPath: item.path, sha: fileData.sha };
        })
      );
      campaigns.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      return res.status(200).json({ campaigns });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error leyendo campañas.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'POST') {
    const campaign = req.body as MetaCampaignRecord;
    if (!campaign || !campaign.id) {
      return res.status(400).json({ error: 'Campaña inválida.' });
    }

    if (!gh.configured || !gh.token) {
      if (process.env.VERCEL) {
        return res.status(400).json({ error: 'GITHUB_TOKEN no configurado.' });
      }
      const dir = path.join(process.cwd(), CAMPAIGNS_DIR);
      await fs.mkdir(dir, { recursive: true });
      const repoPath = campaign.repoPath || `${CAMPAIGNS_DIR}/meta-${campaign.id}.json`;
      await fs.writeFile(
        path.join(process.cwd(), repoPath),
        JSON.stringify({ ...campaign, repoPath }, null, 2),
        'utf-8'
      );
      return res.status(200).json({ campaign: { ...campaign, repoPath } });
    }

    try {
      const repoPath = campaign.repoPath || `${CAMPAIGNS_DIR}/meta-${campaign.id}.json`;
      const putUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${repoPath}`;
      let existingSha = campaign.sha;
      if (!existingSha) {
        const checkRes = await githubRequest(`${putUrl}?ref=${gh.branch}`, gh.token);
        if (checkRes.ok) {
          existingSha = ((await checkRes.json()) as { sha: string }).sha;
        }
      }

      const cleanPayload = { ...campaign, repoPath };
      delete cleanPayload.sha;

      const putRes = await githubRequest(putUrl, gh.token, {
        method: 'PUT',
        body: JSON.stringify({
          message: `chore(meta-ads): guardar campaña ${campaign.codigo || campaign.distrito || campaign.id}`,
          content: Buffer.from(JSON.stringify(cleanPayload, null, 2), 'utf-8').toString('base64'),
          branch: gh.branch,
          ...(existingSha ? { sha: existingSha } : {}),
        }),
      });
      if (!putRes.ok) {
        throw new Error(`Error al guardar campaña en GitHub (${putRes.status})`);
      }
      const putData = (await putRes.json()) as { content: { path: string; sha: string } };
      return res.status(200).json({
        campaign: {
          ...cleanPayload,
          repoPath: putData.content.path,
          sha: putData.content.sha,
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error guardando campaña.';
      return res.status(500).json({ error: message });
    }
  }

  if (req.method === 'DELETE') {
    const { repoPath, sha } = req.body as { repoPath?: string; sha?: string };
    if (!repoPath) return res.status(400).json({ error: 'Falta repoPath.' });

    if (!gh.configured || !gh.token) {
      if (process.env.VERCEL) return res.status(400).json({ error: 'GITHUB_TOKEN no configurado.' });
      await fs.unlink(path.join(process.cwd(), CAMPAIGNS_DIR, path.basename(repoPath)));
      return res.status(200).json({ ok: true });
    }

    try {
      const delUrl = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${repoPath}`;
      let targetSha = sha;
      if (!targetSha) {
        const checkRes = await githubRequest(`${delUrl}?ref=${gh.branch}`, gh.token);
        if (checkRes.ok) targetSha = ((await checkRes.json()) as { sha: string }).sha;
      }
      const delRes = await githubRequest(delUrl, gh.token, {
        method: 'DELETE',
        body: JSON.stringify({
          message: `chore(meta-ads): eliminar ${path.basename(repoPath)}`,
          sha: targetSha,
          branch: gh.branch,
        }),
      });
      if (!delRes.ok) throw new Error(`Error eliminando campaña (${delRes.status})`);
      return res.status(200).json({ ok: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error eliminando campaña.';
      return res.status(500).json({ error: message });
    }
  }

  return res.status(405).json({ error: 'Método no permitido' });
}
