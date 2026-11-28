// Frontend API Client for DevCollab with Dual Backend (Supabase + Express)
import { API_BASE } from '../config/env';
import { isSupabaseConfigured, supabaseService } from './supabaseService';

export async function checkBackendHealth(): Promise<{ status: string; mysqlConnected: boolean; supabaseConnected?: boolean } | null> {
  const supabaseOk = isSupabaseConfigured() ? await supabaseService.checkHealth() : false;

  try {
    const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(2000) });
    if (res.ok) {
      const data = await res.json();
      return { ...data, supabaseConnected: supabaseOk };
    }
  } catch { }

  if (supabaseOk) {
    return { status: 'ok', mysqlConnected: true, supabaseConnected: true };
  }
  return null;
}

export const api = {
  // Auth
  async login(email: string, password?: string) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.login(email, password);
      } catch (err: any) {
        if (err.message && !err.message.includes('fetch')) throw err;
      }
    }

    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Login failed');
    }
    return data;
  },

  async register(data: any) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.register(data);
      } catch (err: any) {
        if (err.message && !err.message.includes('fetch')) throw err;
      }
    }

    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) {
      throw new Error(result.error || 'Registration failed');
    }
    return result;
  },

  async updateProfile(id: string, updates: any) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.updateProfile(id, updates);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/auth/profile/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!res.ok) return { success: false };
      return await res.json();
    } catch {
      return { success: true };
    }
  },

  async updateAvatar(id: string, avatar: string) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.updateAvatar(id, avatar);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/auth/profile/${encodeURIComponent(id)}/avatar`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar })
      });
      if (!res.ok) return { success: false };
      return await res.json();
    } catch {
      return { success: true };
    }
  },

  // Developers
  async getDevelopers(params?: { search?: string; role?: string; location?: string }) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getDevelopers();
      } catch { }
    }

    const query = new URLSearchParams(params as any).toString();
    const res = await fetch(`${API_BASE}/developers?${query}`);
    return res.json();
  },

  // Connections
  async getConnectionRequests(userId: string) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getConnectionRequests(userId);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/connections/requests?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return { requests: [] };
      return await res.json();
    } catch {
      return { requests: [] };
    }
  },

  async sendConnectionRequest(data: { fromUserId: string; toUserId: string; message?: string; projectInterest?: string }) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.sendConnectionRequest(data);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/connections/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) return { success: false };
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async updateConnectionRequest(id: string, status: 'accepted' | 'declined') {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.updateConnectionRequest(id, status);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/connections/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      if (!res.ok) return { success: false };
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  // Projects
  async getProjects() {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getProjects();
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/projects`);
      if (!res.ok) return { projects: [] };
      return await res.json();
    } catch {
      return { projects: [] };
    }
  },

  async createProject(project: any) {
    const res = await fetch(`${API_BASE}/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(project)
    });
    return res.json();
  },

  async completeProject(projectId: string, liveUrl?: string) {
    const res = await fetch(`${API_BASE}/projects/${encodeURIComponent(projectId)}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ liveUrl })
    });
    return res.json();
  },

  async getProjectHistory() {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getProjectHistory();
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/projects/history/all`);
      if (!res.ok) return { history: [] };
      return await res.json();
    } catch {
      return { history: [] };
    }
  },

  // Messages & Project Chats
  async getConversations(userId: string) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getConversations(userId);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/messages/conversations?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return { conversations: [] };
      return await res.json();
    } catch {
      return { conversations: [] };
    }
  },

  async getMessages(conversationId: string) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.getMessages(conversationId);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/messages/conversations/${encodeURIComponent(conversationId)}/messages`);
      if (!res.ok) return { messages: [] };
      return await res.json();
    } catch {
      return { messages: [] };
    }
  },

  async sendMessage(data: any) {
    if (isSupabaseConfigured()) {
      try {
        return await supabaseService.sendMessage(data);
      } catch { }
    }

    try {
      const res = await fetch(`${API_BASE}/messages/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) return { success: true };
      return await res.json();
    } catch {
      return { success: true };
    }
  },

  async assignProjectRole(data: { projectId: string; userId: string; newRole: string; senderName?: string }) {
    const res = await fetch(`${API_BASE}/messages/assign-role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  // Real Git Collaboration API
  git: {
    async getRepositories(params?: { search?: string; projectId?: string; userId?: string }) {
      const query = new URLSearchParams(params as any).toString();
      const res = await fetch(`${API_BASE}/git/repos?${query}`);
      return res.json();
    },

    async getRepository(owner: string, repo: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`);
      return res.json();
    },

    async createRepository(data: any) {
      const res = await fetch(`${API_BASE}/git/repos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async updateRepository(id: string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async addCollaborator(repoId: string, userId: string, role: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(repoId)}/collaborators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, role })
      });
      return res.json();
    },

    async removeCollaborator(repoId: string, userId: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(repoId)}/collaborators/${encodeURIComponent(userId)}`, {
        method: 'DELETE'
      });
      return res.json();
    },

    // Tree, Files & Readme
    async getTree(owner: string, repo: string, branch = 'main', path = '') {
      const query = new URLSearchParams({ branch, path }).toString();
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/tree?${query}`);
      return res.json();
    },

    async getFile(owner: string, repo: string, branch = 'main', path: string) {
      const query = new URLSearchParams({ branch, path }).toString();
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/blob?${query}`);
      return res.json();
    },

    async getReadme(owner: string, repo: string, branch = 'main') {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme?branch=${encodeURIComponent(branch)}`);
      return res.json();
    },

    // Branches
    async getBranches(owner: string, repo: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`);
      return res.json();
    },

    async createBranch(owner: string, repo: string, data: { newBranch: string; baseBranch?: string; userId?: string }) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async deleteBranch(owner: string, repo: string, branch: string, userId?: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches/${encodeURIComponent(branch)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      return res.json();
    },

    // Commits & Web Editor
    async getCommits(owner: string, repo: string, branch = 'main', limit = 50) {
      const query = new URLSearchParams({ branch, limit: String(limit) }).toString();
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits?${query}`);
      return res.json();
    },

    async getCommitDetails(owner: string, repo: string, hash: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits/${encodeURIComponent(hash)}`);
      return res.json();
    },

    async createWebCommit(owner: string, repo: string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/commits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    // Pull Requests
    async getPullRequests(owner: string, repo: string, status = 'all') {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?status=${encodeURIComponent(status)}`);
      return res.json();
    },

    async getPullRequest(owner: string, repo: string, number: number | string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}`);
      return res.json();
    },

    async getPullRequestDiff(owner: string, repo: string, number: number | string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/diff`);
      return res.json();
    },

    async createPullRequest(owner: string, repo: string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async submitReview(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async addComment(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async mergePullRequest(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/merge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async closePullRequest(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${encodeURIComponent(number)}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    // Issues
    async getIssues(owner: string, repo: string, params?: { status?: string; priority?: string }) {
      const query = new URLSearchParams(params as any).toString();
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues?${query}`);
      return res.json();
    },

    async getIssue(owner: string, repo: string, number: number | string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${encodeURIComponent(number)}`);
      return res.json();
    },

    async createIssue(owner: string, repo: string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async updateIssue(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${encodeURIComponent(number)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async addIssueComment(owner: string, repo: string, number: number | string, data: any) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/issues/${encodeURIComponent(number)}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      return res.json();
    },

    async getLabels(owner: string, repo: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/labels`);
      return res.json();
    },

    // Activity Feed
    async getActivities(owner: string, repo: string) {
      const res = await fetch(`${API_BASE}/git/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/activities`);
      return res.json();
    }
  }
};
