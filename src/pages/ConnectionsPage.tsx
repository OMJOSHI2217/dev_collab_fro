import React, { useState } from 'react';
import { 
  Users2, 
  Inbox, 
  Send, 
  UserCheck, 
  UserX, 
  Search, 
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Tabs } from '../components/ui/Tabs';
import { ConnectionRequestCard } from '../components/common/ConnectionRequestCard';
import { EmptyState } from '../components/ui/EmptyState';
import { Button } from '../components/ui/Button';

export const ConnectionsPage: React.FC = () => {
  const { connectionRequests, currentUser, setCurrentView, fetchConnectionRequests } = useApp();
  const [searchQuery, setSearchQuery] = useState('');

  // Partition requests
  const receivedRequests = connectionRequests.filter(
    r => r.toUserId === currentUser.id && r.status === 'pending'
  );

  const sentRequests = connectionRequests.filter(
    r => r.fromUserId === currentUser.id && r.status === 'pending'
  );

  const acceptedRequests = connectionRequests.filter(
    r => r.status === 'accepted' && (r.fromUserId === currentUser.id || r.toUserId === currentUser.id)
  );

  const declinedRequests = connectionRequests.filter(
    r => r.status === 'declined' && (r.fromUserId === currentUser.id || r.toUserId === currentUser.id)
  );

  // Automatically default to 'sent' if user has 0 received requests but has active sent requests
  const [activeTab, setActiveTab] = useState<'received' | 'sent' | 'accepted' | 'declined'>(() => {
    if (receivedRequests.length === 0 && sentRequests.length > 0) return 'sent';
    return 'received';
  });

  // Fetch fresh requests from MySQL on mount
  React.useEffect(() => {
    fetchConnectionRequests?.(currentUser.id);
  }, [currentUser.id]);

  // Filter based on active tab & search query
  const getTabRequests = () => {
    let list = receivedRequests;
    if (activeTab === 'sent') list = sentRequests;
    if (activeTab === 'accepted') list = acceptedRequests;
    if (activeTab === 'declined') list = declinedRequests;

    if (!searchQuery.trim()) return list;

    const q = searchQuery.toLowerCase();
    return list.filter(r => {
      const other = r.fromUserId === currentUser.id ? r.toUser : r.fromUser;
      if (!other) return false;
      return (other.name || '').toLowerCase().includes(q) ||
             (other.username || '').toLowerCase().includes(q) ||
             (other.role || '').toLowerCase().includes(q) ||
             (r.message && r.message.toLowerCase().includes(q));
    });
  };

  const currentList = getTabRequests();

  const tabsConfig = [
    {
      id: 'received',
      label: 'Received Requests',
      badge: receivedRequests.length,
      icon: <Inbox className="w-3.5 h-3.5" />
    },
    {
      id: 'sent',
      label: 'Sent Requests',
      badge: sentRequests.length > 0 ? sentRequests.length : undefined,
      icon: <Send className="w-3.5 h-3.5" />
    },
    {
      id: 'accepted',
      label: 'Active Connections',
      badge: acceptedRequests.length,
      icon: <UserCheck className="w-3.5 h-3.5" />
    },
    {
      id: 'declined',
      label: 'Declined / Archived',
      badge: declinedRequests.length > 0 ? declinedRequests.length : undefined,
      icon: <UserX className="w-3.5 h-3.5" />
    }
  ];

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
            Developer Connections
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage your connection requests, active collaborator network, and pending permissions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchConnectionRequests?.(currentUser.id)}
            title="Refresh connections from MySQL database"
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={() => setCurrentView('discovery')}
          >
            Find New Collaborators
          </Button>
        </div>
      </div>

      {/* Tabs and Search Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm space-y-4">
        <Tabs
          tabs={tabsConfig}
          activeTab={activeTab}
          onChange={(tabId) => setActiveTab(tabId as any)}
        />

        <div className="relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search connections by name, handle, role, or note..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg pl-9 pr-3.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-teal-500"
          />
        </div>
      </div>

      {/* Sent Requests Notice if on Received tab and 0 received */}
      {activeTab === 'received' && receivedRequests.length === 0 && sentRequests.length > 0 && (
        <div className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-teal-900 dark:text-teal-200">
            <Send className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            <span>
              You have <strong>{sentRequests.length} pending request{sentRequests.length === 1 ? '' : 's'}</strong> sent to developers waiting for their acceptance.
            </span>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setActiveTab('sent')}
            className="shrink-0 text-xs"
            icon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Switch to Sent Requests ({sentRequests.length})
          </Button>
        </div>
      )}

      {/* Request Cards Grid */}
      {currentList.length === 0 ? (
        <EmptyState
          icon={<Users2 className="w-6 h-6" />}
          title={`No ${activeTab} connections found`}
          description={
            activeTab === 'received'
              ? (sentRequests.length > 0 
                  ? 'No incoming requests from other developers yet. Your outgoing requests are listed in the Sent Requests tab.'
                  : 'You have no pending requests from other developers at the moment.')
              : activeTab === 'sent'
              ? 'You have not sent any pending connection requests.'
              : activeTab === 'accepted'
              ? 'Connect with developers to unlock full profiles and messaging.'
              : 'No declined or archived requests recorded.'
          }
          actionLabel={
            activeTab === 'received' && sentRequests.length > 0 
              ? `View Your Sent Requests (${sentRequests.length})` 
              : activeTab !== 'accepted' 
              ? 'Explore Developer Discovery' 
              : 'Discover Collaborators'
          }
          onAction={() => {
            if (activeTab === 'received' && sentRequests.length > 0) {
              setActiveTab('sent');
            } else {
              setCurrentView('discovery');
            }
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentList.map(req => (
            <ConnectionRequestCard
              key={req.id}
              request={req}
              type={activeTab}
            />
          ))}
        </div>
      )}

    </div>
  );
};
