import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config/env';
import { User, Project, ConnectionRequest, Conversation, Message, ProjectHistoryItem } from '../types';

export const isSupabaseConfigured = (): boolean => {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_URL.includes('your-project-id'));
};

const supabaseHeaders = () => ({
  'Content-Type': 'application/json',
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  Prefer: 'return=representation'
});

export const supabaseService = {
  // Check Supabase Health
  async checkHealth(): Promise<boolean> {
    if (!isSupabaseConfigured()) return false;
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/users?select=id&limit=1`, {
        headers: supabaseHeaders(),
        signal: AbortSignal.timeout(3000)
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  // Auth: Login
  async login(emailOrUsername: string, password?: string): Promise<{ user: User }> {
    const clean = emailOrUsername.trim();
    const query = clean.includes('@') 
      ? `email=eq.${encodeURIComponent(clean.toLowerCase())}`
      : `username=eq.${encodeURIComponent(clean)}`;

    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?select=*,user_skills(*)&${query}`, {
      headers: supabaseHeaders()
    });
    const users = await res.json();
    if (!res.ok || !users || users.length === 0) {
      throw new Error('No developer account found with these credentials.');
    }
    const userRow = users[0];
    if (password && userRow.password && userRow.password !== password) {
      throw new Error('Incorrect password. Please verify your credentials.');
    }

    return { user: formatSupabaseUser(userRow) };
  },

  // Auth: Register
  async register(data: any): Promise<{ user: User }> {
    const userId = `user_${Date.now()}`;
    const newUser = {
      id: userId,
      name: data.name,
      username: data.username,
      email: data.email,
      password: data.password || '',
      phone: data.phone || null,
      avatar: data.avatar || null,
      role: data.role || 'Fullstack Developer',
      specialization: data.specialization || 'Fullstack Engineering & Cloud',
      experience_level: data.experienceLevel || 'Mid-Level (2-5 yrs)',
      years_of_experience: data.yearsOfExperience || 2,
      bio: data.bio || '',
      city: data.city || '',
      country: data.country || '',
      availability: 'Full-Time Available',
      social_links: data.socialLinks || {},
      privacy: data.privacy || {
        profileVisibility: 'public',
        showExactLocation: true,
        showSocialLinksPublicly: true,
        showPhoneToConnections: true,
        allowProjectInvites: true,
        showOnlineStatus: true
      },
      projects_count: 0,
      connections_count: 0,
      compatibility_score: 85,
      is_online: true
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/users`, {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify(newUser)
    });

    if (!res.ok) {
      const err = await res.json();
      throw new Error(err.message || 'Supabase registration failed');
    }

    const inserted = await res.json();
    return { user: formatSupabaseUser(inserted[0] || newUser) };
  },

  // Developers list
  async getDevelopers(): Promise<{ developers: User[] }> {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?select=*,user_skills(*)&order=created_at.desc`, {
      headers: supabaseHeaders()
    });
    if (!res.ok) return { developers: [] };
    const rows = await res.json();
    return { developers: rows.map(formatSupabaseUser) };
  },

  // Projects list
  async getProjects(): Promise<{ projects: Project[] }> {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/projects?select=*,users(*)&order=created_at.desc`, {
      headers: supabaseHeaders()
    });
    if (!res.ok) return { projects: [] };
    const rows = await res.json();
    const projects: Project[] = rows.map((p: any) => ({
      id: p.id,
      title: p.title,
      tagline: p.tagline || '',
      description: p.description || '',
      goals: p.goals || [],
      technologies: p.technologies || [],
      ownerId: p.owner_id,
      owner: p.users ? formatSupabaseUser(p.users) : {
        id: p.owner_id,
        name: 'Maintainer',
        username: 'dev',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
        role: 'Fullstack Developer'
      } as any,
      contributors: [],
      status: p.status || 'Recruiting Collaborators',
      visibility: p.visibility || 'public',
      githubRepo: p.github_repo,
      openRolesNeeded: p.open_roles_needed || [],
      estimatedDuration: p.estimated_duration || '2-3 months',
      liveUrl: p.live_url,
      applicationsCount: p.applications_count || 0,
      createdAt: p.created_at ? new Date(p.created_at).toLocaleDateString() : 'Recently',
      updatedAt: 'Just now'
    }));
    return { projects };
  },

  // Connection Requests
  async getConnectionRequests(userId: string): Promise<{ requests: ConnectionRequest[] }> {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/connection_requests?or=(from_user_id.eq.${userId},to_user_id.eq.${userId})&order=created_at.desc`,
      { headers: supabaseHeaders() }
    );
    if (!res.ok) return { requests: [] };
    const rows = await res.json();

    // Fetch related users to populate fromUser & toUser
    const userIds = Array.from(new Set(rows.flatMap((r: any) => [r.from_user_id, r.to_user_id])));
    let userMap: Record<string, User> = {};
    if (userIds.length > 0) {
      const uRes = await fetch(`${SUPABASE_URL}/rest/v1/users?id=in.(${userIds.join(',')})&select=*,user_skills(*)`, {
        headers: supabaseHeaders()
      });
      if (uRes.ok) {
        const uRows = await uRes.json();
        uRows.forEach((u: any) => {
          userMap[u.id] = formatSupabaseUser(u);
        });
      }
    }

    const requests: ConnectionRequest[] = rows.map((r: any) => ({
      id: r.id,
      fromUserId: r.from_user_id,
      toUserId: r.to_user_id,
      fromUser: userMap[r.from_user_id] || {
        id: r.from_user_id,
        name: 'Developer',
        username: 'dev',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
        role: 'Developer',
        skills: ['TypeScript']
      } as any,
      toUser: userMap[r.to_user_id] || {
        id: r.to_user_id,
        name: 'Developer',
        username: 'dev',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=250',
        role: 'Developer',
        skills: ['React']
      } as any,
      status: r.status,
      message: r.message,
      projectInterest: r.project_interest,
      createdAt: r.created_at ? new Date(r.created_at).toLocaleDateString() : 'Just now'
    }));

    return { requests };
  },

  // Send Connection Request
  async sendConnectionRequest(data: { fromUserId: string; toUserId: string; message?: string; projectInterest?: string }) {
    const id = `req_${Date.now()}`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/connection_requests`, {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify({
        id,
        from_user_id: data.fromUserId,
        to_user_id: data.toUserId,
        status: 'pending',
        message: data.message || '',
        project_interest: data.projectInterest || null
      })
    });
    return res.json();
  },

  // Update Request status
  async updateConnectionRequest(id: string, status: 'accepted' | 'declined') {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/connection_requests?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: supabaseHeaders(),
      body: JSON.stringify({ status })
    });
    return res.json();
  },

  // Update User Profile
  async updateProfile(id: string, updates: Partial<User>) {
    const payload: any = { updated_at: new Date().toISOString() };
    if (updates.name !== undefined) payload.name = updates.name;
    if (updates.username !== undefined) payload.username = updates.username;
    if (updates.avatar !== undefined) payload.avatar = updates.avatar;
    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.role !== undefined) payload.role = updates.role;
    if (updates.specialization !== undefined) payload.specialization = updates.specialization;
    if (updates.experienceLevel !== undefined) payload.experience_level = updates.experienceLevel;
    if (updates.yearsOfExperience !== undefined) payload.years_of_experience = updates.yearsOfExperience;
    if (updates.bio !== undefined) payload.bio = updates.bio;
    if (updates.city !== undefined) payload.city = updates.city;
    if (updates.country !== undefined) payload.country = updates.country;
    if (updates.availability !== undefined) payload.availability = updates.availability;
    if (updates.socialLinks !== undefined) payload.social_links = updates.socialLinks;
    if (updates.privacy !== undefined) payload.privacy = updates.privacy;

    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: supabaseHeaders(),
      body: JSON.stringify(payload)
    });

    // If skills were updated, sync user_skills table
    if (Array.isArray(updates.skills)) {
      try {
        await fetch(`${SUPABASE_URL}/rest/v1/user_skills?user_id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: supabaseHeaders()
        });
        if (updates.skills.length > 0) {
          const skillRows = updates.skills.map((s: string) => ({
            id: `usk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            user_id: id,
            skill_name: s
          }));
          await fetch(`${SUPABASE_URL}/rest/v1/user_skills`, {
            method: 'POST',
            headers: supabaseHeaders(),
            body: JSON.stringify(skillRows)
          });
        }
      } catch {}
    }

    return { success: res.ok };
  },

  // Update Avatar
  async updateAvatar(id: string, avatar: string) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/users?id=eq.${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: supabaseHeaders(),
      body: JSON.stringify({ avatar, updated_at: new Date().toISOString() })
    });
    return { success: res.ok };
  },

  // Project History
  async getProjectHistory(): Promise<{ history: ProjectHistoryItem[] }> {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/project_history?select=*&order=created_at.desc`, {
      headers: supabaseHeaders()
    });
    if (!res.ok) return { history: [] };
    const rows = await res.json();
    const history: ProjectHistoryItem[] = rows.map((h: any) => ({
      id: h.id,
      title: h.title,
      tagline: h.tagline || '',
      description: h.description || '',
      completedDate: h.completed_date || 'Recently',
      liveUrl: h.live_url || '',
      githubUrl: h.github_url || '',
      technologies: Array.isArray(h.technologies) ? h.technologies : [],
      collaborators: Array.isArray(h.collaborators) ? h.collaborators : [],
      testimonial: h.testimonial || { quote: '', author: '', authorRole: '' },
      metrics: h.metrics || {}
    }));
    return { history };
  },

  // Conversations for a user
  async getConversations(userId: string): Promise<{ conversations: Conversation[] }> {
    const partRes = await fetch(
      `${SUPABASE_URL}/rest/v1/conversation_participants?user_id=eq.${encodeURIComponent(userId)}&select=conversation_id`,
      { headers: supabaseHeaders() }
    );
    if (!partRes.ok) return { conversations: [] };
    const partRows = await partRes.json();
    if (!Array.isArray(partRows) || partRows.length === 0) return { conversations: [] };

    const convIds = partRows.map((p: any) => p.conversation_id).filter(Boolean);
    const inClause = convIds.map((id: string) => `"${id}"`).join(',');

    const [convRes, msgRes] = await Promise.all([
      fetch(
        `${SUPABASE_URL}/rest/v1/conversations?id=in.(${inClause})&select=*,conversation_participants(user_id,users(*))&order=updated_at.desc`,
        { headers: supabaseHeaders() }
      ),
      fetch(
        `${SUPABASE_URL}/rest/v1/messages?conversation_id=in.(${inClause})&order=created_at.desc&limit=100`,
        { headers: supabaseHeaders() }
      )
    ]);

    if (!convRes.ok) return { conversations: [] };
    const convRows = await convRes.json();
    const msgRows = msgRes.ok ? await msgRes.json() : [];

    const conversations: Conversation[] = convRows.map((c: any) => {
      const participantsList: User[] = (c.conversation_participants || [])
        .map((cp: any) => (cp.users ? formatSupabaseUser(cp.users) : null))
        .filter(Boolean);
      const participantIds: string[] = (c.conversation_participants || []).map((cp: any) => cp.user_id);
      const otherParticipant = participantsList.find(u => u.id !== userId) || participantsList[0] || {
        id: participantIds.find(id => id !== userId) || userId,
        name: c.project_name || 'Developer',
        username: 'dev',
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
        role: 'Fullstack Developer',
        specialization: '',
        experienceLevel: 'Mid-Level (2-5 yrs)',
        yearsOfExperience: 2,
        bio: '',
        city: '',
        country: '',
        skills: [],
        preferredCollaboratorRoles: [],
        availability: 'Full-Time Available',
        socialLinks: {},
        projectsCount: 0,
        connectionsCount: 0,
        joinedDate: 'Recently'
      } as User;

      const latestMsgRow = Array.isArray(msgRows)
        ? msgRows.find((m: any) => m.conversation_id === c.id)
        : undefined;

      return {
        id: c.id,
        type: c.type || 'direct',
        projectId: c.project_id || undefined,
        projectName: c.project_name || undefined,
        projectContext: c.project_context || undefined,
        projectRoles: c.project_roles || undefined,
        participantIds,
        participant: otherParticipant,
        participants: participantsList,
        lastMessage: latestMsgRow ? formatSupabaseMessage(latestMsgRow) : undefined,
        unreadCount: 0,
        updatedAt: c.updated_at ? new Date(c.updated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recently'
      };
    });

    return { conversations };
  },

  // Messages for a conversation
  async getMessages(conversationId: string): Promise<{ messages: Message[] }> {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/messages?conversation_id=eq.${encodeURIComponent(conversationId)}&order=created_at.asc`,
      { headers: supabaseHeaders() }
    );
    if (!res.ok) return { messages: [] };
    const rows = await res.json();
    return { messages: rows.map(formatSupabaseMessage) };
  },

  // Send a message (creates conversation & participants if needed, then inserts message)
  async sendMessage(data: {
    id?: string;
    conversationId: string;
    senderId: string;
    senderName?: string;
    senderAvatar?: string;
    projectRole?: string;
    text: string;
    timestamp?: string;
    attachments?: any[];
    isRead?: boolean;
    isSystem?: boolean;
    type?: 'direct' | 'project';
    projectId?: string;
    projectName?: string;
    projectContext?: string;
    participantIds?: string[];
  }) {
    const nowIso = new Date().toISOString();

    // 1. Ensure conversation exists
    await fetch(`${SUPABASE_URL}/rest/v1/conversations`, {
      method: 'POST',
      headers: {
        ...supabaseHeaders(),
        Prefer: 'resolution=merge-duplicates,return=representation'
      },
      body: JSON.stringify({
        id: data.conversationId,
        type: data.type || 'direct',
        project_id: data.projectId || null,
        project_name: data.projectName || null,
        project_context: data.projectContext || null,
        updated_at: nowIso
      })
    });

    // 2. Ensure participants exist
    const pIds = Array.from(new Set([...(data.participantIds || []), data.senderId].filter(Boolean)));
    if (pIds.length > 0) {
      await fetch(`${SUPABASE_URL}/rest/v1/conversation_participants?on_conflict=conversation_id,user_id`, {
        method: 'POST',
        headers: {
          ...supabaseHeaders(),
          Prefer: 'resolution=ignore-duplicates,return=minimal'
        },
        body: JSON.stringify(pIds.map(uid => ({ conversation_id: data.conversationId, user_id: uid })))
      });
    }

    // 3. Insert message
    const msgRow = {
      id: data.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      conversation_id: data.conversationId,
      sender_id: data.senderId,
      sender_name: data.senderName || 'Developer',
      sender_avatar: data.senderAvatar || null,
      project_role: data.projectRole || null,
      text: data.text,
      timestamp: data.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: data.attachments || [],
      is_read: data.isRead ?? false,
      is_system: data.isSystem ?? false,
      created_at: nowIso
    };

    const res = await fetch(`${SUPABASE_URL}/rest/v1/messages`, {
      method: 'POST',
      headers: supabaseHeaders(),
      body: JSON.stringify(msgRow)
    });

    return { success: res.ok, message: formatSupabaseMessage(msgRow) };
  }
};

function formatSupabaseMessage(m: any): Message {
  return {
    id: m.id,
    conversationId: m.conversation_id,
    senderId: m.sender_id,
    senderName: m.sender_name || 'Developer',
    senderAvatar: m.sender_avatar || undefined,
    projectRole: m.project_role || undefined,
    text: m.text || '',
    timestamp: m.timestamp || (m.created_at ? new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''),
    attachments: Array.isArray(m.attachments) ? m.attachments : undefined,
    isRead: Boolean(m.is_read),
    isSystem: Boolean(m.is_system)
  };
}

function formatSupabaseUser(u: any): User {
  const skills = Array.isArray(u.user_skills)
    ? u.user_skills.map((s: any) => s.skill_name)
    : Array.isArray(u.skills) ? u.skills : ['TypeScript', 'React', 'Node.js'];

  return {
    id: u.id,
    name: u.name,
    username: u.username,
    email: u.email,
    phone: u.phone || undefined,
    avatar: u.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
    role: u.role || 'Fullstack Developer',
    specialization: u.specialization || 'Fullstack Architecture',
    experienceLevel: u.experience_level || 'Mid-Level (2-5 yrs)',
    yearsOfExperience: u.years_of_experience || 3,
    bio: u.bio || '',
    city: u.city || '',
    country: u.country || '',
    skills,
    preferredCollaboratorRoles: Array.isArray(u.preferred_collaborator_roles)
      ? u.preferred_collaborator_roles
      : ['Frontend Developer', 'Backend Developer'],
    availability: u.availability || 'Full-Time Available',
    socialLinks: u.social_links || {},
    privacy: u.privacy || {
      profileVisibility: 'public',
      showExactLocation: true,
      showSocialLinksPublicly: true,
      showPhoneToConnections: true,
      allowProjectInvites: true,
      showOnlineStatus: true
    },
    projectsCount: u.projects_count || 0,
    connectionsCount: u.connections_count || 0,
    compatibilityScore: u.compatibility_score || 85,
    joinedDate: u.created_at ? new Date(u.created_at).toLocaleDateString() : 'Recently',
    isOnline: Boolean(u.is_online),
    lastActive: u.last_active || 'Recently'
  };
}
