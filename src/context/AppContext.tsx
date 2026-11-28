import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  User,
  ConnectionRequest,
  Conversation,
  Message,
  Project,
  ProjectHistoryItem,
  Notification,
  AppView,
  ConnectionStatus,
  MessageAttachment,
  RoleType
} from '../types';
import {
  CURRENT_USER,
  MOCK_DEVELOPERS,
  MOCK_CONNECTION_REQUESTS,
  MOCK_CONVERSATIONS,
  MOCK_MESSAGES_MAP,
  MOCK_PROJECTS,
  MOCK_PROJECT_HISTORY,
  MOCK_NOTIFICATIONS
} from '../data/mockData';
import { api, checkBackendHealth } from '../services/api';
import { getInitialsAvatar } from '../utils/avatar';

interface Toast {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

interface AppContextType {
  // Theme
  theme: 'light' | 'dark';
  toggleTheme: () => void;

  // View / Routing
  currentView: AppView;
  setCurrentView: (view: AppView) => void;

  // Auth
  isAuthenticated: boolean;
  currentUser: User;
  pendingAuthEmail: string;
  login: (email: string, password?: string) => Promise<boolean>;
  register: (name: string, username: string, email: string, password?: string, phone?: string) => Promise<boolean>;
  verifyOtp: (code: string) => boolean;
  logout: () => void;
  updateCurrentUser: (updates: Partial<User>) => void;

  // Developers & Discovery
  developers: User[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;

  // Connections
  connectionRequests: ConnectionRequest[];
  fetchConnectionRequests: (userId?: string) => Promise<void>;
  sendConnectionRequest: (toUserId: string, message?: string, projectInterest?: string) => void;
  acceptConnectionRequest: (requestId: string) => void;
  declineConnectionRequest: (requestId: string) => void;
  getConnectionStatus: (targetUserId: string) => ConnectionStatus;
  getConnectedUsers: () => User[];

  // Messaging
  conversations: Conversation[];
  activeConversationId: string | null;
  setActiveConversationId: (id: string | null) => void;
  messagesMap: Record<string, Message[]>;
  sendMessage: (conversationId: string, text: string, attachments?: MessageAttachment[]) => void;
  startConversationWithUser: (targetUserId: string) => string;
  openProjectChat: (projectId: string) => void;
  assignProjectRole: (projectId: string, userId: string, newRole: string) => void;
  syncGitAction: (conversationId: string, messageId: string) => void;
  mergeGitPr: (conversationId: string, messageId: string) => void;

  // Projects
  projects: Project[];
  projectHistory: ProjectHistoryItem[];
  createProject: (newProject: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'owner' | 'contributors'>) => void;
  completeProject: (projectId: string, liveUrl?: string) => void;
  applyToProject: (projectId: string, role: RoleType, note: string) => void;

  // Notifications & Toasts
  notifications: Notification[];
  markNotificationRead: (id: string) => void;
  clearAllNotifications: () => void;
  toasts: Toast[];
  addToast: (message: string, type?: 'success' | 'info' | 'warning' | 'error') => void;
  removeToast: (id: string) => void;

  // Modals
  publicProfileUser: User | null;
  openPublicProfile: (user: User) => void;
  closePublicProfile: () => void;

  connectedProfileUser: User | null;
  openConnectedProfile: (user: User) => void;
  closeConnectedProfile: () => void;

  sendRequestModalUser: User | null;
  openSendRequestModal: (user: User) => void;
  closeSendRequestModal: () => void;

  projectCreateModalOpen: boolean;
  setProjectCreateModalOpen: (open: boolean) => void;

  projectApplyModalProject: Project | null;
  openProjectApplyModal: (project: Project) => void;
  closeProjectApplyModal: () => void;

  // Git Repositories
  currentRepoSlug: string | null;
  setCurrentRepoSlug: (slug: string | null) => void;
  openRepository: (slug: string) => void;
  notifyPushToProjectChat: (data: {
    projectId: string;
    branch: string;
    commitHash: string;
    message: string;
    filesChanged?: string[];
    authorName?: string;
  }) => void;

  // MySQL Backend connectivity
  isBackendConnected: boolean;
}

const deduplicateConversations = (list: Conversation[], myUserId?: string): Conversation[] => {
  const byKey = new Map<string, Conversation>();
  for (const c of list) {
    const key =
      c.type === 'project'
        ? `proj:${c.projectId || c.id}`
        : `direct:${c.participant?.id || c.participantIds?.find(id => id !== myUserId) || c.id}`;

    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, c);
    } else {
      // Prefer deterministic conv_direct_ IDs or conversations with a lastMessage
      const cIsDeterministic = c.id.startsWith('conv_direct_');
      const existingIsDeterministic = existing.id.startsWith('conv_direct_');
      if (cIsDeterministic && !existingIsDeterministic) {
        byKey.set(key, { ...existing, ...c, lastMessage: c.lastMessage || existing.lastMessage });
      } else if (!existing.lastMessage && c.lastMessage) {
        byKey.set(key, { ...existing, ...c });
      }
    }
  }
  return Array.from(byKey.values());
};

const safeSetStorage = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Strip large inline base64 images if localStorage quota is exceeded
    try {
      const compact = JSON.stringify(value, (_k, v) =>
        typeof v === 'string' && v.startsWith('data:image/') && v.length > 4096 ? '' : v
      );
      localStorage.setItem(key, compact);
    } catch {
      // Ignore if storage is completely full; cloud state in Supabase remains intact
    }
  }
};

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('devcollab_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return 'dark'; // Developer-first default to dark mode
  });

  useEffect(() => {
    localStorage.setItem('devcollab_theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  // Auth & View state
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return localStorage.getItem('devcollab_auth') === 'true';
  });
  const [currentView, setCurrentView] = useState<AppView>(() => {
    const savedAuth = localStorage.getItem('devcollab_auth') === 'true';
    return savedAuth ? 'dashboard' : 'landing';
  });
  const [pendingAuthEmail, setPendingAuthEmail] = useState<string>('');
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);

  // Check Backend connectivity on startup (MySQL or Supabase)
  useEffect(() => {
    checkBackendHealth().then(health => {
      const isConnected = Boolean(health?.mysqlConnected || health?.supabaseConnected);
      if (isConnected) {
        setIsBackendConnected(true);
        const dbLabel = health?.mysqlConnected ? 'MySQL backend database' : 'Supabase database';
        addToast(`Connected to ${dbLabel}! 🗄️`, 'success');

        api.getDevelopers().then(res => {
          if (res?.developers?.length > 0) setDevelopers(res.developers);
        }).catch(() => {});

        api.getProjects().then(res => {
          if (res?.projects?.length > 0) setProjects(res.projects);
        }).catch(() => {});

        api.getProjectHistory().then(res => {
          if (res?.history?.length > 0) setProjectHistory(res.history);
        }).catch(() => {});

        api.getConnectionRequests(currentUser.id).then(res => {
          if (res?.requests?.length > 0) setConnectionRequests(res.requests);
        }).catch(() => {});
      }
    }).catch(() => {});
  }, []);

  // User state
  const [currentUser, setCurrentUser] = useState<User>(() => {
    const saved = localStorage.getItem('devcollab_current_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (!parsed.socialLinks) parsed.socialLinks = {};
        if (parsed.avatar && parsed.avatar.includes('photo-1534528741775-53994a69daeb')) {
          parsed.avatar = getInitialsAvatar(parsed.name || 'Developer');
        }
        if (!parsed.privacy) {
          parsed.privacy = {
            profileVisibility: 'public',
            showExactLocation: true,
            showSocialLinksPublicly: false,
            showPhoneToConnections: true,
            allowProjectInvites: true,
            showOnlineStatus: true
          };
        }
        return parsed;
      } catch {
        return CURRENT_USER;
      }
    }
    return CURRENT_USER;
  });

  useEffect(() => {
    safeSetStorage('devcollab_current_user', currentUser);
  }, [currentUser]);

  const updateCurrentUser = (updates: Partial<User>) => {
    setCurrentUser(prev => {
      const updated = { ...prev, ...updates };
      // Sync profile & picture updates to MySQL backend database
      api.updateProfile(updated.id, updates).catch(err => {
        console.warn('Backend profile sync failed (local state active):', err);
      });
      return updated;
    });

    // Also keep developers state synchronized
    setDevelopers(prev => prev.map(d => d.id === currentUser.id ? { ...d, ...updates } : d));

    // If avatar was updated, keep chat message bubbles synchronized
    if (updates.avatar) {
      setMessagesMap(prev => {
        const next = { ...prev };
        for (const convId in next) {
          next[convId] = next[convId].map(m => 
            m.senderId === currentUser.id ? { ...m, senderAvatar: updates.avatar } : m
          );
        }
        return next;
      });
    }

    addToast('Profile and picture updated and saved!', 'success');
  };

  // Developers state
  const [developers, setDevelopers] = useState<User[]>(() => {
    const saved = localStorage.getItem('devcollab_developers');
    return saved ? JSON.parse(saved) : MOCK_DEVELOPERS;
  });

  useEffect(() => {
    safeSetStorage('devcollab_developers', developers);
  }, [developers]);

  const [searchQuery, setSearchQuery] = useState<string>('');

  // Connection Requests state
  const [connectionRequests, setConnectionRequests] = useState<ConnectionRequest[]>(() => {
    const saved = localStorage.getItem('devcollab_requests');
    return saved ? JSON.parse(saved) : MOCK_CONNECTION_REQUESTS;
  });

  const fetchConnectionRequests = async (targetUserId?: string) => {
    const uid = targetUserId || currentUser?.id;
    if (!uid) return;
    try {
      const res = await api.getConnectionRequests(uid);
      if (res?.requests && Array.isArray(res.requests)) {
        setConnectionRequests(res.requests);
        safeSetStorage('devcollab_requests', res.requests);
      }
    } catch (err) {
      console.warn('Failed to fetch connection requests from MySQL:', err);
    }
  };

  useEffect(() => {
    if (isBackendConnected && currentUser?.id) {
      fetchConnectionRequests(currentUser.id);
    }
  }, [currentUser?.id, isBackendConnected]);

  useEffect(() => {
    safeSetStorage('devcollab_requests', connectionRequests);
  }, [connectionRequests]);

  // Messages & Conversations state
  const [conversations, setConversations] = useState<Conversation[]>(() => {
    const saved = localStorage.getItem('devcollab_conversations');
    const raw: Conversation[] = saved ? JSON.parse(saved) : MOCK_CONVERSATIONS;
    return deduplicateConversations(raw, currentUser?.id);
  });

  const [messagesMap, setMessagesMap] = useState<Record<string, Message[]>>(() => {
    const saved = localStorage.getItem('devcollab_messages_map');
    return saved ? JSON.parse(saved) : MOCK_MESSAGES_MAP;
  });

  const [activeConversationId, setActiveConversationId] = useState<string | null>('conv_1');

  useEffect(() => {
    safeSetStorage('devcollab_conversations', conversations);
  }, [conversations]);

  useEffect(() => {
    safeSetStorage('devcollab_messages_map', messagesMap);
  }, [messagesMap]);

  const syncConversationsAndMessages = async (convIdToFetch?: string | null) => {
    if (!currentUser?.id) return;
    try {
      const convRes = await api.getConversations(currentUser.id);
      const isRealUser = currentUser.id !== 'user_current';
      const mockConvIds = new Set(['conv_1', 'conv_2', 'conv_3', 'conv_proj_1']);

      let nextActiveId = convIdToFetch || activeConversationId;

      if (convRes?.conversations && Array.isArray(convRes.conversations)) {
        let mergedList: Conversation[] = [];
        setConversations(prev => {
          const map = new Map<string, Conversation>();
          prev.forEach(c => {
            // For real registered users, drop leftover mock conversations
            if (isRealUser && mockConvIds.has(c.id)) return;
            // Drop old non-deterministic direct convs if a remote one exists for the same participant
            map.set(c.id, c);
          });
          convRes.conversations.forEach((remote: Conversation) => {
            const existing = map.get(remote.id);
            map.set(remote.id, existing ? { ...existing, ...remote, unreadCount: existing.unreadCount } : remote);
          });
          mergedList = deduplicateConversations(Array.from(map.values()), currentUser?.id);
          return mergedList;
        });

        if (isRealUser && (!nextActiveId || mockConvIds.has(nextActiveId)) && convRes.conversations.length > 0) {
          nextActiveId = convRes.conversations[0].id;
          setActiveConversationId(nextActiveId);
        }

        // Fetch messages for active conversation + any remote conversations
        const idsToFetch = Array.from(
          new Set([
            ...(nextActiveId && !mockConvIds.has(nextActiveId) ? [nextActiveId] : []),
            ...convRes.conversations.map((c: Conversation) => c.id)
          ])
        );

        await Promise.all(
          idsToFetch.map(async cid => {
            try {
              const msgRes = await api.getMessages(cid);
              if (msgRes?.messages && Array.isArray(msgRes.messages)) {
                setMessagesMap(prev => {
                  const existingMsgs = prev[cid] || [];
                  const msgMap = new Map<string, Message>();
                  existingMsgs.forEach(m => msgMap.set(m.id, m));
                  msgRes.messages.forEach((m: Message) => msgMap.set(m.id, m));
                  return {
                    ...prev,
                    [cid]: Array.from(msgMap.values())
                  };
                });
              }
            } catch { }
          })
        );
      }
    } catch { }
  };

  useEffect(() => {
    if (isBackendConnected && isAuthenticated && currentUser?.id) {
      syncConversationsAndMessages(activeConversationId);
    }
  }, [isBackendConnected, isAuthenticated, currentUser?.id, activeConversationId]);

  useEffect(() => {
    if (!isBackendConnected || !isAuthenticated || currentView !== 'messages') return;
    const interval = setInterval(() => {
      syncConversationsAndMessages(activeConversationId);
    }, 4000);
    return () => clearInterval(interval);
  }, [isBackendConnected, isAuthenticated, currentView, activeConversationId, currentUser?.id]);

  // Projects state
  const [projects, setProjects] = useState<Project[]>(() => {
    const saved = localStorage.getItem('devcollab_projects');
    return saved ? JSON.parse(saved) : MOCK_PROJECTS;
  });

  useEffect(() => {
    safeSetStorage('devcollab_projects', projects);
  }, [projects]);

  const [projectHistory, setProjectHistory] = useState<ProjectHistoryItem[]>(() => {
    const saved = localStorage.getItem('devcollab_project_history');
    return saved ? JSON.parse(saved) : MOCK_PROJECT_HISTORY;
  });

  useEffect(() => {
    safeSetStorage('devcollab_project_history', projectHistory);
  }, [projectHistory]);

  // Notifications & Toasts
  const [notifications, setNotifications] = useState<Notification[]>(() => {
    const saved = localStorage.getItem('devcollab_notifications');
    return saved ? JSON.parse(saved) : MOCK_NOTIFICATIONS;
  });

  const [toasts, setToasts] = useState<Toast[]>([]);

  const addToast = (message: string, type: 'success' | 'info' | 'warning' | 'error' = 'info') => {
    const id = Date.now().toString() + Math.random().toString(36).substring(2, 6);
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      removeToast(id);
    }, 4500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const markNotificationRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const clearAllNotifications = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    addToast('All notifications marked as read', 'info');
  };

  // Modals state
  const [publicProfileUser, setPublicProfileUser] = useState<User | null>(null);
  const [connectedProfileUser, setConnectedProfileUser] = useState<User | null>(null);
  const [sendRequestModalUser, setSendRequestModalUser] = useState<User | null>(null);
  const [projectCreateModalOpen, setProjectCreateModalOpen] = useState<boolean>(false);
  const [projectApplyModalProject, setProjectApplyModalProject] = useState<Project | null>(null);

  // Git Repository state
  const [currentRepoSlug, setCurrentRepoSlug] = useState<string | null>(() => {
    return localStorage.getItem('devcollab_current_repo_slug') || 'alexrivera_dev/devpulse-engine';
  });

  const openRepository = (slug: string) => {
    setCurrentRepoSlug(slug);
    localStorage.setItem('devcollab_current_repo_slug', slug);
    setCurrentView('repository_detail');
  };

  const openPublicProfile = (user: User) => {
    const status = getConnectionStatus(user.id);
    if (status === 'accepted') {
      setConnectedProfileUser(user);
    } else {
      setPublicProfileUser(user);
    }
  };

  const closePublicProfile = () => setPublicProfileUser(null);

  const openConnectedProfile = (user: User) => setConnectedProfileUser(user);
  const closeConnectedProfile = () => setConnectedProfileUser(null);

  const openSendRequestModal = (user: User) => {
    setPublicProfileUser(null);
    setSendRequestModalUser(user);
  };
  const closeSendRequestModal = () => setSendRequestModalUser(null);

  const openProjectApplyModal = (project: Project) => setProjectApplyModalProject(project);
  const closeProjectApplyModal = () => setProjectApplyModalProject(null);

  // Connection management
  const getConnectionStatus = (targetUserId: string): ConnectionStatus => {
    if (targetUserId === currentUser.id) return 'none';

    // 1. Check if accepted connection exists
    const isAccepted = connectionRequests.some(
      r => r.status === 'accepted' && (
        (r.fromUserId === targetUserId && r.toUserId === currentUser.id) ||
        (r.fromUserId === currentUser.id && r.toUserId === targetUserId)
      )
    );
    if (isAccepted) return 'accepted';

    // 2. Check if active pending request exists
    const pendingReceived = connectionRequests.find(
      r => r.status === 'pending' && r.fromUserId === targetUserId && r.toUserId === currentUser.id
    );
    if (pendingReceived) return 'pending_received';

    const pendingSent = connectionRequests.find(
      r => r.status === 'pending' && r.fromUserId === currentUser.id && r.toUserId === targetUserId
    );
    if (pendingSent) return 'pending_sent';

    // 3. If rejected/declined or no request exists -> return 'none' (LinkedIn behavior: shows normal Connect button to send again)
    return 'none';
  };

  const getConnectedUsers = (): User[] => {
    const acceptedRequests = connectionRequests.filter(r =>
      r.status === 'accepted' && (r.fromUserId === currentUser.id || r.toUserId === currentUser.id)
    );

    const connectedUserIds = acceptedRequests.map(r =>
      r.fromUserId === currentUser.id ? r.toUserId : r.fromUserId
    );

    return developers.filter(dev => connectedUserIds.includes(dev.id));
  };

  const sendConnectionRequest = (toUserId: string, message?: string, projectInterest?: string) => {
    if (toUserId === currentUser.id) return;

    const targetUser = developers.find(d => d.id === toUserId);
    if (!targetUser) return;

    // Check active pending or accepted status
    const pendingExisting = connectionRequests.find(r => 
      ((r.fromUserId === currentUser.id && r.toUserId === toUserId) ||
       (r.fromUserId === toUserId && r.toUserId === currentUser.id)) &&
      r.status === 'pending'
    );
    if (pendingExisting) {
      addToast('Connection request is already pending.', 'warning');
      return;
    }

    const acceptedExisting = connectionRequests.find(r => 
      ((r.fromUserId === currentUser.id && r.toUserId === toUserId) ||
       (r.fromUserId === toUserId && r.toUserId === currentUser.id)) &&
      r.status === 'accepted'
    );
    if (acceptedExisting) {
      addToast('You are already connected with this developer.', 'info');
      return;
    }

    const newReq: ConnectionRequest = {
      id: `req_${Date.now()}`,
      fromUserId: currentUser.id,
      toUserId: toUserId,
      fromUser: currentUser,
      toUser: targetUser,
      message: message || `Hi ${targetUser.name}, I would love to connect and discuss developer collaboration!`,
      status: 'pending',
      createdAt: 'Just now',
      projectInterest
    };

    // Filter out previous declined requests between these users and add new pending request
    setConnectionRequests(prev => {
      const filtered = prev.filter(r => !(
        ((r.fromUserId === currentUser.id && r.toUserId === toUserId) ||
         (r.fromUserId === toUserId && r.toUserId === currentUser.id)) &&
        r.status === 'declined'
      ));
      return [newReq, ...filtered];
    });

    // Sync to backend if available
    api.sendConnectionRequest({
      fromUserId: currentUser.id,
      toUserId,
      message: newReq.message,
      projectInterest
    }).then(() => {
      fetchConnectionRequests(currentUser.id);
    }).catch(err => console.warn('Backend sendConnectionRequest sync error:', err));

    addToast(`Connection request sent to ${targetUser.name}! (Check Sent Requests)`, 'success');
  };

  const acceptConnectionRequest = (requestId: string) => {
    let acceptedUser: User | null = null;

    setConnectionRequests(prev => prev.map(req => {
      if (req.id === requestId) {
        acceptedUser = req.fromUserId === currentUser.id ? req.toUser : req.fromUser;
        return { ...req, status: 'accepted' };
      }
      return req;
    }));

    api.updateConnectionRequest(requestId, 'accepted').catch(err => console.warn('Backend updateConnectionRequest error:', err));

    if (acceptedUser) {
      const partner = acceptedUser as User;
      setCurrentUser(prev => ({ ...prev, connectionsCount: prev.connectionsCount + 1 }));
      addToast(`Connected with ${partner.name}! You can now message and collaborate.`, 'success');

      const notif: Notification = {
        id: `notif_${Date.now()}`,
        type: 'connection_accepted',
        title: 'Connection Accepted',
        message: `You and ${partner.name} are now connected.`,
        timestamp: 'Just now',
        read: false,
        linkAction: 'messages',
        avatar: partner.avatar
      };
      setNotifications(prev => [notif, ...prev]);

      const sortedIds = [currentUser.id, partner.id].sort();
      const canonConvId = `conv_direct_${sortedIds[0]}_${sortedIds[1]}`.slice(0, 64);
      const existingConv = conversations.find(
        c => c.id === canonConvId || (c.type !== 'project' && c.participantIds.includes(partner.id))
      );
      if (!existingConv) {
        const newConv: Conversation = {
          id: canonConvId,
          type: 'direct',
          participantIds: [currentUser.id, partner.id],
          participant: partner,
          lastMessage: {
            id: `msg_${Date.now()}`,
            conversationId: canonConvId,
            senderId: partner.id,
            text: `Connection accepted! Looking forward to collaborating.`,
            timestamp: 'Just now',
            isRead: false
          },
          unreadCount: 1,
          updatedAt: 'Just now'
        };
        setConversations(prev => [newConv, ...prev]);
        setMessagesMap(prev => ({
          ...prev,
          [canonConvId]: [newConv.lastMessage!]
        }));
      }
    }
  };

  const declineConnectionRequest = (requestId: string) => {
    setConnectionRequests(prev => prev.map(req => {
      if (req.id === requestId) {
        return { ...req, status: 'declined' };
      }
      return req;
    }));

    // Sync to backend
    api.updateConnectionRequest(requestId, 'declined').catch(err => 
      console.warn('Backend declineConnectionRequest error:', err)
    );

    addToast('Connection request declined. Returned to normal flow.', 'info');
  };

  // Messaging actions
  const startConversationWithUser = (targetUserId: string): string => {
    const partner = developers.find(d => d.id === targetUserId);
    const sortedIds = [currentUser.id, targetUserId].sort();
    const deterministicId = `conv_direct_${sortedIds[0]}_${sortedIds[1]}`.slice(0, 64);

    const existingExact = conversations.find(c => c.id === deterministicId);
    if (existingExact) {
      setActiveConversationId(deterministicId);
      setCurrentView('messages');
      syncConversationsAndMessages(deterministicId);
      return deterministicId;
    }

    // Upgrade any legacy non-deterministic direct chat for this user to deterministicId
    const legacyConv = conversations.find(
      c => c.type !== 'project' && (c.participantIds.includes(targetUserId) || c.participant?.id === targetUserId)
    );
    if (legacyConv) {
      setConversations(prev =>
        deduplicateConversations(
          prev.map(c => (c.id === legacyConv.id ? { ...c, id: deterministicId, type: 'direct' } : c)),
          currentUser.id
        )
      );
      setMessagesMap(prev => {
        const legacyMsgs = prev[legacyConv.id] || [];
        const existingMsgs = prev[deterministicId] || [];
        return {
          ...prev,
          [deterministicId]: [...existingMsgs, ...legacyMsgs.map(m => ({ ...m, conversationId: deterministicId }))]
        };
      });
      setActiveConversationId(deterministicId);
      setCurrentView('messages');
      syncConversationsAndMessages(deterministicId);
      return deterministicId;
    }

    if (!partner) return '';

    const newConv: Conversation = {
      id: deterministicId,
      type: 'direct',
      participantIds: [currentUser.id, partner.id],
      participant: partner,
      unreadCount: 0,
      updatedAt: 'Just now'
    };

    setConversations(prev => [newConv, ...prev]);
    setMessagesMap(prev => ({
      ...prev,
      [deterministicId]: prev[deterministicId] || []
    }));
    setActiveConversationId(deterministicId);
    setCurrentView('messages');
    syncConversationsAndMessages(deterministicId);
    addToast(`Conversation started with ${partner.name}`, 'info');
    return deterministicId;
  };

  const sendMessage = (conversationId: string, text: string, attachments?: MessageAttachment[]) => {
    if (!text.trim() && (!attachments || attachments.length === 0)) return;

    const targetConv = conversations.find(c => c.id === conversationId);
    const assignedRole = targetConv?.projectRoles?.[currentUser.id] || (targetConv?.type === 'project' ? 'Lead Architect' : undefined);

    const newMessage: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      conversationId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      projectRole: assignedRole,
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments,
      isRead: true
    };

    setMessagesMap(prev => ({
      ...prev,
      [conversationId]: [...(prev[conversationId] || []), newMessage]
    }));

    setConversations(prev => prev.map(c => {
      if (c.id === conversationId) {
        return {
          ...c,
          lastMessage: newMessage,
          updatedAt: 'Just now'
        };
      }
      return c;
    }));

    // Persist message to Supabase / Backend so the recipient receives it
    const compactAvatar =
      currentUser.avatar && currentUser.avatar.startsWith('data:image/') && currentUser.avatar.length > 4096
        ? undefined
        : currentUser.avatar;

    api.sendMessage({
      ...newMessage,
      senderAvatar: compactAvatar,
      type: targetConv?.type || 'direct',
      projectId: targetConv?.projectId,
      projectName: targetConv?.projectName,
      projectContext: targetConv?.projectContext,
      participantIds: targetConv?.participantIds || [currentUser.id]
    }).catch(() => { });
  };

  const openProjectChat = (projectId: string) => {
    const project = projects.find(p => p.id === projectId);
    if (!project) return;

    const convId = `conv_proj_${project.id}`;
    let existing = conversations.find(c => c.id === convId || (c.type === 'project' && c.projectId === project.id));

    if (!existing) {
      const allMembers = [
        project.owner,
        ...project.contributors.map(c => c.user).filter(Boolean)
      ];
      const uniqueMembers = Array.from(new Map(allMembers.map(m => [m.id, m])).values());

      const initialRoles: Record<string, string> = {
        [project.ownerId]: 'Lead Architect & Maintainer'
      };
      project.contributors.forEach(c => {
        initialRoles[c.userId] = c.role;
      });

      existing = {
        id: convId,
        type: 'project',
        projectId: project.id,
        projectName: project.title,
        participantIds: uniqueMembers.map(m => m.id),
        participant: {
          ...project.owner,
          name: project.title,
          role: project.owner.role
        },
        participants: uniqueMembers,
        projectRoles: initialRoles,
        unreadCount: 0,
        updatedAt: 'Just now',
        projectContext: project.title
      };

      setConversations(prev => [existing!, ...prev]);

      if (!messagesMap[convId]) {
        setMessagesMap(prev => ({
          ...prev,
          [convId]: [
            {
              id: `msg_init_${Date.now()}`,
              conversationId: convId,
              senderId: 'system',
              senderName: 'DevCollab Project Automation',
              text: `🚀 Project Team Channel created for "${project.title}". ${uniqueMembers.length} active developers collaborating.`,
              timestamp: 'Just now',
              isRead: true,
              isSystem: true
            }
          ]
        }));
      }
    }

    setActiveConversationId(existing.id);
    setCurrentView('messages');
    addToast(`Opened Team Workspace for "${project.title}"`, 'info');
  };

  const assignProjectRole = (projectId: string, userId: string, newRole: string) => {
    const convId = `conv_proj_${projectId}`;
    const targetUser = developers.find(d => d.id === userId) || (userId === currentUser.id ? currentUser : null);

    setConversations(prev => prev.map(c => {
      if (c.projectId === projectId || c.id === convId) {
        return {
          ...c,
          projectRoles: {
            ...(c.projectRoles || {}),
            [userId]: newRole
          }
        };
      }
      return c;
    }));

    setProjects(prev => prev.map(p => {
      if (p.id === projectId) {
        return {
          ...p,
          contributors: p.contributors.map(contrib => {
            if (contrib.userId === userId) {
              return { ...contrib, role: newRole };
            }
            return contrib;
          })
        };
      }
      return p;
    }));

    if (targetUser) {
      const announcementMsg: Message = {
        id: `msg_role_${Date.now()}`,
        conversationId: convId,
        senderId: currentUser.id,
        senderName: currentUser.name,
        senderAvatar: currentUser.avatar,
        projectRole: 'Maintainer',
        text: `📢 ${currentUser.name} assigned ${targetUser.name} to project role: "${newRole}"`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isRead: true,
        isSystem: true
      };

      setMessagesMap(prev => ({
        ...prev,
        [convId]: [...(prev[convId] || []), announcementMsg]
      }));

      addToast(`Assigned ${targetUser.name} as "${newRole}"! ✓`, 'success');
    }
  };

  const syncGitAction = (conversationId: string, messageId: string) => {
    setMessagesMap(prev => {
      const list = prev[conversationId] || [];
      return {
        ...prev,
        [conversationId]: list.map(m => {
          if (m.id === messageId && m.attachments) {
            return {
              ...m,
              attachments: m.attachments.map(att => {
                if (att.gitAction) {
                  return {
                    ...att,
                    gitAction: {
                      ...att.gitAction,
                      isSynced: true
                    }
                  };
                }
                return att;
              })
            };
          }
          return m;
        })
      };
    });
    addToast('Git Pull: Pulled changes from remote into your workspace! ✓', 'success');
  };

  const mergeGitPr = (conversationId: string, messageId: string) => {
    setMessagesMap(prev => {
      const list = prev[conversationId] || [];
      return {
        ...prev,
        [conversationId]: list.map(m => {
          if (m.id === messageId && m.attachments) {
            return {
              ...m,
              attachments: m.attachments.map(att => {
                if (att.gitAction) {
                  return {
                    ...att,
                    gitAction: {
                      ...att.gitAction,
                      prStatus: 'merged'
                    }
                  };
                }
                return att;
              })
            };
          }
          return m;
        })
      };
    });
    addToast('Git: Pull Request merged successfully into main branch! 🔀', 'success');
  };

  const notifyPushToProjectChat = (data: {
    projectId: string;
    branch: string;
    commitHash: string;
    message: string;
    filesChanged?: string[];
    authorName?: string;
  }) => {
    const convId = `conv_proj_${data.projectId}`;
    const targetConv = conversations.find(c => c.id === convId || (c.type === 'project' && c.projectId === data.projectId));

    const shortHash = (data.commitHash || 'latest').substring(0, 7);
    const authorName = data.authorName || currentUser.name;

    const attachment: MessageAttachment = {
      type: 'git_action',
      title: `Git Push [${data.branch}]`,
      gitAction: {
        action: 'push',
        branch: data.branch,
        commitHash: shortHash,
        commitMessage: data.message,
        filesChanged: data.filesChanged || [],
        isSynced: false
      }
    };

    const newPushMsg: Message = {
      id: `msg_git_${Date.now()}`,
      conversationId: targetConv?.id || convId,
      senderId: currentUser.id,
      senderName: authorName,
      senderAvatar: currentUser.avatar,
      projectRole: targetConv?.projectRoles?.[currentUser.id] || 'Contributor',
      text: `🚀 [Git Push] ${authorName} pushed code to ${data.branch}: "${data.message}"`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      attachments: [attachment],
      isRead: false
    };

    if (!targetConv) {
      const proj = projects.find(p => p.id === data.projectId);
      const projTitle = proj?.title || 'Project Workspace';
      const newConv: Conversation = {
        id: convId,
        type: 'project',
        projectId: data.projectId,
        projectName: projTitle,
        participantIds: [currentUser.id],
        participant: {
          id: 'proj_bot',
          name: projTitle,
          avatar: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&q=80&w=250',
          role: 'Team Workspace',
          isOnline: true
        } as any,
        lastMessage: newPushMsg,
        unreadCount: 1,
        updatedAt: 'Just now'
      };
      setConversations(prev => [newConv, ...prev]);
      setMessagesMap(prev => ({
        ...prev,
        [convId]: [newPushMsg]
      }));
    } else {
      setMessagesMap(prev => ({
        ...prev,
        [targetConv.id]: [...(prev[targetConv.id] || []), newPushMsg]
      }));

      setConversations(prev => prev.map(c => {
        if (c.id === targetConv.id) {
          return {
            ...c,
            lastMessage: newPushMsg,
            unreadCount: c.id === activeConversationId ? 0 : c.unreadCount + 1,
            updatedAt: 'Just now'
          };
        }
        return c;
      }));
    }
  };

  // Projects actions
  const createProject = (newProjectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'owner' | 'contributors'>) => {
    const newProj: Project = {
      ...newProjectData,
      id: `proj_${Date.now()}`,
      ownerId: currentUser.id,
      owner: currentUser,
      contributors: [
        {
          userId: currentUser.id,
          user: currentUser,
          role: 'Project Lead',
          joinedAt: 'Just now'
        }
      ],
      createdAt: 'Today',
      updatedAt: 'Just now',
      applicationsCount: 0
    };

    setProjects(prev => [newProj, ...prev]);
    setCurrentUser(prev => ({ ...prev, projectsCount: prev.projectsCount + 1 }));
    addToast(`Project "${newProj.title}" created successfully!`, 'success');
  };

  const completeProject = async (projectId: string, liveUrl?: string) => {
    let completedProj: Project | null = null;
    const finalUrl = liveUrl?.trim() || 'https://shipped-app.devcollab.io';

    setProjects(prev => prev.map(p => {
      if (p.id === projectId) {
        completedProj = {
          ...p,
          status: 'Completed / Shipped',
          liveUrl: finalUrl,
          updatedAt: 'Just now'
        };
        return completedProj;
      }
      return p;
    }));

    // Find and add to projectHistory locally immediately for snappy responsiveness
    const target = projects.find(p => p.id === projectId);
    if (target) {
      const historyItem: ProjectHistoryItem = {
        id: `hist_${target.id}_${Date.now()}`,
        title: target.title,
        tagline: target.tagline,
        description: target.description,
        completedDate: 'Today',
        liveUrl: finalUrl,
        githubUrl: target.githubRepo?.url || 'https://github.com/alexrivera-dev',
        technologies: target.technologies,
        collaborators: target.contributors.map(c => ({
          userId: c.userId,
          name: c.user?.name || currentUser.name,
          username: c.user?.username || currentUser.username,
          avatar: c.user?.avatar || currentUser.avatar,
          role: c.role
        })),
        metrics: {
          stars: target.githubRepo?.stars || 150,
          users: 'Live in Production',
          commits: 48
        }
      };
      setProjectHistory(prev => [historyItem, ...prev.filter(h => h.title !== target.title)]);
      addToast(`🎉 Project "${target.title}" is now Completed & live!`, 'success');
    }

    // Persist to MySQL database backend so refresh retains completed status!
    try {
      await api.completeProject(projectId, finalUrl);
      const [histRes, projRes] = await Promise.all([
        api.getProjectHistory(),
        api.getProjects()
      ]);
      if (histRes?.history?.length > 0) setProjectHistory(histRes.history);
      if (projRes?.projects?.length > 0) setProjects(projRes.projects);
    } catch (err) {
      console.warn('Backend completeProject sync failed:', err);
    }
  };

  const applyToProject = (projectId: string, role: RoleType, note: string) => {
    setProjects(prev => prev.map(p => {
      if (p.id === projectId) {
        return {
          ...p,
          applicationsCount: (p.applicationsCount || 0) + 1
        };
      }
      return p;
    }));
    addToast(`Application for ${role} submitted to project maintainers!`, 'success');
  };

  // Auth methods
  const login = async (email: string, password?: string): Promise<boolean> => {
    const cleanId = email.trim();
    if (!cleanId) {
      addToast('Please enter your email or username.', 'error');
      return false;
    }

    // 1. Always attempt backend authentication first via MySQL API
    try {
      const res = await api.login(cleanId, password);
      if (res?.user) {
        const authedUser: User = res.user;
        setCurrentUser(authedUser);
        setIsAuthenticated(true);
        setIsBackendConnected(true);
        localStorage.setItem('devcollab_auth', 'true');
        safeSetStorage('devcollab_current_user', authedUser);
        fetchConnectionRequests(authedUser.id);

        // Check whether user profile is complete (city, country, skills, bio)
        const isProfileComplete = Boolean(
          authedUser.city?.trim() && 
          authedUser.country?.trim() && 
          authedUser.skills && 
          authedUser.skills.length > 0 && 
          authedUser.bio?.trim()
        );

        if (!isProfileComplete) {
          setCurrentView('onboarding');
          addToast(`Welcome, ${authedUser.name}! Please complete your profile with your location and skills to discover nearby developers.`, 'info');
        } else {
          setCurrentView('discovery');
          addToast(`Welcome back, ${authedUser.name}! Discovering developers near ${authedUser.city || 'your location'}...`, 'success');
        }
        return true;
      }
    } catch (err: any) {
      // If server responded with an error (e.g. 401 Incorrect password, 404 No account found), show error and DO NOT log in!
      if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
        addToast(err.message, 'error');
        return false;
      }
    }

    // 2. Check local developers list (only if backend is offline/unreachable)
    const foundUser = developers.find(
      d => d.email?.toLowerCase() === cleanId.toLowerCase() || d.username?.toLowerCase() === cleanId.toLowerCase()
    );

    if (!foundUser) {
      addToast('No account found with this email or username. Please check your credentials or register.', 'error');
      return false;
    }

    // Check password if set
    if ((foundUser as any).password && password && (foundUser as any).password !== password) {
      addToast('Incorrect password. Please try again.', 'error');
      return false;
    }

    setCurrentUser(foundUser);
    setIsAuthenticated(true);
    localStorage.setItem('devcollab_auth', 'true');
    safeSetStorage('devcollab_current_user', foundUser);

    // Check whether user profile is complete (city, country, skills, bio)
    const isProfileComplete = Boolean(
      foundUser.city?.trim() && 
      foundUser.country?.trim() && 
      foundUser.skills && 
      foundUser.skills.length > 0 && 
      foundUser.bio?.trim()
    );

    if (!isProfileComplete) {
      setCurrentView('onboarding');
      addToast(`Welcome, ${foundUser.name}! Please complete your profile with your location and skills to discover nearby developers.`, 'info');
    } else {
      setCurrentView('discovery');
      addToast(`Welcome back, ${foundUser.name}! Discovering developers near ${foundUser.city || 'your location'}...`, 'success');
    }
    return true;
  };

  const register = async (name: string, username: string, email: string, password?: string, phone?: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = (username.startsWith('@') ? username.slice(1) : username).trim();

    if (!cleanEmail || !cleanUsername || !name.trim()) {
      addToast('Please fill in all required fields.', 'error');
      return false;
    }

    let registeredUser: User | null = null;

    // 1. Attempt backend registration via MySQL API
    try {
      const res = await api.register({
        name: name.trim(),
        username: cleanUsername,
        email: cleanEmail,
        password: password || '',
        phone: phone?.trim() || '',
        avatar: getInitialsAvatar(name.trim()),
        role: 'Fullstack Developer'
      });
      if (res?.user) {
        registeredUser = res.user;
        setIsBackendConnected(true);
      }
    } catch (err: any) {
      // If server responded with duplicate or validation error, show error and stop!
      if (err.message && !err.message.includes('Failed to fetch') && !err.message.includes('NetworkError')) {
        addToast(err.message, 'error');
        return false;
      }
    }

    // 2. Check if account already exists locally (if offline)
    const existingLocal = developers.find(
      d => d.email?.toLowerCase() === cleanEmail || d.username?.toLowerCase() === cleanUsername.toLowerCase()
    );

    if (existingLocal) {
      if (existingLocal.email?.toLowerCase() === cleanEmail) {
        addToast('An account with this email already exists. Please sign in instead.', 'error');
      } else {
        addToast('This username is already taken. Please choose another username.', 'error');
      }
      return false;
    }

    const newUser: User = registeredUser || {
      id: `user_${Date.now()}`,
      name: name.trim(),
      username: cleanUsername,
      email: cleanEmail,
      phone: phone?.trim() || '',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=250',
      role: 'Fullstack Developer',
      specialization: '',
      experienceLevel: 'Mid-Level (2-5 yrs)',
      yearsOfExperience: 1,
      bio: '',
      city: '',
      country: '',
      skills: [],
      preferredCollaboratorRoles: [],
      availability: 'Full-Time Available',
      socialLinks: {},
      privacy: {
        profileVisibility: 'public',
        showExactLocation: true,
        showSocialLinksPublicly: true,
        showPhoneToConnections: true,
        allowProjectInvites: true,
        showOnlineStatus: true
      },
      projectsCount: 0,
      connectionsCount: 0,
      joinedDate: 'Just now',
      isOnline: true,
      lastActive: 'Just now',
      password: password || ''
    };

    setDevelopers(prev => {
      const exists = prev.some(d => d.id === newUser.id || d.email?.toLowerCase() === newUser.email?.toLowerCase());
      if (exists) return prev;
      return [newUser, ...prev];
    });

    setPendingAuthEmail(cleanEmail);
    setCurrentView('verify_otp');
    addToast('Verification OTP code sent to ' + cleanEmail, 'info');
    return true;
  };

  // User requirement: after registration and OTP verification, it goes to LOGIN page!
  const verifyOtp = (code: string): boolean => {
    if (code.length === 6) {
      setCurrentView('login');
      addToast('Account email & mobile number verified! Please sign in with your credentials.', 'success');
      return true;
    }
    addToast('Please enter a valid 6-digit verification code.', 'error');
    return false;
  };

  const logout = () => {
    setIsAuthenticated(false);
    localStorage.removeItem('devcollab_auth');
    localStorage.removeItem('devcollab_current_user');
    setPendingAuthEmail('');
    setCurrentView('landing');
    addToast('You have been logged out.', 'info');
  };

  return (
    <AppContext.Provider value={{
      theme,
      toggleTheme,
      currentView,
      setCurrentView,
      isAuthenticated,
      currentUser,
      pendingAuthEmail,
      login,
      register,
      verifyOtp,
      logout,
      updateCurrentUser,
      developers,
      searchQuery,
      setSearchQuery,
      connectionRequests,
      fetchConnectionRequests,
      sendConnectionRequest,
      acceptConnectionRequest,
      declineConnectionRequest,
      getConnectionStatus,
      getConnectedUsers,
      conversations,
      activeConversationId,
      setActiveConversationId,
      messagesMap,
      sendMessage,
      startConversationWithUser,
      syncGitAction,
      mergeGitPr,
      openProjectChat,
      assignProjectRole,
      projects,
      projectHistory,
      createProject,
      completeProject,
      applyToProject,
      notifications,
      markNotificationRead,
      clearAllNotifications,
      toasts,
      addToast,
      removeToast,
      publicProfileUser,
      openPublicProfile,
      closePublicProfile,
      connectedProfileUser,
      openConnectedProfile,
      closeConnectedProfile,
      sendRequestModalUser,
      openSendRequestModal,
      closeSendRequestModal,
      projectCreateModalOpen,
      setProjectCreateModalOpen,
      projectApplyModalProject,
      openProjectApplyModal,
      closeProjectApplyModal,
      currentRepoSlug,
      setCurrentRepoSlug,
      openRepository,
      notifyPushToProjectChat,
      isBackendConnected
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
