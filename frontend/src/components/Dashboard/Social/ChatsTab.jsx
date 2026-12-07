import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Search, Lock, Unlock, Plus, Copy, Check, MessageCircle, 
  ArrowLeft, Send, LogOut, CheckCheck, MoreVertical, PlusCircle, UserPlus, X, Trash2, CornerUpLeft,
  Phone, Video as VideoIcon, Play, SquarePen, Users2, MessageSquareMore, ShieldCheck, Crown, ShieldAlert,
  Edit2, Star, Forward, Pin, Info
} from 'lucide-react';
import socialApi from '../../../api/socialApi.js';
import { getSocialSocket } from '../../../utils/socialSocket.js';
import { useSocialStatusStore } from '../../../store/socialStatusStore.js';
import { useSocialMessageStore } from '../../../store/socialMessageStore.js';
import { useSocialFeedStore } from '../../../store/socialFeedStore.js';
import { useSocialGroupsStore } from '../../../store/useSocialGroupsStore.js';
import { motion, AnimatePresence } from 'framer-motion';
import { useModal } from '../../../context/ModalContext';
import { useAuth } from '../../../context/AuthContext';
import toast from 'react-hot-toast';
import { useNavigate, useLocation } from 'react-router-dom';
import UserAvatar from '../../Common/UserAvatar.jsx';

const formatConversationTime = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  if (isYesterday) {
    return 'Yesterday';
  }
  const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) {
    return date.toLocaleDateString([], { weekday: 'short' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
};

const getMessageDateLabel = (dateStr) => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  if (isToday) return 'Today';
  if (isYesterday) return 'Yesterday';
  return date.toLocaleDateString(undefined, { 
    month: 'short', 
    day: 'numeric', 
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined 
  });
};

export default function ChatsTab({ currentUserId, selectedContact, onClearSelectedContact, onToggleHeader, onViewProfile }) {
  const { confirm } = useModal();
  const { user, matrixClient } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isMatrixActive = !!(user?.matrixCredentials && matrixClient);

  // Zustand stores for online status and unread counters
  const onlineUserIds = useSocialStatusStore((state) => state.onlineUserIds);
  const unreadByContact = useSocialMessageStore((state) => state.unreadByContact);
  const clearUnreadForContact = useSocialMessageStore((state) => state.clearUnreadForContact);
  const unreadByGroup = useSocialMessageStore((state) => state.unreadByGroup);
  const incrementGroupUnread = useSocialMessageStore((state) => state.incrementGroupUnread);
  const clearGroupUnread = useSocialMessageStore((state) => state.clearGroupUnread);
  const setActiveChatUser = useSocialMessageStore((state) => state.setActiveChatUser);
  const setActiveChatGroup = useSocialMessageStore((state) => state.setActiveChatGroup);
  const clearActiveChat = useSocialMessageStore((state) => state.clearActiveChat);
  const getCachedMessages = useSocialMessageStore((state) => state.getCachedMessages);
  const setCachedMessages = useSocialMessageStore((state) => state.setCachedMessages);
  const appendCachedMessage = useSocialMessageStore((state) => state.appendCachedMessage);

  // Use shared Zustand stores for instant loading
  const fetchStoreFriends = useSocialFeedStore(state => state.fetchFriends);
  const hasLoadedFriends = useSocialFeedStore(state => state.hasLoadedFriends);
  const fetchStoreGroups = useSocialGroupsStore(state => state.fetchGroups);
  const hasLoadedGroups = useSocialGroupsStore(state => state.hasLoadedGroups);

  const [contacts, setContacts] = useState(() => useSocialFeedStore.getState().friends || []);
  const [groups, setGroups] = useState(() => useSocialGroupsStore.getState().groups || []);
  const [loading, setLoading] = useState(() => {
    const friendsCount = (useSocialFeedStore.getState().friends || []).length;
    const groupsCount = (useSocialGroupsStore.getState().groups || []).length;
    return friendsCount === 0 && groupsCount === 0;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('all'); // 'all', 'direct', 'groups'

  // Selected chat
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingChatHistory, setLoadingChatHistory] = useState(false);
  const [inputText, setInputText] = useState('');
  
  // Last message previews - pre-populated instantly from cached stores
  const [lastMessages, setLastMessages] = useState(() => {
    const initial = {};
    const friends = useSocialFeedStore.getState().friends || [];
    const grps = useSocialGroupsStore.getState().groups || [];
    friends.forEach(f => { if (f.lastMessage) initial[`direct-${f.id}`] = f.lastMessage; });
    grps.forEach(g => { if (g.lastMessage) initial[`group-${g.id}`] = g.lastMessage; });
    return initial;
  });

  // Subscribe to live store updates so groups and friends render immediately at 0ms
  useEffect(() => {
    const unsubG = useSocialGroupsStore.subscribe((state) => {
      if (Array.isArray(state.groups)) {
        setGroups(state.groups);
        setLastMessages(prev => {
          const next = { ...prev };
          state.groups.forEach(g => {
            if (g.lastMessage) next[`group-${g.id}`] = g.lastMessage;
          });
          return next;
        });
      }
    });

    const unsubF = useSocialFeedStore.subscribe((state) => {
      if (Array.isArray(state.friends)) {
        setContacts(state.friends);
        setLastMessages(prev => {
          const next = { ...prev };
          state.friends.forEach(f => {
            if (f.lastMessage) next[`direct-${f.id}`] = f.lastMessage;
          });
          return next;
        });
      }
    });

    return () => {
      unsubG();
      unsubF();
    };
  }, []);

  const [replyingTo, setReplyingTo] = useState(null);
  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [forwardSearch, setForwardSearch] = useState('');
  const [forwardSendingId, setForwardSendingId] = useState(null);
  const [swipeState, setSwipeState] = useState({});
  const SWIPE_THRESHOLD = 60;

  const parseMessageContent = (msg) => {
    if (!msg || !msg.content) return { text: "" };
    try {
      const data = JSON.parse(msg.content);
      if (data && typeof data === 'object' && ('text' in data || 'replyTo' in data || 'reactions' in data || 'type' in data)) {
        return data;
      }
    } catch {
      // fallback to plain content
    }
    return {
      text: msg.content,
      isVoiceNote: msg.isVoiceNote,
      duration: msg.duration,
      reactions: msg.reactions || {}
    };
  };

  const handleToggleReaction = (messageId, emoji) => {
    if (!socketRef.current) return;
    socketRef.current.emit('messageReaction', {
      messageId,
      isGroup: selectedChat.type === 'group',
      emoji
    });
  };

  const [typingUsers, setTypingUsers] = useState({});

  // Modals
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [showJoinGroupModal, setShowJoinGroupModal] = useState(null);
  const [showNewDirectChatModal, setShowNewDirectChatModal] = useState(false);
  const [newChatModalMode, setNewChatModalMode] = useState('direct'); // 'direct' | 'group'
  const [newGroupData, setNewGroupData] = useState({ name: '', description: '', isPrivate: false, entryKey: '' });
  const [joinKey, setJoinKey] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  // Message Actions & WhatsApp-style Context Menu
  const [activeMenuMessage, setActiveMenuMessage] = useState(null);
  const [menuReady, setMenuReady] = useState(false);
  const [showCopyToast, setShowCopyToast] = useState(false);
  const [showAllReactions, setShowAllReactions] = useState(false);
  const [infoMessage, setInfoMessage] = useState(null);
  const [starredMessageIds, setStarredMessageIds] = useState(() => {
    try {
      const saved = localStorage.getItem(`lp_starred_messages_${currentUserId}`);
      return saved ? JSON.parse(saved) : {};
    } catch (_) {
      return {};
    }
  });
  const [pinnedMessage, setPinnedMessage] = useState(null);

  // Clear and prevent accidental native iOS text selection while context menu is open
  useEffect(() => {
    if (!activeMenuMessage) {
      setMenuReady(false);
      return;
    }
    const clearSelection = () => {
      if (window.getSelection) {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) {
          sel.removeAllRanges();
        }
      }
    };
    clearSelection();
    document.addEventListener('selectionchange', clearSelection);
    const timer = setTimeout(() => {
      setMenuReady(true);
      clearSelection();
    }, 180);
    return () => {
      document.removeEventListener('selectionchange', clearSelection);
      clearTimeout(timer);
    };
  }, [activeMenuMessage]);


  // Group Details & Member Management states
  const [showGroupDetails, setShowGroupDetails] = useState(false);
  const [groupDetails, setGroupDetails] = useState(null);
  const [loadingGroupDetails, setLoadingGroupDetails] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [friendsToInvite, setFriendsToInvite] = useState([]);
  const [inviteSearch, setInviteSearch] = useState('');
  const [directChatSearch, setDirectChatSearch] = useState('');
  const [activeMemberMenuId, setActiveMemberMenuId] = useState(null);
  const [showGroupMenu, setShowGroupMenu] = useState(false);
  const groupMenuRef = useRef(null);
  const [showEditGroupModal, setShowEditGroupModal] = useState(false);
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDescription, setEditGroupDescription] = useState('');
  const [editGroupFocusField, setEditGroupFocusField] = useState('name');
  const [savingGroupInfo, setSavingGroupInfo] = useState(false);

  const getLocalIdFromMatrixUserId = (matrixUserId) => {
    if (!matrixUserId) return null;
    const match = matrixUserId.match(/@user_(\d+):/);
    return match ? parseInt(match[1]) : matrixUserId;
  };

  const formatMatrixEvent = (event) => {
    const sender = event.getSender();
    const senderId = getLocalIdFromMatrixUserId(sender);
    const receiverId = senderId === currentUserId ? selectedChat?.id : currentUserId;
    return {
      id: event.getId(),
      senderId,
      receiverId,
      content: event.getContent()?.body || '',
      createdAt: new Date(event.getTs()).toISOString(),
    };
  };

  const getOrCreateMatrixRoom = async (friendId) => {
    if (!isMatrixActive || !matrixClient) return null;

    const homeserverDomain = user.matrixCredentials.userId.split(':')[1];
    const friendMatrixId = `@user_${friendId}:${homeserverDomain}`;

    const rooms = matrixClient.getRooms();
    const existingRoom = rooms.find(r => {
      const members = r.getJoinedMembers();
      return members.length === 2 && members.some(m => m.userId === friendMatrixId);
    });

    if (existingRoom) {
      return existingRoom.roomId;
    }

    try {
      const createRes = await matrixClient.createRoom({
        invite: [friendMatrixId],
        preset: "trusted_private_chat",
        is_direct: true
      });
      return createRes.room_id;
    } catch (e) {
      console.error("Failed to create Matrix direct room:", e);
      return null;
    }
  };

  const fetchGroupDetails = async (groupId) => {
    setLoadingGroupDetails(true);
    try {
      const res = await socialApi.get(`/groups/${groupId}`);
      setGroupDetails(res.data);
      
      const memberUserIds = res.data.members.map(m => m.userId);
      const inviteable = contacts.filter(f => !memberUserIds.includes(f.id));
      setFriendsToInvite(inviteable);
    } catch (err) {
      console.error('Failed to fetch group details:', err);
    } finally {
      setLoadingGroupDetails(false);
    }
  };

  const handleToggleOnlyAdminsPost = async (val) => {
    try {
      const res = await socialApi.put(`/groups/${selectedChat.id}/settings`, {
        onlyAdminsCanPost: val
      });
      setGroupDetails(prev => ({
        ...prev,
        onlyAdminsCanPost: res.data.onlyAdminsCanPost
      }));
      setGroups(prev => prev.map(g => g.id === selectedChat.id ? { ...g, onlyAdminsCanPost: res.data.onlyAdminsCanPost } : g));
      setSelectedChat(prev => ({ ...prev, onlyAdminsCanPost: res.data.onlyAdminsCanPost }));
    } catch (err) {
      console.error('Failed to update group settings:', err);
      toast.error('Failed to update group settings');
    }
  };

  const handleSaveGroupInfo = async (e) => {
    e?.preventDefault();
    if (!selectedChat?.id) return;
    if (!editGroupName.trim()) {
      toast.error('Group name cannot be empty');
      return;
    }

    setSavingGroupInfo(true);
    try {
      const res = await socialApi.put(`/groups/${selectedChat.id}/settings`, {
        name: editGroupName.trim(),
        description: editGroupDescription.trim()
      });

      const updated = res.data;
      setGroupDetails(prev => prev ? ({
        ...prev,
        name: updated.name,
        description: updated.description
      }) : prev);

      setGroups(prev => prev.map(g => g.id === selectedChat.id ? {
        ...g,
        name: updated.name,
        description: updated.description
      } : g));

      setSelectedChat(prev => prev ? ({
        ...prev,
        name: updated.name,
        description: updated.description
      }) : prev);

      setShowEditGroupModal(false);
    } catch (err) {
      console.error('Failed to update group information:', err);
      toast.error(err.response?.data?.error || 'Failed to update group information');
    } finally {
      setSavingGroupInfo(false);
    }
  };

  const handleAddMember = async (friendId) => {
    try {
      await socialApi.post(`/groups/${selectedChat.id}/members`, {
        userId: friendId
      });
      await fetchGroupDetails(selectedChat.id);
    } catch (err) {
      console.error('Failed to add member:', err);
      toast.error(err.response?.data?.error || 'Failed to add member');
    }
  };

  const handleRemoveMember = async (memberId) => {
    const confirmed = await confirm({
      title: "Remove Member?",
      message: "Are you sure you want to remove this member from the group?",
      confirmText: "Remove",
      type: "danger"
    });
    if (!confirmed) return;
    try {
      await socialApi.delete(`/groups/${selectedChat.id}/members/${memberId}`);
      await fetchGroupDetails(selectedChat.id);
    } catch (err) {
      console.error('Failed to remove member:', err);
      toast.error(err.response?.data?.error || 'Failed to remove member');
    }
  };

  const handleDeleteGroup = async (groupId) => {
    const confirmed = await confirm({
      title: "Delete Group?",
      message: "Are you sure you want to permanently delete this group? All discussion messages and member data will be deleted. This cannot be undone.",
      confirmText: "Delete Permanently",
      type: "danger"
    });
    if (!confirmed) return;
    try {
      await socialApi.delete(`/groups/${groupId}`);
      setShowGroupDetails(false);
      setSelectedChat(null);
      fetchStoreGroups(true).then(() => fetchData());
      toast.success("Group deleted successfully");
      navigate('/dashboard/social/chats');
    } catch (err) {
      console.error('Failed to delete group:', err);
      toast.error(err.response?.data?.error || 'Failed to delete group');
    }
  };

  const handleTransferOwnership = async (newOwnerId, newOwnerName) => {
    const confirmed = await confirm({
      title: "Transfer Group Ownership?",
      message: `Are you sure you want to transfer ownership of this group to ${newOwnerName}? You will still remain a group admin.`,
      confirmText: "Transfer Ownership",
      type: "warning"
    });
    if (!confirmed) return;
    try {
      await socialApi.post(`/groups/${selectedChat.id}/transfer-ownership`, { newOwnerId });
      toast.success(`Ownership transferred to ${newOwnerName}`);
      await fetchGroupDetails(selectedChat.id);
      fetchStoreGroups(true).then(() => fetchData());
    } catch (err) {
      console.error('Failed to transfer ownership:', err);
      toast.error(err.response?.data?.error || 'Failed to transfer ownership');
    }
  };

  const handleToggleAdminRole = async (targetUserId, currentRole, targetUserName) => {
    const newRole = currentRole === 'admin' ? 'member' : 'admin';
    const confirmed = await confirm({
      title: newRole === 'admin' ? "Promote to Admin?" : "Dismiss as Admin?",
      message: newRole === 'admin' 
        ? `Promote ${targetUserName} to Group Admin? They will be able to manage group settings, post in restricted mode, and moderate messages.`
        : `Demote ${targetUserName} back to regular Member?`,
      confirmText: newRole === 'admin' ? "Make Admin" : "Demote",
      type: newRole === 'admin' ? "info" : "warning"
    });
    if (!confirmed) return;
    try {
      await socialApi.put(`/groups/${selectedChat.id}/members/${targetUserId}/role`, { role: newRole });
      await fetchGroupDetails(selectedChat.id);
    } catch (err) {
      console.error('Failed to update member role:', err);
      toast.error(err.response?.data?.error || 'Failed to update member role');
    }
  };

  useEffect(() => {
    if (selectedChat && selectedChat.type === 'group' && showGroupDetails) {
      fetchGroupDetails(selectedChat.id);
    } else {
      setGroupDetails(null);
      setShowGroupDetails(false);
      setShowGroupMenu(false);
    }
  }, [selectedChat]);

  useEffect(() => {
    if (selectedChat && selectedChat.type === 'group' && showGroupDetails) {
      fetchGroupDetails(selectedChat.id);
    } else {
      setShowGroupMenu(false);
    }
  }, [showGroupDetails]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (groupMenuRef.current && !groupMenuRef.current.contains(e.target)) {
        setShowGroupMenu(false);
      }
    };
    if (showGroupMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showGroupMenu]);

  const socketRef = useRef(null);
  if (currentUserId && !socketRef.current) {
    socketRef.current = getSocialSocket(currentUserId);
  }
  const messagesEndRef = useRef(null);
  const selectedChatRef = useRef(null);
  const showGroupDetailsRef = useRef(false);
  const chatLoadSeq = useRef(0);
  const isInitialScrollRef = useRef(true);
  const longPressTimer = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    selectedChatRef.current = selectedChat;
    if (onToggleHeader) {
      onToggleHeader(!!selectedChat);
    }
  }, [selectedChat, onToggleHeader]);

  useEffect(() => {
    showGroupDetailsRef.current = showGroupDetails;
  }, [showGroupDetails]);

  useEffect(() => {
    return () => {
      if (onToggleHeader) {
        onToggleHeader(false);
      }
    };
  }, [onToggleHeader]);

  const fetchData = async () => {
    const cachedFriends = useSocialFeedStore.getState().friends || [];
    const cachedGroups = useSocialGroupsStore.getState().groups || [];

    if (cachedFriends.length > 0 || cachedGroups.length > 0) {
      setContacts(cachedFriends);
      setGroups(cachedGroups);

      const initialLastMsgs = {};
      cachedFriends.forEach(friend => {
        if (friend.lastMessage) {
          initialLastMsgs[`direct-${friend.id}`] = friend.lastMessage;
        }
      });
      cachedGroups.forEach(group => {
        if (group.lastMessage) {
          initialLastMsgs[`group-${group.id}`] = group.lastMessage;
        }
      });
      setLastMessages(prev => ({ ...prev, ...initialLastMsgs }));
      setLoading(false);

      const prefetchTop = (friends, grps) => {
        const topF = (friends || []).filter(f => f.lastMessage).slice(0, 4);
        const topG = (grps || []).filter(g => g.lastMessage).slice(0, 3);
        topF.forEach(f => {
          const key = `direct-${f.id}`;
          const existing = getCachedMessages(key);
          if (!existing || existing.length === 0) {
            socialApi.get(`/messages/${f.id}`).then(res => {
              if (Array.isArray(res.data) && res.data.length > 0) {
                setCachedMessages(key, res.data);
              }
            }).catch(() => {});
          }
        });
        topG.forEach(g => {
          const key = `group-${g.id}`;
          const existing = getCachedMessages(key);
          if (!existing || existing.length === 0) {
            socialApi.get(`/groups/${g.id}/messages`).then(res => {
              if (Array.isArray(res.data) && res.data.length > 0) {
                setCachedMessages(key, res.data);
              }
            }).catch(() => {});
          }
        });
      };

      prefetchTop(cachedFriends, cachedGroups);

      // Revalidate independently so groups and friends don't block each other
      fetchStoreFriends().then(() => {
        const freshFriends = useSocialFeedStore.getState().friends || [];
        setContacts(freshFriends);
        setLastMessages(prev => {
          const next = { ...prev };
          freshFriends.forEach(f => { if (f.lastMessage) next[`direct-${f.id}`] = f.lastMessage; });
          return next;
        });
      }).catch(() => {});

      fetchStoreGroups().then(() => {
        const freshGroups = useSocialGroupsStore.getState().groups || [];
        setGroups(freshGroups);
        setLastMessages(prev => {
          const next = { ...prev };
          freshGroups.forEach(g => { if (g.lastMessage) next[`group-${g.id}`] = g.lastMessage; });
          return next;
        });
      }).catch(() => {});
    } else {
      try {
        setLoading(true);
        await Promise.all([fetchStoreFriends(), fetchStoreGroups()]);
        const friendsList = useSocialFeedStore.getState().friends;
        const groupsList = useSocialGroupsStore.getState().groups;
        setContacts(friendsList);
        setGroups(groupsList);
        const initialLastMsgs = {};
        friendsList.forEach(friend => {
          if (friend.lastMessage) initialLastMsgs[`direct-${friend.id}`] = friend.lastMessage;
        });
        groupsList.forEach(group => {
          if (group.lastMessage) initialLastMsgs[`group-${group.id}`] = group.lastMessage;
        });
        setLastMessages(initialLastMsgs);
        
        // Prefetch top recent conversations
        const topF = (friendsList || []).filter(f => f.lastMessage).slice(0, 4);
        const topG = (groupsList || []).filter(g => g.lastMessage).slice(0, 3);
        topF.forEach(f => {
          const key = `direct-${f.id}`;
          socialApi.get(`/messages/${f.id}`).then(res => {
            if (Array.isArray(res.data) && res.data.length > 0) {
              setCachedMessages(key, res.data);
            }
          }).catch(() => {});
        });
        topG.forEach(g => {
          const key = `group-${g.id}`;
          socialApi.get(`/groups/${g.id}/messages`).then(res => {
            if (Array.isArray(res.data) && res.data.length > 0) {
              setCachedMessages(key, res.data);
            }
          }).catch(() => {});
        });
      } catch (err) {
        console.error('Failed to fetch chat data:', err);
      } finally {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData();
    socketRef.current = getSocialSocket(currentUserId);

    return () => {
      clearActiveChat();
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!isMatrixActive || !matrixClient) return;

    const handleRoomTimeline = (event, room, toStartOfTimeline) => {
      if (toStartOfTimeline) return;
      if (event.getType() !== "m.room.message") return;

      const active = selectedChatRef.current;
      const senderId = getLocalIdFromMatrixUserId(event.getSender());
      const isFromMe = senderId === currentUserId;

      if (!isFromMe) {
        const isFromActiveUser = active && active.type === 'direct' && senderId === active.id;
        if (isFromActiveUser) {
          setMessages((prev) => {
            if (prev.some(m => m.id === event.getId())) return prev;
            return [...prev, formatMatrixEvent(event)];
          });
        }
      } else if (active && active.type === 'direct') {
        setMessages((prev) => {
          if (prev.some(m => m.id === event.getId())) return prev;
          return [...prev, formatMatrixEvent(event)];
        });
      }

      const formatted = formatMatrixEvent(event);
      setLastMessages((prev) => ({
        ...prev,
        [`direct-${senderId === currentUserId ? (active?.id || senderId) : senderId}`]: formatted
      }));
    };

    matrixClient.on("Room.timeline", handleRoomTimeline);

    return () => {
      matrixClient.removeListener("Room.timeline", handleRoomTimeline);
    };
  }, [isMatrixActive, matrixClient, currentUserId]);

  useEffect(() => {
    if (!socketRef.current) return;

    const handleUserTyping = ({ senderId, isTyping }) => {
      setTypingUsers(prev => ({
        ...prev,
        [senderId]: isTyping
      }));
    };

    const handleMessagesRead = ({ readerId }) => {
      const active = selectedChatRef.current;
      if (active && active.type === 'direct' && active.id?.toString() === readerId?.toString()) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.receiverId?.toString() === readerId?.toString()
              ? { ...msg, isRead: true }
              : msg
          )
        );
      }
    };

    const handleReactionUpdated = ({ messageId, groupId, reactions }) => {
      const active = selectedChatRef.current;
      if (groupId && active && (active.type !== 'group' || String(active.id) !== String(groupId))) {
        return;
      }
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.id === messageId) {
            let parsed = {};
            try {
              parsed = JSON.parse(msg.content);
              if (typeof parsed !== 'object' || parsed === null) parsed = { text: msg.content };
            } catch {
              parsed = { text: msg.content };
            }
            parsed.reactions = reactions;
            return { ...msg, content: JSON.stringify(parsed) };
          }
          return msg;
        })
      );
    };

    socketRef.current.on('userTyping', handleUserTyping);
    socketRef.current.on('messagesRead', handleMessagesRead);
    socketRef.current.on('messageReactionUpdated', handleReactionUpdated);

    const handleDirectMessage = (message) => {
      if (isMatrixActive) return;
      const active = selectedChatRef.current;
      const isSenderActive = active && active.type === 'direct' && message.senderId?.toString() === active.id?.toString();

      if (isSenderActive) {
        setMessages((prev) => [...prev, message]);
        clearUnreadForContact(message.senderId);
        socketRef.current?.emit('readReceipt', { senderId: message.senderId });
      }

      appendCachedMessage(`direct-${message.senderId}`, message);

      setLastMessages((prev) => ({
        ...prev,
        [`direct-${message.senderId}`]: message
      }));
    };

    const handleMessageSent = (savedMessage) => {
      if (isMatrixActive) return;
      const active = selectedChatRef.current;
      const isCurrentChat = active && active.type === 'direct' && (
        String(savedMessage.receiverId) === String(active.id) ||
        String(savedMessage.senderId) === String(active.id)
      );

      if (isCurrentChat) {
        setMessages((prev) => {
          const updated = [...prev];
          const lastOptimisticIdx = updated.map((m) => m.id).lastIndexOf(undefined);
          if (lastOptimisticIdx !== -1) {
            updated[lastOptimisticIdx] = savedMessage;
          } else if (!updated.some(m => String(m.id) === String(savedMessage.id))) {
            updated.push(savedMessage);
          }
          return updated;
        });
      }

      appendCachedMessage(`direct-${savedMessage.receiverId}`, savedMessage);

      setLastMessages((prev) => ({
        ...prev,
        [`direct-${savedMessage.receiverId}`]: savedMessage
      }));
    };

    const handleMessageError = ({ error }) => {
      if (isMatrixActive) return;
      console.error('Socket message error:', error);
      const active = selectedChatRef.current;
      if (active && active.type === 'direct') {
        setMessages((prev) => prev.filter((m, i) => !(i === prev.length - 1 && !m.id && String(m.receiverId) === String(active.id))));
      }
    };

    const handleGroupMessage = (msg) => {
      if (!msg || !msg.groupId) return;
      const active = selectedChatRef.current;
      const isCurrentGroup = active && active.type === 'group' && String(msg.groupId) === String(active.id);

      if (isCurrentGroup) {
        setMessages((prev) => {
          if (prev.some((m) => String(m.id) === String(msg.id))) return prev;

          // If incoming message is from current user, replace matching optimistic message in-place
          if (currentUserId && String(msg.senderId) === String(currentUserId)) {
            const optIndex = prev.findIndex(
              (m) => m.isOptimistic && String(m.senderId) === String(currentUserId)
            );
            if (optIndex !== -1) {
              const updated = [...prev];
              updated[optIndex] = msg;
              return updated;
            }
          }

          return [...prev, msg];
        });
      } else {
        incrementGroupUnread(msg.groupId);
      }

      appendCachedMessage(`group-${msg.groupId}`, msg);

      setLastMessages((prev) => ({
        ...prev,
        [`group-${msg.groupId}`]: msg
      }));
    };

    const handleMessageDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === messageId
            ? { ...msg, isDeleted: true, content: 'This message was deleted' }
            : msg
        )
      );
      setLastMessages((prev) => {
        const updated = { ...prev };
        for (const key in updated) {
          if (updated[key]?.id === messageId) {
            updated[key] = { ...updated[key], isDeleted: true, content: 'This message was deleted' };
          }
        }
        return updated;
      });
    };

    const handleGroupMessageDeleted = ({ messageId, groupId }) => {
      const active = selectedChatRef.current;
      if (active && active.type === 'group' && (!groupId || String(groupId) === String(active.id))) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === messageId
              ? { ...msg, isDeleted: true, content: 'This message was deleted' }
              : msg
          )
        );
      }
      setLastMessages((prev) => {
        const updated = { ...prev };
        for (const key in updated) {
          if (updated[key]?.id === messageId) {
            updated[key] = { ...updated[key], isDeleted: true, content: 'This message was deleted' };
          }
        }
        return updated;
      });
    };

    const handleGroupDeletedSocket = (data) => {
      fetchStoreGroups(true).then(() => fetchData());
      if (selectedChatRef.current?.id === data?.groupId) {
        toast.error(`Group "${data?.groupName || 'Discussion'}" was deleted by ${data?.deletedBy || 'Admin'}`);
        setSelectedChat(null);
        setShowGroupDetails(false);
        navigate('/dashboard/social/chats');
      }
    };

    const handleGroupLockStatusSocket = (data) => {
      if (selectedChatRef.current?.id === data?.groupId) {
        setSelectedChat(prev => prev ? { ...prev, isLocked: data.isLocked } : prev);
        setGroupDetails(prev => prev ? { ...prev, isLocked: data.isLocked } : prev);
        if (data.isLocked) {
          toast.error(data.message || 'This group has been locked by platform administrators.');
        } else {
          toast.success(data.message || 'This group has been unlocked by platform administrators.');
        }
      }
      fetchStoreGroups(true).then(() => fetchData());
    };

    const handleGroupUpdatedSocket = (data) => {
      if (selectedChatRef.current?.id === data?.groupId || selectedChatRef.current?.id === data?.id) {
        fetchGroupDetails(selectedChatRef.current.id);
      }
      fetchStoreGroups(true).then(() => fetchData());
    };

    socketRef.current.on('receiveMessage', handleDirectMessage);
    socketRef.current.on('messageSent', handleMessageSent);
    socketRef.current.on('messageError', handleMessageError);
    socketRef.current.on('receiveGroupMessage', handleGroupMessage);
    socketRef.current.on('messageDeleted', handleMessageDeleted);
    socketRef.current.on('groupMessageDeleted', handleGroupMessageDeleted);
    socketRef.current.on('groupDeleted', handleGroupDeletedSocket);
    socketRef.current.on('groupLockStatusChanged', handleGroupLockStatusSocket);
    socketRef.current.on('groupOwnershipTransferred', handleGroupUpdatedSocket);
    socketRef.current.on('groupMemberRoleUpdated', handleGroupUpdatedSocket);
    socketRef.current.on('groupMemberRemoved', handleGroupUpdatedSocket);
    socketRef.current.on('groupMemberAdded', handleGroupUpdatedSocket);
    socketRef.current.on('groupSettingsUpdated', handleGroupUpdatedSocket);

    return () => {
      socketRef.current?.off('userTyping', handleUserTyping);
      socketRef.current?.off('messagesRead', handleMessagesRead);
      socketRef.current?.off('messageReactionUpdated', handleReactionUpdated);
      socketRef.current?.off('receiveMessage', handleDirectMessage);
      socketRef.current?.off('messageSent', handleMessageSent);
      socketRef.current?.off('messageError', handleMessageError);
      socketRef.current?.off('receiveGroupMessage', handleGroupMessage);
      socketRef.current?.off('messageDeleted', handleMessageDeleted);
      socketRef.current?.off('groupMessageDeleted', handleGroupMessageDeleted);
      socketRef.current?.off('groupDeleted', handleGroupDeletedSocket);
      socketRef.current?.off('groupLockStatusChanged', handleGroupLockStatusSocket);
      socketRef.current?.off('groupOwnershipTransferred', handleGroupUpdatedSocket);
      socketRef.current?.off('groupMemberRoleUpdated', handleGroupUpdatedSocket);
      socketRef.current?.off('groupMemberRemoved', handleGroupUpdatedSocket);
      socketRef.current?.off('groupMemberAdded', handleGroupUpdatedSocket);
      socketRef.current?.off('groupSettingsUpdated', handleGroupUpdatedSocket);
    };
  }, [currentUserId, isMatrixActive]);

  useEffect(() => {
    if (selectedContact && selectedContact.id) {
      const targetPath = `/dashboard/social/chats/${selectedContact.type || 'direct'}/${selectedContact.id}`;
      if (location.pathname !== targetPath) {
        navigate(targetPath, { replace: true });
      }
      if (onClearSelectedContact) {
        onClearSelectedContact();
      }
    }
  }, [selectedContact, location.pathname, onClearSelectedContact, navigate]);

  const selectChat = (chat) => {
    setSelectedChat(chat);
    navigate(`/dashboard/social/chats/${chat.type}/${chat.id}`);
  };

  const handleBack = useCallback(() => {
    if (showGroupDetailsRef.current) {
      setShowGroupDetails(false);
      return;
    }
    inputRef.current?.blur();
    setSelectedChat(null);
    selectedChatRef.current = null;
    localStorage.removeItem('social_selected_chat_contact');
    if (onClearSelectedContact) {
      onClearSelectedContact();
    }
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/dashboard/social/chats', { replace: true });
    }
  }, [onClearSelectedContact, navigate]);

  // Browser back & Android hardware back listener
  useEffect(() => {
    const handlePopState = () => {
      setShowGroupDetails(false);
      const pathSegments = window.location.pathname.split('/').filter(Boolean);
      const isStillInChat = pathSegments[2] === 'chats' && pathSegments[3] && pathSegments[4];
      if (!isStillInChat) {
        inputRef.current?.blur();
        setSelectedChat(null);
        selectedChatRef.current = null;
        localStorage.removeItem('social_selected_chat_contact');
        if (onClearSelectedContact) {
          onClearSelectedContact();
        }
      }
    };
    window.addEventListener('popstate', handlePopState);

    let backButtonHandle = null;
    (async () => {
      try {
        const { App } = await import('@capacitor/app');
        backButtonHandle = await App.addListener('backButton', (event) => {
          if (showGroupDetailsRef.current) {
            setShowGroupDetails(false);
          } else if (selectedChatRef.current) {
            handleBack();
          } else if (event.canGoBack) {
            window.history.back();
          }
        });
      } catch (_) {}
    })();

    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (backButtonHandle && typeof backButtonHandle.remove === 'function') {
        backButtonHandle.remove();
      }
    };
  }, [onClearSelectedContact, handleBack]);

  useEffect(() => {
    const pathSegments = location.pathname.split('/').filter(Boolean);
    const subRoute = pathSegments[2];
    
    if (subRoute === 'chats') {
      const chatType = pathSegments[3];
      const chatIdStr = pathSegments[4];
      
      if (chatType && chatIdStr) {
        const chatId = parseInt(chatIdStr, 10);
        const list = chatType === 'direct' ? contacts : groups;
        const found = list.find(c => c.id?.toString() === chatId.toString());

        if (found) {
          setSelectedChat(prev => {
            if (prev && prev.id === chatId && prev.type === chatType && prev.name) {
              return prev;
            }
            return { ...found, type: chatType };
          });
        } else if (!selectedChat || selectedChat.id !== chatId || selectedChat.type !== chatType || !selectedChat.name) {
          if (!selectedChat || selectedChat.id !== chatId || selectedChat.type !== chatType) {
            setSelectedChat({ id: chatId, type: chatType, name: '' });
          }

          if (chatType === 'direct') {
            socialApi.get(`/users/profile/${chatId}`).then(res => {
              if (res.data) {
                const fetchedName = res.data.name || res.data.fullName || res.data.username || 'User';
                setSelectedChat(prev => (prev && prev.id === chatId ? {
                  ...prev,
                  ...res.data,
                  name: fetchedName,
                  profilePicture: res.data.profilePicture
                } : prev));
              }
            }).catch(() => {});
          } else if (chatType === 'group') {
            socialApi.get(`/groups/${chatId}`).then(res => {
              if (res.data) {
                setSelectedChat(prev => (prev && prev.id === chatId ? {
                  ...prev,
                  ...res.data,
                  name: res.data.name || 'Group'
                } : prev));
              }
            }).catch(() => {});
          }
        }
      } else {
        // Path is /dashboard/social/chats -> conversation list
        setSelectedChat(null);
        localStorage.removeItem('social_selected_chat_contact');
        if (onClearSelectedContact) {
          onClearSelectedContact();
        }
      }
    } else {
      // Left chats tab
      setSelectedChat(null);
      localStorage.removeItem('social_selected_chat_contact');
      if (onClearSelectedContact) {
        onClearSelectedContact();
      }
    }
  }, [location.pathname, contacts, groups, onClearSelectedContact]);

  useEffect(() => {
    isInitialScrollRef.current = true;
    if (!selectedChat) {
      clearActiveChat();
      setMessages([]);
      setLoadingChatHistory(false);
      return;
    }

    const chatKey = selectedChat.type === 'direct' ? `direct-${selectedChat.id}` : `group-${selectedChat.id}`;
    const cached = getCachedMessages(chatKey);

    // Instant 0ms load if cached conversation exists (WhatsApp / Telegram style)
    if (cached && cached.length > 0) {
      setMessages(cached);
      setLoadingChatHistory(false);
    } else {
      setMessages([]);
      setLoadingChatHistory(true);
    }

    const loadSeq = ++chatLoadSeq.current;

    const loadChatHistory = async () => {
      if (isMatrixActive) {
        if (selectedChat.type === 'direct') {
          setActiveChatUser(selectedChat.id);
          clearUnreadForContact(selectedChat.id);
          try {
            const roomId = await getOrCreateMatrixRoom(selectedChat.id);
            if (loadSeq !== chatLoadSeq.current) return;
            if (roomId) {
              selectedChat.matrixRoomId = roomId;
              const room = matrixClient.getRoom(roomId);
              if (room) {
                const events = room.getLiveTimeline().getEvents()
                  .filter(e => e.getType() === "m.room.message");
                const matrixMsgs = events.map(formatMatrixEvent);
                setMessages(matrixMsgs);
                setCachedMessages(chatKey, matrixMsgs);
              } else if (!cached || cached.length === 0) {
                setMessages([]);
              }
            }
          } catch (e) {
            console.error("Failed to load Matrix chat history:", e);
            if (loadSeq === chatLoadSeq.current && (!cached || cached.length === 0)) setMessages([]);
          } finally {
            if (loadSeq === chatLoadSeq.current) setLoadingChatHistory(false);
          }
        }
        return;
      }

      if (selectedChat.type === 'direct') {
        setActiveChatUser(selectedChat.id);
        clearUnreadForContact(selectedChat.id);
        socketRef.current?.emit('readReceipt', { senderId: selectedChat.id });
        try {
          const response = await socialApi.get(`/messages/${selectedChat.id}`);
          if (loadSeq !== chatLoadSeq.current) return;
          const fresh = Array.isArray(response.data) ? response.data : [];
          setMessages(fresh);
          setCachedMessages(chatKey, fresh);
        } catch (err) {
          console.error(err);
          if (loadSeq === chatLoadSeq.current && (!cached || cached.length === 0)) setMessages([]);
        } finally {
          if (loadSeq === chatLoadSeq.current) setLoadingChatHistory(false);
        }
      } else if (selectedChat.type === 'group') {
        setActiveChatGroup(selectedChat.id);
        clearGroupUnread(selectedChat.id);
        try {
          if (socketRef.current) {
            socketRef.current.emit('joinGroup', selectedChat.id);
          }
          const response = await socialApi.get(`/groups/${selectedChat.id}/messages`);
          if (loadSeq !== chatLoadSeq.current) return;
          const fresh = Array.isArray(response.data) ? response.data : [];
          setMessages(fresh);
          setCachedMessages(chatKey, fresh);
        } catch (err) {
          console.error(err);
          if (loadSeq === chatLoadSeq.current && (!cached || cached.length === 0)) setMessages([]);
        } finally {
          if (loadSeq === chatLoadSeq.current) setLoadingChatHistory(false);
        }
      }
    };

    loadChatHistory();
  }, [selectedChat, isMatrixActive]);

  useEffect(() => {
    if (!selectedChat) {
      setPinnedMessage(null);
      return;
    }
    try {
      const chatKey = `${selectedChat.type}-${selectedChat.id}`;
      const saved = localStorage.getItem(`lp_pinned_${chatKey}`);
      setPinnedMessage(saved ? JSON.parse(saved) : null);
    } catch (_) {
      setPinnedMessage(null);
    }
  }, [selectedChat]);

  useEffect(() => {
    if (!messages || messages.length === 0) return;
    if (isInitialScrollRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'auto' });
      isInitialScrollRef.current = false;
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!selectedChat) return;
    if (!inputText.trim()) return;

    if (selectedChat.type === 'direct') {
      const isFriend = contacts.some(c => Number(c.id) === Number(selectedChat.id));
      if (!isFriend) {
        toast.error("You can only message connected friends.");
        return;
      }
    }

    // Immediately keep input focused so keyboard stays open on mobile
    inputRef.current?.focus();

    const textToSend = inputText.trim();

    if (isMatrixActive) {
      if (selectedChat.type === 'direct') {
        const roomId = await getOrCreateMatrixRoom(selectedChat.id);
        if (roomId) {
          try {
            const content = {
              msgtype: "m.text",
              body: textToSend,
            };
            await matrixClient.sendMessage(roomId, content);
            
            const newMessage = {
              senderId: currentUserId,
              receiverId: selectedChat.id,
              content: textToSend,
              createdAt: new Date().toISOString(),
            };
            setMessages((prev) => [...prev, newMessage]);
            setLastMessages((prev) => ({
              ...prev,
              [`direct-${selectedChat.id}`]: newMessage
            }));
          } catch (e) {
            console.error("Failed to send Matrix message:", e);
          }
        }
      }
      setInputText('');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 0);
      return;
    }

    if (selectedChat.type === 'direct') {
      const contentPayload = replyingTo
        ? JSON.stringify({ text: textToSend, replyTo: { id: replyingTo.id, senderId: replyingTo.senderId, text: parseMessageContent(replyingTo).text } })
        : textToSend;
      const newMessage = {
        senderId: currentUserId,
        receiverId: selectedChat.id,
        content: contentPayload,
        createdAt: new Date().toISOString(),
      };

      socketRef.current?.emit('sendMessage', {
        receiverId: selectedChat.id.toString(),
        message: newMessage,
      });

      setMessages((prev) => [...prev, newMessage]);
      appendCachedMessage(`direct-${selectedChat.id}`, newMessage);
      setLastMessages((prev) => ({
        ...prev,
        [`direct-${selectedChat.id}`]: newMessage
      }));
    } else if (selectedChat.type === 'group') {
      const targetGroupId = selectedChat.id;
      const replySenderName = replyingTo ? (
        replyingTo.sender?.name || 
        (replyingTo.senderId === currentUserId ? 'You' : (contacts.find(c => String(c.id) === String(replyingTo.senderId))?.name || 'Member'))
      ) : '';
      const groupContent = replyingTo
        ? JSON.stringify({ 
            text: textToSend, 
            replyTo: { 
              id: replyingTo.id, 
              senderId: replyingTo.senderId, 
              senderName: replySenderName,
              text: parseMessageContent(replyingTo).text 
            } 
          })
        : textToSend;

      const tempId = `temp-grp-${Date.now()}`;
      const optimisticMessage = {
        id: tempId,
        groupId: targetGroupId,
        senderId: currentUserId,
        sender: { id: currentUserId, name: user?.name, avatar: user?.avatar, profilePicture: user?.profilePicture || user?.avatar },
        content: groupContent,
        createdAt: new Date().toISOString(),
        isOptimistic: true,
      };

      // Optimistic append immediately (WhatsApp/Telegram style)
      setMessages((prev) => [...prev, optimisticMessage]);
      setLastMessages((prev) => ({
        ...prev,
        [`group-${targetGroupId}`]: optimisticMessage
      }));

      try {
        const response = await socialApi.post(`/groups/${targetGroupId}/messages`, {
          content: groupContent,
        });
        const savedMessage = response.data;
        
        // Note: Server (datingController) already broadcasts receiveGroupMessage to group room via Socket.io.
        // We do NOT emit 'sendGroupMessage' here to avoid duplicate broadcasts.

        // Replace optimistic message with confirmed server message
        if (selectedChatRef.current && selectedChatRef.current.type === 'group' && String(selectedChatRef.current.id) === String(targetGroupId)) {
          setMessages((prev) => {
            // If socket already inserted the savedMessage:
            if (prev.some(m => String(m.id) === String(savedMessage.id))) {
              return prev.filter(m => m.id !== tempId);
            }
            return prev.map(m => m.id === tempId ? savedMessage : m);
          });
        }
        appendCachedMessage(`group-${targetGroupId}`, savedMessage);
        setLastMessages((prev) => ({
          ...prev,
          [`group-${targetGroupId}`]: savedMessage
        }));
      } catch (err) {
        setMessages((prev) => prev.filter(m => m.id !== tempId));
        console.error(err);
        toast.error(err.response?.data?.error || 'Failed to send message');
      }
    }
    if (socketRef.current && selectedChat && selectedChat.type === 'direct') {
      socketRef.current.emit('typing', { targetId: selectedChat.id, isTyping: false });
    }
    setReplyingTo(null);
    setInputText('');
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleDeleteMessage = async (msg) => {
    if (!msg.id) return;
    const confirmed = await confirm({
      title: "Delete Message?",
      message: "Are you sure you want to delete this message? This action cannot be undone.",
      confirmText: "Delete",
      type: "danger"
    });
    if (!confirmed) return;
    try {
      if (selectedChat.type === 'direct') {
        await socialApi.delete(`/messages/${msg.id}`);
        
        if (socketRef.current) {
          const receiverId = msg.senderId === currentUserId ? msg.receiverId : msg.senderId;
          socketRef.current.emit('deleteMessage', {
            messageId: msg.id,
            receiverId: receiverId
          });
        }
      } else if (selectedChat.type === 'group') {
        await socialApi.delete(`/groups/${selectedChat.id}/messages/${msg.id}`);
        
        if (socketRef.current) {
          socketRef.current.emit('deleteGroupMessage', {
            messageId: msg.id,
            groupId: selectedChat.id
          });
        }
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? { ...m, isDeleted: true, content: 'This message was deleted' }
            : m
        )
      );
      
      setLastMessages((prev) => {
        const updated = { ...prev };
        for (const key in updated) {
          if (updated[key]?.id === msg.id) {
            updated[key] = { ...updated[key], isDeleted: true, content: 'This message was deleted' };
          }
        }
        return updated;
      });
    } catch (err) {
      console.error('Failed to delete message:', err);
      toast.error(err.response?.data?.error || 'Failed to delete message');
    }
  };

  const touchStartPos = useRef({ x: 0, y: 0 });

  const handleStartPress = (e, msg) => {
    if (!msg || msg.isDeleted) return;
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
    }
    if (e.touches && e.touches[0]) {
      touchStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    // Clear any native text selection immediately
    if (window.getSelection) {
      window.getSelection().removeAllRanges();
    }
    document.getSelection()?.empty?.();
    longPressTimer.current = setTimeout(() => {
      if (window.getSelection) {
        window.getSelection().removeAllRanges();
      }
      document.getSelection()?.empty?.();
      if (document.activeElement && document.activeElement.blur) {
        document.activeElement.blur();
      }
      setActiveMenuMessage(msg);
      setShowAllReactions(false);
      if (navigator.vibrate) {
        navigator.vibrate(35);
      }
    }, 380);
  };

  const handleTouchMove = (e) => {
    if (!longPressTimer.current) return;
    if (e.touches && e.touches[0]) {
      const diffX = Math.abs(e.touches[0].clientX - touchStartPos.current.x);
      const diffY = Math.abs(e.touches[0].clientY - touchStartPos.current.y);
      if (diffX > 8 || diffY > 8) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
        if (window.getSelection) {
          window.getSelection().removeAllRanges();
        }
        document.getSelection()?.empty?.();
      }
    }
  };

  const handleEndPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (window.getSelection) {
      window.getSelection().removeAllRanges();
    }
    document.getSelection()?.empty?.();
  };

  const handleCancelPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    if (window.getSelection) {
      window.getSelection().removeAllRanges();
    }
    document.getSelection()?.empty?.();
  };

  const handleToggleStar = (msg) => {
    if (!msg?.id) return;
    setStarredMessageIds((prev) => {
      const isStarred = !prev[msg.id];
      const next = { ...prev, [msg.id]: isStarred };
      try {
        localStorage.setItem(`lp_starred_messages_${currentUserId}`, JSON.stringify(next));
      } catch (_) {}
      toast.success(isStarred ? 'Message starred ⭐' : 'Message unstarred');
      return next;
    });
    setActiveMenuMessage(null);
  };

  const handleTogglePin = (msg) => {
    if (!msg || !selectedChat) return;
    const chatKey = `${selectedChat.type}-${selectedChat.id}`;
    setPinnedMessage((prev) => {
      const next = prev?.id === msg.id ? null : msg;
      try {
        if (next) {
          localStorage.setItem(`lp_pinned_${chatKey}`, JSON.stringify(next));
          toast.success('Message pinned 📌');
        } else {
          localStorage.removeItem(`lp_pinned_${chatKey}`);
          toast.success('Message unpinned');
        }
      } catch (_) {}
      return next;
    });
    setActiveMenuMessage(null);
  };

  const handleForwardMessage = (msg) => {
    setForwardingMessage(msg);
    setActiveMenuMessage(null);
    setShowAllReactions(false);
    setForwardSearch('');
  };

  const handleSendForward = async (target, targetType) => {
    if (!forwardingMessage || !target) return;
    const txtToForward = parseMessageContent(forwardingMessage).text || forwardingMessage.content;
    if (!txtToForward || !txtToForward.trim()) {
      toast.error('No message text to forward');
      return;
    }

    setForwardSendingId(`${targetType}-${target.id}`);

    try {
      if (targetType === 'direct') {
        const newMessage = {
          senderId: currentUserId,
          receiverId: target.id,
          content: txtToForward,
          createdAt: new Date().toISOString(),
        };

        if (isMatrixActive && matrixClient) {
          try {
            const roomId = await getOrCreateMatrixRoom(target.id);
            if (roomId) {
              const content = {
                msgtype: "m.text",
                body: txtToForward,
              };
              await matrixClient.sendMessage(roomId, content);
            }
          } catch (mErr) {
            console.error('Matrix forward error:', mErr);
          }
        } else {
          // Emit via socket
          socketRef.current?.emit('sendMessage', {
            receiverId: target.id.toString(),
            message: newMessage,
          });
        }

        // If currently in this chat, append to messages
        if (selectedChatRef.current && selectedChatRef.current.type === 'direct' && String(selectedChatRef.current.id) === String(target.id)) {
          setMessages((prev) => [...prev, newMessage]);
        }
        appendCachedMessage(`direct-${target.id}`, newMessage);
        setLastMessages((prev) => ({
          ...prev,
          [`direct-${target.id}`]: newMessage
        }));

        toast.success(`Forwarded to ${target.name}!`);
      } else if (targetType === 'group') {
        const targetGroupId = target.id;
        const response = await socialApi.post(`/groups/${targetGroupId}/messages`, {
          content: txtToForward,
        });
        const savedMessage = response.data;

        if (selectedChatRef.current && selectedChatRef.current.type === 'group' && String(selectedChatRef.current.id) === String(targetGroupId)) {
          setMessages((prev) => {
            if (prev.some(m => String(m.id) === String(savedMessage.id))) return prev;
            return [...prev, savedMessage];
          });
        }
        appendCachedMessage(`group-${targetGroupId}`, savedMessage);
        setLastMessages((prev) => ({
          ...prev,
          [`group-${targetGroupId}`]: savedMessage
        }));

        toast.success(`Forwarded to ${target.name}!`);
      }

      setForwardingMessage(null);
    } catch (err) {
      console.error('Failed to forward message:', err);
      toast.error(err.response?.data?.error || 'Failed to forward message');
    } finally {
      setForwardSendingId(null);
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupData.name.trim()) return;

    try {
      const response = await socialApi.post('/groups', {
        name: newGroupData.name,
        description: newGroupData.description,
        isPrivate: newGroupData.isPrivate,
        entryKey: newGroupData.isPrivate ? newGroupData.entryKey : null,
      });

      const created = response.data;
      setShowCreateGroupModal(false);
      setShowNewDirectChatModal(false);
      setNewChatModalMode('direct');
      setNewGroupData({ name: '', description: '', isPrivate: false, entryKey: '' });
      await fetchData();
      navigate(`/dashboard/social/chats/group/${created.id}`);
      toast.success('Group created!');
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to create group');
    }
  };

  const handleJoinGroup = async (group, keyToUse = '') => {
    try {
      await socialApi.post('/groups/join', {
        groupId: group.id,
        entryKey: keyToUse,
      });

      setShowJoinGroupModal(null);
      setJoinKey('');
      await fetchData();
      navigate(`/dashboard/social/chats/group/${group.id}`);
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.error || 'Failed to join group');
    }
  };

  const handleLeaveGroup = async (groupId) => {
    const confirmed = await confirm({
      title: "Leave Group?",
      message: "Are you sure you want to leave this discussion group?",
      confirmText: "Leave",
      type: "danger"
    });
    if (!confirmed) return;
    try {
      await socialApi.post('/groups/leave', { groupId });
      navigate('/dashboard/social/chats');
      await fetchData();
    } catch (err) {
      console.error(err);
    }
  };

  const copyToClipboard = (key) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const getGroupInitials = (name) => {
    return name ? name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'GP';
  };

  // Filter and search active chats
  const activeConversations = [];
  
  if (activeFilter === 'all' || activeFilter === 'direct') {
    contacts.forEach(contact => {
      activeConversations.push({
        ...contact,
        type: 'direct',
        isOnline: onlineUserIds.some(id => id.toString() === contact.id.toString()),
        unreadCount: unreadByContact[contact.id] || 0,
        lastMessage: lastMessages[`direct-${contact.id}`] || null
      });
    });
  }

  if (activeFilter === 'all' || activeFilter === 'groups') {
    groups.filter(g => g.isJoined).forEach(group => {
      activeConversations.push({
        ...group,
        type: 'group',
        unreadCount: unreadByGroup[group.id] || unreadByGroup[String(group.id)] || 0,
        lastMessage: lastMessages[`group-${group.id}`] || null
      });
    });
  }

  activeConversations.sort((a, b) => {
    const aTime = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
    const bTime = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
    return bTime - aTime;
  });

  const filteredConversations = activeConversations.filter(chat =>
    chat.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredForwardContacts = contacts.filter((c) =>
    (c.name || '').toLowerCase().includes(forwardSearch.toLowerCase())
  );
  const filteredForwardGroups = groups.filter((g) =>
    (g.name || '').toLowerCase().includes(forwardSearch.toLowerCase())
  );



  return (
    <div 
      className="bg-white dark:bg-gray-900 md:rounded-3xl md:border md:border-gray-200/80 dark:md:border-gray-800 md:shadow-lg overflow-hidden flex flex-1 w-full h-full min-h-0"
    >
      {/* ── LEFT SIDEBAR: CONVERSATION LIST ── */}
      <div 
        className={`${
          selectedChat ? 'hidden md:flex' : 'flex'
        } flex-col w-full md:w-[340px] lg:w-[380px] h-full min-h-0 shrink-0 border-r border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900`}
      >
        {/* Sidebar Header */}
        <div className="p-3.5 sm:p-4 border-b border-gray-100 dark:border-gray-800 flex flex-col gap-2.5 sm:gap-3 flex-shrink-0">
          {/* Desktop Top Title Row + Compose Button (hidden on mobile to maximize chat area) */}
          <div className="hidden md:flex items-center justify-between">
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white tracking-tight">
              Chats
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowNewDirectChatModal(true);
                  setNewChatModalMode('direct');
                }}
                title="New Chat"
                className="w-10 h-10 rounded-2xl bg-[#FF5722] hover:bg-[#F4511E] text-white flex items-center justify-center transition-all cursor-pointer shadow-sm shadow-orange-500/20 active:scale-95 shrink-0"
              >
                <SquarePen size={18} strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Filter Tabs + Mobile Compose Button */}
          <div className="flex items-center justify-between gap-2 border-b border-gray-100 dark:border-gray-800 pb-2 md:pb-1">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {[
                { id: 'all', name: 'All' },
                { id: 'direct', name: 'Direct' },
                { id: 'groups', name: 'Groups' }
              ].map(filter => {
                const isActive = activeFilter === filter.id;
                return (
                  <button
                    key={filter.id}
                    onClick={() => setActiveFilter(filter.id)}
                    className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer select-none ${
                      isActive 
                        ? 'bg-orange-50 dark:bg-orange-950/40 text-[#FF5722] border border-orange-200/80 dark:border-orange-800/60 shadow-xs'
                        : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-50 dark:hover:bg-gray-800'
                    }`}
                  >
                    {filter.name}
                  </button>
                );
              })}
            </div>

            {/* Mobile-only Compose Button */}
            <button
              type="button"
              onClick={() => {
                setShowNewDirectChatModal(true);
                setNewChatModalMode('direct');
              }}
              title="New Chat"
              className="md:hidden w-9 h-9 rounded-xl bg-[#FF5722] hover:bg-[#F4511E] text-white flex items-center justify-center transition-all cursor-pointer shadow-sm shadow-orange-500/20 active:scale-95 shrink-0"
            >
              <SquarePen size={17} strokeWidth={2.2} />
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input
              type="text"
              placeholder="Search chat or group..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-gray-50 dark:bg-gray-800/70 border border-gray-100 dark:border-gray-700/60 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500/20 transition text-gray-900 dark:text-white placeholder-gray-400 font-medium"
            />
          </div>
        </div>

        {/* Sidebar list items with pb-36 on mobile so every single chat scrolls well above BottomNav */}
        <div className="flex-1 overflow-y-auto p-2 pb-36 md:pb-6 space-y-1 overscroll-y-contain touch-pan-y">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-12 text-xs text-gray-400 gap-2 font-medium">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-[#FF5722] border-t-transparent"></div>
              <span>Syncing chats...</span>
            </div>
          ) : (
            filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-gray-400 text-xs font-semibold leading-relaxed">
                No active conversations found.<br />Tap the top-right button to start chatting!
              </div>
            ) : (
              filteredConversations.map(chat => {
                const isSelected = selectedChat && selectedChat.type === chat.type && selectedChat.id === chat.id;
                const initials = chat.type === 'group' ? getGroupInitials(chat.name) : '';
                const lastMsg = chat.lastMessage;
                const formattedTime = lastMsg ? formatConversationTime(lastMsg.createdAt) : '';
                const isOnline = chat.type === 'direct' && onlineUserIds.some(id => id.toString() === chat.id.toString());
                const isTyping = chat.type === 'direct' && typingUsers[chat.id];

                return (
                  <div
                    key={`${chat.type}_${chat.id}`}
                    onClick={() => selectChat(chat)}
                    className={`flex items-center gap-3 p-3 rounded-2xl cursor-pointer transition select-none ${
                      isSelected 
                        ? 'bg-[#FFF7F2] dark:bg-gray-800/90 border-l-4 border-[#FF5722] shadow-xs' 
                        : 'hover:bg-gray-50 dark:hover:bg-gray-800/40 border-l-4 border-transparent'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      {chat.type === 'direct' ? (
                        <UserAvatar 
                          src={chat.profilePicture} 
                          name={chat.name} 
                          className="w-12 h-12 rounded-full border border-gray-100 dark:border-gray-700" 
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-white bg-gradient-to-tr from-teal-500 to-emerald-500 shadow-xs text-sm">
                          {initials}
                        </div>
                      )}
                      {chat.type === 'direct' && isOnline && (
                        <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-white dark:border-gray-900 rounded-full"></span>
                      )}
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-baseline mb-1">
                        <h4 className="text-sm font-bold text-gray-900 dark:text-white truncate">
                          {chat.name}
                        </h4>
                        {formattedTime && (
                          <span className="text-[11px] text-gray-400 dark:text-gray-500 font-medium shrink-0 ml-1">
                            {formattedTime}
                          </span>
                        )}
                      </div>
                      
                      <div className="flex justify-between items-center gap-2">
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate font-normal">
                          {isTyping ? (
                            <span className="text-emerald-500 font-semibold animate-pulse">typing...</span>
                          ) : lastMsg ? (
                            (lastMsg.senderId === currentUserId 
                              ? 'You: ' 
                              : (chat.type === 'group' && lastMsg.sender?.name 
                                  ? `${lastMsg.sender.name.split(' ')[0]}: ` 
                                  : '')) + (parseMessageContent(lastMsg).text || 'Message')
                          ) : (
                            chat.type === 'group' ? 'Tap to open group' : 'Tap to start chatting'
                          )}
                        </p>
                        
                        {chat.unreadCount > 0 && (
                          <span className="bg-[#FF5722] text-white text-[10px] font-black px-1.5 py-0.5 rounded-full shrink-0 min-w-[18px] text-center shadow-xs">
                            {chat.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )
          )}
        </div>
      </div>

      {/* ── RIGHT PANEL: ACTIVE CONVERSATION WINDOW ── */}
      <div 
        className={`${
          selectedChat 
            ? 'flex fixed inset-0 z-[70] md:static md:z-auto w-full h-[100dvh] md:h-full' 
            : 'hidden md:flex'
        } flex-1 flex-row h-full min-h-0 min-w-0 max-w-full overflow-hidden bg-[#FAF7F2]/40 dark:bg-gray-900 relative`}
      >
        {selectedChat ? (
          <>
            <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 w-full max-w-full overflow-hidden relative">
              {/* Active Conversation Header */}
              <div className="p-3 sm:p-4 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between gap-2 flex-shrink-0 z-10 shadow-xs pt-[calc(0.75rem+var(--sat,0px))] md:pt-3 min-w-0 max-w-full">
                <div 
                  onClick={() => {
                    if (selectedChat.type === 'group') {
                      setShowGroupDetails(true);
                    } else if (selectedChat.type === 'direct' && selectedChat.id) {
                      if (onViewProfile) {
                        onViewProfile(selectedChat.id);
                      }
                    }
                  }}
                  className="flex-1 flex items-center gap-2.5 sm:gap-3.5 min-w-0 cursor-pointer hover:opacity-90 active:scale-[0.99] transition-all"
                >
                  {/* Mobile Back Arrow Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleBack();
                    }}
                    className="md:hidden p-1.5 -ml-1 rounded-full text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 active:scale-90 transition cursor-pointer shrink-0"
                    aria-label="Back to chats"
                  >
                    <ArrowLeft size={20} className="stroke-[2.25]" />
                  </button>

                  {/* Avatar */}
                  <div className="relative shrink-0">
                    {selectedChat.type === 'direct' ? (
                      <UserAvatar 
                        src={selectedChat.profilePicture} 
                        name={selectedChat.name || 'User'} 
                        className="w-11 h-11 rounded-full border border-gray-100 dark:border-gray-700 shrink-0" 
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm text-white bg-gradient-to-tr from-teal-500 to-emerald-500 shrink-0 shadow-xs">
                        {getGroupInitials(selectedChat.name || 'Group')}
                      </div>
                    )}
                    {selectedChat.type === 'direct' && onlineUserIds.some(id => id.toString() === selectedChat.id?.toString()) && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-gray-900 rounded-full"></span>
                    )}
                  </div>

                  {/* Name & Status */}
                  <div className="flex-1 min-w-0 overflow-hidden">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h3 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base truncate min-w-0">
                        {selectedChat.name || (selectedChat.type === 'direct' ? 'Friend' : 'Group')}
                      </h3>
                      {selectedChat.type === 'group' && (
                        selectedChat.isPrivate ? (
                          <span className="flex items-center gap-0.5 text-[9px] text-red-500 bg-red-50 dark:bg-red-950/20 px-1.5 py-0.5 rounded-md font-bold uppercase shrink-0">
                            <Lock size={8} /> Private
                          </span>
                        ) : (
                          <span className="flex items-center gap-0.5 text-[9px] text-emerald-600 bg-emerald-50 dark:bg-emerald-950/20 px-1.5 py-0.5 rounded-md font-bold uppercase shrink-0">
                            <Unlock size={8} /> Public
                          </span>
                        )
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs mt-0.5 min-w-0">
                      {selectedChat.type === 'direct' ? (
                        typingUsers[selectedChat.id] ? (
                          <span className="text-emerald-500 font-semibold animate-pulse truncate">typing...</span>
                        ) : onlineUserIds.some(id => id.toString() === selectedChat.id?.toString()) ? (
                          <span className="flex items-center gap-1 text-emerald-500 font-medium truncate">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span> Online
                          </span>
                        ) : (
                          <span className="text-gray-400 font-medium truncate">Offline</span>
                        )
                      ) : (
                        <span className="text-gray-400 font-medium truncate block min-w-0 flex-1">
                          {selectedChat.memberCount ? `${selectedChat.memberCount} members` : ''}
                          {selectedChat.description ? (selectedChat.memberCount ? ` • ${selectedChat.description}` : selectedChat.description) : (!selectedChat.memberCount ? 'Tap for group info' : '')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Header Right Actions */}
                <div className="flex items-center gap-1 shrink-0">
                  {selectedChat.type === 'group' && (
                    <>
                      {selectedChat.entryKey && (
                        <div className="hidden sm:flex items-center gap-1.5 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 px-2.5 py-1.5 rounded-xl">
                          <span className="text-[10px] font-bold text-gray-400 uppercase">Key:</span>
                          <code className="text-xs font-mono font-bold text-[#FF5722]">{selectedChat.entryKey}</code>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(selectedChat.entryKey)}
                            className="text-gray-400 hover:text-[#FF5722] transition flex items-center cursor-pointer"
                            title="Copy Entry Key"
                          >
                            {copiedKey ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleLeaveGroup(selectedChat.id)}
                        title="Leave Group"
                        className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl transition cursor-pointer"
                      >
                        <LogOut size={18} />
                      </button>
                    </>
                  )}
                  <button 
                    type="button"
                    onClick={() => {
                      if (selectedChat.type === 'group') {
                        setShowGroupDetails(true);
                      }
                    }}
                    className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-xl transition cursor-pointer"
                    title={selectedChat.type === 'group' ? "Group Info" : "Options"}
                  >
                    <MoreVertical size={18} />
                  </button>
                </div>
              </div>

              {/* WhatsApp-Style Pinned Message Banner */}
              {pinnedMessage && (
                <div className="bg-amber-50/95 dark:bg-amber-950/60 border-b border-amber-200/60 dark:border-amber-900/60 px-3.5 py-1.5 flex items-center justify-between gap-2 text-xs z-10 shrink-0">
                  <div 
                    className="flex items-center gap-2 min-w-0 cursor-pointer flex-1"
                    onClick={() => {
                      const el = document.getElementById(`msg-${pinnedMessage.id}`);
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.classList.add('ring-2', 'ring-amber-400');
                        setTimeout(() => el.classList.remove('ring-2', 'ring-amber-400'), 1500);
                      } else {
                        toast(parseMessageContent(pinnedMessage).text || pinnedMessage.content, { icon: '📌' });
                      }
                    }}
                  >
                    <Pin size={13} className="text-amber-600 dark:text-amber-400 shrink-0 fill-amber-500/20" />
                    <div className="min-w-0 truncate">
                      <span className="font-bold text-amber-700 dark:text-amber-300 mr-1.5">Pinned Message:</span>
                      <span className="text-gray-700 dark:text-gray-300 font-medium">
                        {parseMessageContent(pinnedMessage).text || pinnedMessage.content}
                      </span>
                    </div>
                  </div>
                  <button 
                    onClick={() => handleTogglePin(pinnedMessage)} 
                    className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full cursor-pointer shrink-0"
                    title="Unpin message"
                  >
                    <X size={13} />
                  </button>
                </div>
              )}

              {/* Chat Message Stream Area */}
              <div 
                onClick={() => {
                  inputRef.current?.blur();
                }}
                onTouchMove={() => {
                  if (document.activeElement === inputRef.current) {
                    inputRef.current?.blur();
                  }
                }}
                className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-3 bg-[#FAF7F2]/60 dark:bg-gray-950/60 relative w-full"
              >
                {messages.map((msg, index) => {
                  const isMine = msg.senderId === currentUserId;
                  const senderName = msg.sender?.name || '';
                  const senderPic = msg.sender?.profilePicture || '/default-avatar.png';
                  const formattedTime = new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

                  const parsed = parseMessageContent(msg);
                  const reactions = parsed.reactions || {};
                  const reactionEntries = Object.entries(reactions);

                  // Date Separator logic
                  const currentDateLabel = getMessageDateLabel(msg.createdAt);
                  const prevDateLabel = index > 0 ? getMessageDateLabel(messages[index - 1].createdAt) : null;
                  const showDateSeparator = currentDateLabel && currentDateLabel !== prevDateLabel;

                  // Swipe-to-reply state
                  const sw = swipeState[index] || { x: 0, triggered: false };
                  const swipeX = isMine
                    ? Math.min(0, Math.max(-(SWIPE_THRESHOLD + 10), sw.x))
                    : Math.max(0, Math.min(SWIPE_THRESHOLD + 10, sw.x));
                  const showReplyArrow = Math.abs(swipeX) > 15;

                  return (
                    <div key={msg.id || index} className="flex flex-col gap-3 w-full min-w-0 max-w-full">
                      {/* Date Separator Pill */}
                      {showDateSeparator && (
                        <div className="flex justify-center my-2 w-full">
                          <div className="bg-white dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-3.5 py-1 rounded-full text-[11px] font-bold shadow-xs border border-gray-100 dark:border-gray-700/80 select-none">
                            {currentDateLabel}
                          </div>
                        </div>
                      )}

                      <div
                        className={`group flex items-start w-full max-w-[85%] md:max-w-[72%] ${isMine ? 'ml-auto justify-end' : 'mr-auto justify-start'} relative overflow-hidden`}
                        onTouchStart={(e) => {
                          if (msg.isDeleted) return;
                          setSwipeState(prev => ({ ...prev, [index]: { startX: e.touches[0].clientX, x: 0, triggered: false } }));
                        }}
                        onTouchMove={(e) => {
                          const state = swipeState[index];
                          if (!state || state.triggered) return;
                          const dx = e.touches[0].clientX - state.startX;
                          const clamped = isMine
                            ? Math.max(-(SWIPE_THRESHOLD + 10), Math.min(0, dx))
                            : Math.min(SWIPE_THRESHOLD + 10, Math.max(0, dx));
                          if (Math.abs(clamped) >= SWIPE_THRESHOLD) {
                            setReplyingTo(msg);
                            setSwipeState(prev => ({ ...prev, [index]: { x: 0, triggered: true } }));
                          } else {
                            setSwipeState(prev => ({ ...prev, [index]: { ...prev[index], x: clamped } }));
                          }
                        }}
                        onTouchEnd={() => {
                          setSwipeState(prev => ({ ...prev, [index]: { x: 0, triggered: false } }));
                        }}
                      >
                        {/* Reply swipe indicator */}
                        {showReplyArrow && (
                          <div
                            className={`absolute top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-full bg-orange-100 dark:bg-orange-900/50 border border-orange-300 dark:border-orange-700 pointer-events-none z-10 ${isMine ? 'right-0' : 'left-0'}`}
                            style={{ opacity: Math.min(1, Math.abs(swipeX) / SWIPE_THRESHOLD) }}
                          >
                            <CornerUpLeft size={12} className={`text-[#FF5722] ${isMine ? 'scale-x-[-1]' : ''}`} />
                          </div>
                        )}

                        {/* Sliding wrapper */}
                        <div
                          className={`flex items-start gap-2 w-full min-w-0 max-w-full ${isMine ? 'flex-row-reverse' : ''}`}
                          style={{ transform: `translateX(${swipeX}px)`, transition: swipeX === 0 ? 'transform 0.2s ease' : 'none' }}
                        >
                          {/* Avatar for group messages or incoming */}
                          {!isMine && (
                            <UserAvatar
                              src={selectedChat.type === 'group' ? senderPic : selectedChat.profilePicture}
                              name={selectedChat.type === 'group' ? senderName : selectedChat.name}
                              className="w-8 h-8 rounded-full shrink-0 mt-0.5"
                              textClassName="text-xs font-bold"
                            />
                          )}

                          <div className={`flex flex-col min-w-0 max-w-full ${isMine ? 'items-end' : 'items-start flex-1 max-w-[calc(100%-2.5rem)]'}`}>
                            {/* Sender name for group messages */}
                            {selectedChat.type === 'group' && !isMine && (
                              <span
                                onClick={() => onViewProfile && onViewProfile(msg.senderId)}
                                className="text-[10px] font-bold text-[#FF5722] ml-1 mb-0.5 cursor-pointer hover:underline truncate max-w-full"
                              >
                                {senderName}
                              </span>
                            )}

                            {/* Message bubble */}
                            <div
                              id={`msg-${msg.id}`}
                              className={`chat-bubble-selectable rounded-2xl px-3.5 py-2.5 shadow-xs text-sm relative select-none cursor-pointer transition-transform duration-100 w-fit max-w-full min-w-0 break-words ${
                                isMine
                                  ? 'bg-[#FFEADB] text-gray-900 dark:bg-orange-950/70 dark:text-orange-50 rounded-tr-xs border border-orange-200/50 dark:border-orange-800/40'
                                  : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-tl-xs border border-gray-100/90 dark:border-gray-700/80'
                              }`}
                              style={{
                                WebkitTouchCallout: 'none',
                                WebkitUserSelect: 'none',
                                userSelect: 'none',
                                touchAction: 'manipulation',
                              }}
                              onMouseDown={(e) => !msg.isDeleted && handleStartPress(e, msg)}
                              onMouseUp={handleEndPress}
                              onMouseLeave={handleCancelPress}
                              onTouchStart={(e) => !msg.isDeleted && handleStartPress(e, msg)}
                              onTouchEnd={handleEndPress}
                              onTouchMove={handleTouchMove}
                              onContextMenu={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (window.getSelection) window.getSelection().removeAllRanges();
                                if (!msg.isDeleted) { setActiveMenuMessage(msg); }
                              }}
                              title={!msg.isDeleted ? 'Long press for options' : undefined}
                            >
                              {/* Reply quote strip */}
                              {!msg.isDeleted && parsed.replyTo && (
                                <div 
                                  className={`mb-2 pl-2.5 pr-2 py-1 rounded-lg border-l-3 select-none w-full max-w-full min-w-0 overflow-hidden ${
                                    isMine ? 'border-[#FF5722] bg-white/60 dark:bg-black/20' : 'border-[#FF5722] bg-orange-50 dark:bg-orange-950/20'
                                  }`}
                                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                                >
                                  <p className="text-[9px] font-bold text-[#FF5722] mb-0.5 select-none truncate max-w-full">
                                    {parsed.replyTo.senderId === currentUserId 
                                      ? 'You' 
                                      : (parsed.replyTo.senderName || contacts.find(c => c.id?.toString() === parsed.replyTo.senderId?.toString())?.name || 'Member')}
                                  </p>
                                  <p className="text-[10px] text-gray-600 dark:text-gray-300 truncate max-w-full font-medium select-none">
                                    {parsed.replyTo.text || 'Message'}
                                  </p>
                                </div>
                              )}

                              {/* Message text */}
                              {msg.isDeleted ? (
                                <div className="flex items-center gap-1.5 text-gray-400 dark:text-gray-500 italic text-xs py-0.5 select-none">
                                  <span>This message was deleted</span>
                                </div>
                              ) : (
                                <p 
                                  className="break-words font-normal text-xs sm:text-sm leading-relaxed whitespace-pre-wrap select-none max-w-full [overflow-wrap:anywhere]"
                                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                                >
                                  {parsed?.text || msg.content}
                                </p>
                              )}

                              {/* Timestamp, star & read receipts */}
                              <div className={`flex items-center gap-1 justify-end mt-1 text-[9px] font-medium shrink-0 select-none ${
                                isMine ? 'text-[#FF5722]/80 dark:text-orange-300/80' : 'text-gray-400 dark:text-gray-500'
                              }`}>
                                {starredMessageIds[msg.id] && (
                                  <Star size={9} className="text-amber-500 fill-amber-500 shrink-0" />
                                )}
                                <span className="shrink-0">{formattedTime}</span>
                                {isMine && !msg.isDeleted && (
                                  <CheckCheck size={13} className="text-[#FF5722] shrink-0" />
                                )}
                              </div>
                            </div>

                            {/* Reaction capsules */}
                            {reactionEntries.length > 0 && (
                              <div className={`flex flex-wrap gap-1 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                                {reactionEntries.map(([emoji, users]) => {
                                  const count = Array.isArray(users) ? users.length : 0;
                                  const reacted = Array.isArray(users) && users.includes(currentUserId?.toString());
                                  return (
                                    <button key={emoji} onClick={() => handleToggleReaction(msg.id, emoji)}
                                      className={`flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-bold border transition-all active:scale-95 cursor-pointer ${
                                        reacted
                                          ? 'bg-orange-100 dark:bg-orange-900/40 border-orange-400 text-[#FF5722]'
                                          : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                                      }`}>
                                      <span>{emoji}</span>
                                      {count > 0 && <span className="text-[9px]">{count}</span>}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {loadingChatHistory && messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 bg-transparent">
                    <div className="w-12 h-12 rounded-full bg-orange-100 dark:bg-gray-800 flex items-center justify-center text-[#FF5722] mb-3 animate-pulse">
                      <MessageCircle size={22} className="animate-spin" />
                    </div>
                    <p className="text-xs text-gray-400 dark:text-gray-500 font-medium">
                      Loading messages...
                    </p>
                  </div>
                )}

                {!loadingChatHistory && messages.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center px-6 py-8 bg-transparent w-full max-w-full overflow-hidden">
                    <div className="w-14 h-14 bg-white dark:bg-gray-800 border border-orange-100 dark:border-gray-700 rounded-2xl flex items-center justify-center text-[#FF5722] mb-3 shadow-sm shrink-0">
                      <MessageCircle size={24} />
                    </div>
                    <h4 className="font-bold text-gray-800 dark:text-gray-200 text-sm mb-1 max-w-xs w-full break-words">
                      Start your conversation with {selectedChat.name || 'this contact'}
                    </h4>
                    <p className="text-xs text-gray-400 dark:text-gray-500 max-w-xs w-full break-words leading-relaxed font-medium">
                      Say hello to start discussing topics, study materials, and shared notes!
                    </p>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Bottom Input Bar */}
              {selectedChat.type === 'group' && selectedChat.isLocked ? (
                <div className="p-4 border-t border-amber-200/60 dark:border-amber-900/40 bg-amber-50/80 dark:bg-amber-950/30 text-center text-xs font-semibold text-amber-700 dark:text-amber-400 select-none flex items-center justify-center gap-2">
                  <Lock size={15} className="text-amber-600 dark:text-amber-400" />
                  <span>This group has been locked by platform administrators. Messaging is temporarily disabled.</span>
                </div>
              ) : selectedChat.type === 'group' && selectedChat.onlyAdminsCanPost && !selectedChat.isGroupAdmin && selectedChat.creatorId !== currentUserId ? (
                <div className="p-4 border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 text-center text-xs font-bold text-gray-400 select-none flex items-center justify-center gap-2">
                  <ShieldAlert size={15} />
                  <span>Only group admins can send messages in this group</span>
                </div>
              ) : selectedChat.type === 'direct' && !contacts.some(c => Number(c.id) === Number(selectedChat.id)) ? (
                <div className="border-t border-gray-100 dark:border-gray-800 bg-[#FFF7F2] dark:bg-gray-850 p-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left select-none">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-orange-100 dark:bg-orange-950/50 text-[#FF5722] flex items-center justify-center shrink-0">
                      <UserPlus size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-bold text-gray-900 dark:text-white truncate">
                        Connect to Message
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        You and {selectedChat.name || 'this student'} must be connected friends before messaging.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewProfile && onViewProfile(selectedChat.id)}
                    className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs shadow-xs transition active:scale-95 cursor-pointer shrink-0"
                  >
                    View Profile to Connect
                  </button>
                </div>
              ) : (
                <div className="border-t border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex flex-col flex-shrink-0 z-10 p-3 sm:p-4 pb-[max(1rem,calc(var(--sab,0px)+0.75rem))]">
                  {/* Reply Banner */}
                  {replyingTo && (
                    <div className="mx-1 mb-2 p-2.5 bg-[#FFF7F2] dark:bg-orange-950/20 border-l-3 border-[#FF5722] rounded-xl flex items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-bold text-[#FF5722] mb-0.5">
                          Replying to {replyingTo.senderId === currentUserId ? 'yourself' : (replyingTo.sender?.name || contacts.find(c => c.id?.toString() === replyingTo.senderId?.toString())?.name || 'Member')}
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-300 truncate font-medium">
                          {parseMessageContent(replyingTo).text || 'Message'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReplyingTo(null)}
                        className="text-gray-400 hover:text-red-500 transition cursor-pointer shrink-0 p-1"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  {/* Input Form */}
                  <form 
                    onSubmit={handleSendMessage} 
                    className="flex items-center gap-2.5 min-w-0 max-w-full"
                  >
                    <div className="flex-1 min-w-0 flex items-center bg-gray-50/80 dark:bg-gray-800/80 border border-gray-200/80 dark:border-gray-700/80 rounded-full px-4 py-1.5 focus-within:ring-2 focus-within:ring-orange-500/20 focus-within:border-orange-300 transition-all shadow-xs">
                      <input
                        ref={inputRef}
                        type="text"
                        value={inputText}
                        onChange={(e) => {
                          setInputText(e.target.value);
                          if (socketRef.current && selectedChat && selectedChat.type === 'direct') {
                            socketRef.current.emit('typing', {
                              receiverId: selectedChat.id,
                              isTyping: e.target.value.length > 0
                            });
                          }
                        }}
                        placeholder={selectedChat.type === 'group' && selectedChat.onlyAdminsCanPost ? "Post as group admin..." : "Type a message..."}
                        className="w-full bg-transparent border-none outline-none text-xs sm:text-sm text-gray-800 dark:text-gray-100 placeholder-gray-400 py-1"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={!inputText.trim()}
                      className="w-10 h-10 rounded-full bg-[#FF5722] text-white flex items-center justify-center hover:bg-[#F4511E] disabled:opacity-40 disabled:hover:bg-[#FF5722] transition-all shadow-md shadow-orange-500/20 cursor-pointer disabled:cursor-not-allowed shrink-0"
                    >
                      <Send size={18} className="translate-x-0.5" />
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Group Details Sliding Panel */}
            {showGroupDetails && (
              <div className="w-full md:w-[320px] lg:w-[360px] shrink-0 h-full bg-white dark:bg-gray-900 border-l border-gray-100 dark:border-gray-800 flex flex-col z-20 absolute md:static inset-y-0 right-0 shadow-xl md:shadow-none animate-in slide-in-from-right duration-300">
                <div className="p-4 border-b border-gray-100 dark:border-gray-800 bg-white dark:bg-gray-900 flex items-center justify-between flex-shrink-0 pt-[calc(1rem+var(--sat,0px))] md:pt-4">
                  <h3 className="font-bold text-gray-900 dark:text-white text-base">Group Info</h3>
                  <div className="flex items-center gap-1">
                    {/* 3-Dot Group Options Menu */}
                    <div className="relative" ref={groupMenuRef}>
                      <button 
                        type="button"
                        onClick={() => setShowGroupMenu(prev => !prev)}
                        className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                        title="Group Options"
                      >
                        <MoreVertical size={18} />
                      </button>

                      <AnimatePresence>
                        {showGroupMenu && (
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: -4 }}
                            transition={{ duration: 0.15 }}
                            className="absolute right-0 top-9 w-52 bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-2xl shadow-2xl py-1.5 z-50 overflow-hidden"
                          >
                            {(groupDetails?.isGroupAdmin || groupDetails?.isMainAdmin) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowGroupMenu(false);
                                    setEditGroupName(groupDetails.name || '');
                                    setEditGroupDescription(groupDetails.description || '');
                                    setEditGroupFocusField('name');
                                    setShowEditGroupModal(true);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center gap-2.5 transition cursor-pointer"
                                >
                                  <SquarePen size={14} className="text-[#FF5722]" />
                                  <span>Edit Name</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowGroupMenu(false);
                                    setEditGroupName(groupDetails.name || '');
                                    setEditGroupDescription(groupDetails.description || '');
                                    setEditGroupFocusField('description');
                                    setShowEditGroupModal(true);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center gap-2.5 transition cursor-pointer"
                                >
                                  <Edit2 size={14} className="text-[#FF5722]" />
                                  <span>Edit Description</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowGroupMenu(false);
                                    handleToggleOnlyAdminsPost(!groupDetails.onlyAdminsCanPost);
                                  }}
                                  className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center justify-between gap-2.5 transition cursor-pointer"
                                >
                                  <div className="flex items-center gap-2.5">
                                    <ShieldCheck size={14} className="text-blue-500" />
                                    <span>Only Admins Post</span>
                                  </div>
                                  <span className={`text-[9px] px-1.5 py-0.5 rounded-md font-bold uppercase ${
                                    groupDetails.onlyAdminsCanPost 
                                      ? 'bg-orange-100 dark:bg-orange-950/40 text-[#FF5722]' 
                                      : 'bg-gray-100 dark:bg-gray-700 text-gray-400'
                                  }`}>
                                    {groupDetails.onlyAdminsCanPost ? 'ON' : 'OFF'}
                                  </span>
                                </button>

                                <div className="h-px bg-gray-100 dark:bg-gray-700/60 my-1"></div>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setShowGroupMenu(false);
                                handleLeaveGroup(selectedChat.id);
                              }}
                              className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20 flex items-center gap-2.5 transition cursor-pointer"
                            >
                              <LogOut size={14} className="text-amber-500" />
                              <span>Leave Group</span>
                            </button>

                            {(groupDetails?.isCreator || groupDetails?.isMainAdmin) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowGroupMenu(false);
                                  handleDeleteGroup(selectedChat.id);
                                }}
                                className="w-full text-left px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 flex items-center gap-2.5 transition cursor-pointer"
                              >
                                <Trash2 size={14} className="text-red-500" />
                                <span>Delete Group</span>
                              </button>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <button 
                      type="button"
                      onClick={() => setShowGroupDetails(false)}
                      className="p-1.5 rounded-xl text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition cursor-pointer"
                      title="Close"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {loadingGroupDetails ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-gray-400 gap-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-[#FF5722] border-t-transparent"></div>
                    <span className="text-xs font-bold">Loading group details...</span>
                  </div>
                ) : groupDetails ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-5">
                    {/* Locked Status Banner */}
                    {groupDetails.isLocked && (
                      <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl flex items-center gap-2.5 text-amber-700 dark:text-amber-400">
                        <Lock size={16} className="shrink-0 text-amber-500" />
                        <p className="text-xs font-semibold leading-snug">
                          Frozen by Platform Administrator. Messaging is currently disabled.
                        </p>
                      </div>
                    )}

                    {/* Main Info */}
                    <div className="flex flex-col items-center text-center gap-3 select-none">
                      <div className="w-20 h-20 rounded-full flex items-center justify-center font-bold text-2xl text-white bg-gradient-to-tr from-teal-500 to-emerald-500 shadow-sm">
                        {getGroupInitials(groupDetails.name)}
                      </div>
                      <div>
                        <h4 className="font-bold text-gray-900 dark:text-white text-base">{groupDetails.name}</h4>
                        <p className="text-xs text-gray-400 mt-0.5">Created on {new Date(groupDetails.createdAt).toLocaleDateString()}</p>
                        {groupDetails.creator && (
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            Created by <span className="font-semibold text-gray-700 dark:text-gray-300">{groupDetails.creator.name}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Description */}
                    <div className="bg-gray-50 dark:bg-gray-800/60 p-3.5 rounded-2xl border border-gray-100 dark:border-gray-700/60">
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Description</span>
                      <p className="text-xs text-gray-700 dark:text-gray-300 font-normal leading-relaxed whitespace-pre-wrap">
                        {groupDetails.description || (
                          <span className="text-gray-400 italic">No description provided.</span>
                        )}
                      </p>
                    </div>



                    {/* Members List */}
                    <div className="space-y-3">
                      <div className="flex justify-between items-center select-none">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                          Members ({groupDetails.members.length})
                        </span>
                        {(groupDetails.isGroupAdmin || groupDetails.isMainAdmin) && (
                          <button
                            onClick={() => setShowAddMemberModal(true)}
                            className="flex items-center gap-1 text-[10px] text-[#FF5722] hover:text-orange-600 font-bold uppercase tracking-wider bg-orange-50 dark:bg-orange-950/20 px-2.5 py-1.5 rounded-xl transition cursor-pointer"
                          >
                            <Plus size={10} strokeWidth={3} /> Add Member
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {groupDetails.members.map((member) => {
                          const isCreator = member.userId === groupDetails.creatorId;
                          const isCoAdmin = member.role === 'admin';
                          const isMe = member.userId === currentUserId;
                          const amICreatorOrMainAdmin = (groupDetails.creatorId === currentUserId) || groupDetails.isMainAdmin;
                          const amICoAdmin = (groupDetails.isGroupAdmin || groupDetails.userRole === 'admin') && !amICreatorOrMainAdmin;
                          const canManageThisMember = (amICreatorOrMainAdmin && !isCreator && !isMe) || (amICoAdmin && !isCreator && !isCoAdmin && !isMe);
                          const u = member.user;
                          if (!u) return null;
                          
                          return (
                            <div key={member.id} className="relative flex items-center justify-between gap-2 p-2 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-800/40 transition">
                              <div 
                                onClick={() => {
                                  setShowGroupDetails(false);
                                  onViewProfile(u.id);
                                }}
                                className="flex items-center gap-2.5 cursor-pointer min-w-0 flex-1 hover:opacity-85"
                              >
                                <UserAvatar 
                                  src={u.profilePicture} 
                                  name={u.name} 
                                  className="w-8 h-8 rounded-full shrink-0" 
                                  textClassName="text-xs font-bold"
                                />
                                <div className="min-w-0">
                                  <span className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate block">
                                    {u.name} {isMe && <span className="text-[#FF5722] font-semibold">(You)</span>}
                                  </span>
                                  <div className="flex items-center gap-1.5 mt-0.5">
                                    {isCreator ? (
                                      <span className="text-[9px] text-amber-600 dark:text-amber-400 font-bold uppercase bg-amber-50 dark:bg-amber-950/30 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <Crown size={9} /> Creator
                                      </span>
                                    ) : isCoAdmin ? (
                                      <span className="text-[9px] text-emerald-600 dark:text-emerald-400 font-bold uppercase bg-emerald-50 dark:bg-emerald-950/20 px-1.5 py-0.2 rounded flex items-center gap-0.5">
                                        <ShieldCheck size={9} /> Admin
                                      </span>
                                    ) : (
                                      <span className="text-[9px] text-gray-400 font-medium">
                                        Member
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              {/* 3-Dot Options Menu Button & Floating Dropdown */}
                              {canManageThisMember && (
                                <div className="relative shrink-0">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setActiveMemberMenuId(activeMemberMenuId === member.id ? null : member.id);
                                    }}
                                    className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/60 rounded-xl transition cursor-pointer"
                                    title="Member options"
                                  >
                                    <MoreVertical size={16} />
                                  </button>

                                  {activeMemberMenuId === member.id && (
                                    <>
                                      {/* Invisible clickaway backdrop */}
                                      <div 
                                        className="fixed inset-0 z-40" 
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setActiveMemberMenuId(null);
                                        }} 
                                      />

                                      {/* Dropdown Menu Popup */}
                                      <div 
                                        onClick={(e) => e.stopPropagation()}
                                        className="absolute right-0 top-8 z-50 w-44 bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 py-1.5 text-xs animate-in fade-in zoom-in-95 duration-100 select-none"
                                      >
                                        {amICreatorOrMainAdmin && (
                                          <>
                                            <button
                                              onClick={() => {
                                                setActiveMemberMenuId(null);
                                                handleToggleAdminRole(u.id, member.role, u.name);
                                              }}
                                              className="w-full flex items-center gap-2 px-3 py-2 text-left font-semibold text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition cursor-pointer"
                                            >
                                              <ShieldCheck size={14} className={isCoAdmin ? "text-amber-500" : "text-emerald-500"} />
                                              <span>{isCoAdmin ? "Demote to Member" : "Make Admin"}</span>
                                            </button>

                                            <button
                                              onClick={() => {
                                                setActiveMemberMenuId(null);
                                                handleTransferOwnership(u.id, u.name);
                                              }}
                                              className="w-full flex items-center gap-2 px-3 py-2 text-left font-semibold text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/20 transition cursor-pointer"
                                            >
                                              <Crown size={14} />
                                              <span>Transfer Ownership</span>
                                            </button>

                                            <div className="h-px bg-gray-100 dark:bg-gray-700 my-1" />
                                          </>
                                        )}

                                        <button
                                          onClick={() => {
                                            setActiveMemberMenuId(null);
                                            handleRemoveMember(u.id);
                                          }}
                                          className="w-full flex items-center gap-2 px-3 py-2 text-left font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/25 transition cursor-pointer"
                                        >
                                          <Trash2 size={14} />
                                          <span>Remove from Group</span>
                                        </button>
                                      </div>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>


                  </div>
                ) : (
                  <div className="p-8 text-center text-gray-400 text-xs font-semibold">Failed to load group info.</div>
                )}
              </div>
            )}
          </>
        ) : (
          /* Empty Chat Area Placeholder */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-transparent">
            <div className="w-16 h-16 rounded-3xl bg-[#FFF7F2] text-[#FF5722] flex items-center justify-center mb-4 border border-orange-100 shadow-xs">
              <MessageCircle size={28} />
            </div>
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">Start Messaging</h3>
            <p className="text-xs text-gray-400 max-w-xs mt-1 leading-relaxed font-normal">
              Select a conversation from the sidebar or start a new chat with your friends!
            </p>
          </div>
        )}
      </div>

      {/* ── MODALS ── */}

      {/* Edit Group Info Modal */}
      <AnimatePresence>
        {showEditGroupModal && (
          <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setShowEditGroupModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", duration: 0.25, bounce: 0.08 }}
              className="relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl max-w-md w-full p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                  <SquarePen size={18} className="text-[#FF5722]" />
                  <span>Edit Group Information</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditGroupModal(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveGroupInfo} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">
                    Group Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editGroupName}
                    onChange={(e) => setEditGroupName(e.target.value)}
                    maxLength={60}
                    placeholder="Enter group name..."
                    autoFocus={editGroupFocusField === 'name'}
                    className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">
                      Description
                    </label>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {editGroupDescription.length}/500
                    </span>
                  </div>
                  <textarea
                    value={editGroupDescription}
                    onChange={(e) => setEditGroupDescription(e.target.value)}
                    maxLength={500}
                    rows={4}
                    placeholder="Tell members what this group is about..."
                    autoFocus={editGroupFocusField === 'description'}
                    className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl p-3 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-xs sm:text-sm font-medium resize-none leading-relaxed"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowEditGroupModal(false)}
                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-700 dark:text-gray-300 font-bold text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingGroupInfo}
                    className="flex-1 px-4 py-2.5 bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold text-sm rounded-2xl shadow-md transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    {savingGroupInfo ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        <span>Saving...</span>
                      </>
                    ) : (
                      <span>Save Changes</span>
                    )}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Group Modal (Standalone) */}
      <AnimatePresence>
        {showCreateGroupModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setShowCreateGroupModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", duration: 0.25, bounce: 0.08 }}
              className="relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl max-w-md w-full p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-black text-gray-900 dark:text-white">Create Discussion Group</h3>
                <button
                  type="button"
                  onClick={() => setShowCreateGroupModal(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={handleCreateGroup} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Group Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Science Study Group"
                    value={newGroupData.name}
                    onChange={(e) => setNewGroupData({ ...newGroupData, name: e.target.value })}
                    className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Description (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Discussion about physics and chemistry"
                    value={newGroupData.description}
                    onChange={(e) => setNewGroupData({ ...newGroupData, description: e.target.value })}
                    className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Privacy Type</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="standalone-privacy"
                        checked={!newGroupData.isPrivate}
                        onChange={() => setNewGroupData({ ...newGroupData, isPrivate: false })}
                        className="accent-[#FF5722]"
                      />
                      <Unlock size={14} className="text-emerald-500" /> Public
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-gray-700 dark:text-gray-300">
                      <input
                        type="radio"
                        name="standalone-privacy"
                        checked={newGroupData.isPrivate}
                        onChange={() => setNewGroupData({ ...newGroupData, isPrivate: true })}
                        className="accent-[#FF5722]"
                      />
                      <Lock size={14} className="text-red-500" /> Private
                    </label>
                  </div>
                </div>

                {newGroupData.isPrivate && (
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Entry Key</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        placeholder="e.g. PHY101"
                        value={newGroupData.entryKey}
                        onChange={(e) => setNewGroupData({ ...newGroupData, entryKey: e.target.value })}
                        className="flex-1 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-mono font-bold tracking-wider"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
                          let key = '';
                          for (let i = 0; i < 6; i++) {
                            key += chars.charAt(Math.floor(Math.random() * chars.length));
                          }
                          setNewGroupData({ ...newGroupData, entryKey: key });
                        }}
                        className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-2xl transition cursor-pointer"
                      >
                        Generate
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateGroupModal(false)}
                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-700 dark:text-gray-300 font-bold text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2.5 bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold text-sm rounded-2xl shadow-md transition cursor-pointer"
                  >
                    Create & Join
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Join Private Group Modal */}
      <AnimatePresence>
        {showJoinGroupModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setShowJoinGroupModal(null);
                setJoinKey('');
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", duration: 0.25, bounce: 0.08 }}
              className="relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl max-w-sm w-full p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-lg font-black text-gray-900 dark:text-white flex items-center gap-2">
                  <Lock size={18} className="text-red-500" />
                  <span>Join Private Group</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setShowJoinGroupModal(null);
                    setJoinKey('');
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
              <p className="text-xs text-gray-400 mb-4 leading-relaxed font-medium">
                The group <strong className="text-gray-700 dark:text-gray-200">"{showJoinGroupModal.name}"</strong> is private. Please enter the Entry Key to join.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleJoinGroup(showJoinGroupModal, joinKey);
                }}
                className="space-y-4"
              >
                <input
                  type="text"
                  required
                  placeholder="Enter Key"
                  value={joinKey}
                  onChange={(e) => setJoinKey(e.target.value)}
                  className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm text-center font-mono font-bold tracking-widest uppercase"
                />

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowJoinGroupModal(null);
                      setJoinKey('');
                    }}
                    className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-700 dark:text-gray-300 font-bold text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 px-4 py-2.5 bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold text-sm rounded-2xl shadow-md transition cursor-pointer"
                  >
                    Verify Key
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Start Direct Chat / Create Group Modal */}
      <AnimatePresence>
        {showNewDirectChatModal && (
          <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setShowNewDirectChatModal(false);
                setDirectChatSearch('');
                setNewChatModalMode('direct');
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", duration: 0.25, bounce: 0.08 }}
              className="relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl max-w-sm w-full p-5 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <AnimatePresence mode="wait" initial={false}>
                {newChatModalMode === 'direct' ? (
                  <motion.div
                    key="direct"
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -16 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-base font-bold text-gray-900 dark:text-white">Start a Conversation</h3>
                      <button 
                        type="button"
                        onClick={() => {
                          setShowNewDirectChatModal(false);
                          setDirectChatSearch('');
                        }}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    {/* Group Create option */}
                    <button
                      type="button"
                      onClick={() => setNewChatModalMode('group')}
                      className="w-full mb-3 p-2.5 bg-orange-50 hover:bg-orange-100 dark:bg-orange-950/30 dark:hover:bg-orange-950/50 text-[#FF5722] rounded-2xl flex items-center justify-center gap-2 font-bold text-xs transition active:scale-98 cursor-pointer"
                    >
                      <Plus size={15} />
                      <span>Create New Group</span>
                    </button>

                    {contacts.length > 0 && (
                      <div className="relative mb-3 shrink-0">
                        <Search className="absolute left-3 top-2.5 text-gray-400" size={14} />
                        <input
                          type="text"
                          placeholder="Search friends..."
                          value={directChatSearch}
                          onChange={(e) => setDirectChatSearch(e.target.value)}
                          className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-orange-500/25 transition text-gray-950 dark:text-white placeholder-gray-400 font-medium"
                        />
                      </div>
                    )}

                    <div className="space-y-1.5 max-h-[300px] overflow-y-auto pr-1">
                      {contacts.length === 0 ? (
                        <p className="text-xs text-center text-gray-400 py-6 font-medium leading-relaxed">
                          You don't have any friends added yet.<br />Add friends from the Discover tab.
                        </p>
                      ) : (() => {
                        const filtered = contacts.filter(friend =>
                          friend.name.toLowerCase().includes(directChatSearch.toLowerCase())
                        );
                        if (filtered.length === 0) {
                          return (
                            <p className="text-xs text-center text-gray-400 py-6 font-medium leading-relaxed">
                              No friends match your search.
                            </p>
                          );
                        }
                        return filtered.map(friend => (
                          <div
                            key={friend.id}
                            onClick={() => {
                              navigate(`/dashboard/social/chats/direct/${friend.id}`);
                              setShowNewDirectChatModal(false);
                              setDirectChatSearch('');
                            }}
                            className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition border border-transparent"
                          >
                            <UserAvatar 
                              src={friend.profilePicture} 
                              name={friend.name} 
                              className="w-9 h-9 rounded-full shrink-0" 
                            />
                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs sm:text-sm font-bold text-gray-800 dark:text-gray-200 truncate">{friend.name}</h4>
                              <p className="text-[10px] text-gray-400 font-medium mt-0.5">
                                {onlineUserIds.some(id => id.toString() === friend.id.toString()) ? 'Online' : 'Offline'}
                              </p>
                            </div>
                          </div>
                        ));
                      })()}
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="group"
                    initial={{ opacity: 0, x: 16 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 16 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNewChatModalMode('direct')}
                          className="p-1 -ml-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 transition cursor-pointer"
                          title="Back to friends"
                        >
                          <ArrowLeft size={18} />
                        </button>
                        <h3 className="text-base font-black text-gray-900 dark:text-white">Create Discussion Group</h3>
                      </div>
                      <button 
                        type="button"
                        onClick={() => {
                          setShowNewDirectChatModal(false);
                          setNewChatModalMode('direct');
                        }}
                        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <form onSubmit={handleCreateGroup} className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Group Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. Science Study Group"
                          value={newGroupData.name}
                          onChange={(e) => setNewGroupData({ ...newGroupData, name: e.target.value })}
                          className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Description (Optional)</label>
                        <input
                          type="text"
                          placeholder="e.g. Discussion about physics and chemistry"
                          value={newGroupData.description}
                          onChange={(e) => setNewGroupData({ ...newGroupData, description: e.target.value })}
                          className="w-full bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-semibold"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Privacy Type</label>
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-gray-700 dark:text-gray-300">
                            <input
                              type="radio"
                              name="modal-group-privacy"
                              checked={!newGroupData.isPrivate}
                              onChange={() => setNewGroupData({ ...newGroupData, isPrivate: false })}
                              className="accent-[#FF5722]"
                            />
                            <Unlock size={14} className="text-emerald-500" /> Public
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer text-sm font-bold text-gray-700 dark:text-gray-300">
                            <input
                              type="radio"
                              name="modal-group-privacy"
                              checked={newGroupData.isPrivate}
                              onChange={() => setNewGroupData({ ...newGroupData, isPrivate: true })}
                              className="accent-[#FF5722]"
                            />
                            <Lock size={14} className="text-red-500" /> Private
                          </label>
                        </div>
                      </div>

                      {newGroupData.isPrivate && (
                        <div>
                          <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1">Entry Key</label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              required
                              placeholder="e.g. PHY101"
                              value={newGroupData.entryKey}
                              onChange={(e) => setNewGroupData({ ...newGroupData, entryKey: e.target.value })}
                              className="flex-1 bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-white border border-gray-200 dark:border-gray-700 rounded-2xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-sm font-mono font-bold tracking-wider"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
                                let key = '';
                                for (let i = 0; i < 6; i++) {
                                  key += chars.charAt(Math.floor(Math.random() * chars.length));
                                }
                                setNewGroupData({ ...newGroupData, entryKey: key });
                              }}
                              className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-xs font-bold rounded-2xl transition cursor-pointer"
                            >
                              Generate
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setNewChatModalMode('direct')}
                          className="flex-1 px-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-2xl text-gray-700 dark:text-gray-300 font-bold text-sm hover:bg-gray-50 dark:hover:bg-gray-700 transition cursor-pointer"
                        >
                          Back
                        </button>
                        <button
                          type="submit"
                          className="flex-1 px-4 py-2.5 bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold text-sm rounded-2xl shadow-md transition cursor-pointer"
                        >
                          Create & Join
                        </button>
                      </div>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Member Modal */}
      <AnimatePresence>
        {showAddMemberModal && (
          <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                setShowAddMemberModal(false);
                setInviteSearch('');
              }}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs cursor-pointer"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 16 }}
              transition={{ type: "spring", duration: 0.25, bounce: 0.08 }}
              className="relative bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 rounded-3xl max-w-sm w-full p-5 shadow-2xl flex flex-col max-h-[80vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-base font-bold text-gray-900 dark:text-white">Add Member</h3>
                <button 
                  type="button"
                  onClick={() => {
                    setShowAddMemberModal(false);
                    setInviteSearch('');
                  }}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition p-1 rounded-full cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="relative mb-3 shrink-0">
                <Search className="absolute left-3 top-2.5 text-gray-400" size={14} />
                <input
                  type="text"
                  placeholder="Search friends..."
                  value={inviteSearch}
                  onChange={(e) => setInviteSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-orange-500/25 transition text-gray-950 dark:text-white placeholder-gray-400 font-medium"
                />
              </div>

              <div className="flex-1 overflow-y-auto space-y-1">
                {friendsToInvite.filter(friend => friend.name.toLowerCase().includes(inviteSearch.toLowerCase())).length === 0 ? (
                  <p className="text-xs text-center text-gray-400 py-6 font-medium leading-relaxed">
                    No friends available to add.
                  </p>
                ) : (
                  friendsToInvite
                    .filter(friend => friend.name.toLowerCase().includes(inviteSearch.toLowerCase()))
                    .map(friend => (
                      <div
                        key={friend.id}
                        className="flex items-center justify-between gap-3 p-2 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700/55 transition border border-transparent"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar 
                            src={friend.profilePicture} 
                            name={friend.name} 
                            className="w-8 h-8 rounded-full shrink-0" 
                          />
                          <h4 className="text-xs font-bold text-gray-800 dark:text-gray-200 truncate">{friend.name}</h4>
                        </div>
                        <button
                          onClick={() => {
                            handleAddMember(friend.id);
                            setShowAddMemberModal(false);
                            setInviteSearch('');
                          }}
                          className="bg-[#FF5722] hover:bg-[#F4511E] text-white font-bold text-[10px] px-3 py-1.5 rounded-lg transition shadow-xs cursor-pointer"
                        >
                          Add
                        </button>
                      </div>
                    ))
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WhatsApp-Style Message Context Menu */}
      <AnimatePresence>
        {activeMenuMessage && (
          <div 
            className="fixed inset-0 bg-black/55 backdrop-blur-xs flex flex-col items-center justify-center p-4 z-[2500] select-none chat-context-menu whatsapp-menu-container"
            style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none', touchAction: 'none' }}
            onClick={() => {
              setActiveMenuMessage(null);
              setShowAllReactions(false);
            }}
          >
            <motion.div 
              initial={{ scale: 0.92, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 12 }}
              transition={{ type: 'spring', damping: 28, stiffness: 400 }}
              className="w-full max-w-[240px] sm:max-w-[260px] flex flex-col items-center gap-1.5 select-none chat-context-menu whatsapp-menu-container"
              style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 1. Sleek Floating Reaction Pill */}
              {!activeMenuMessage.isDeleted && (
                <div 
                  className={`bg-white/95 dark:bg-gray-850/95 backdrop-blur-xl rounded-full px-2 py-1 shadow-lg border border-gray-200/60 dark:border-gray-700/60 flex items-center gap-1 transition-all select-none chat-context-menu ${
                    menuReady ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                >
                  {['👍', '❤️', '😂', '😮', '😢', '🙏'].map((emoji) => {
                    const reactions = parseMessageContent(activeMenuMessage).reactions || {};
                    const users = reactions[emoji];
                    const reacted = Array.isArray(users) && users.includes(currentUserId?.toString());
                    return (
                      <button
                        key={emoji}
                        onClick={() => {
                          handleToggleReaction(activeMenuMessage.id, emoji);
                          setActiveMenuMessage(null);
                          setShowAllReactions(false);
                        }}
                        className={`text-lg sm:text-xl active:scale-125 hover:scale-115 transition-transform cursor-pointer rounded-full p-0.5 leading-none select-none ${
                          reacted ? 'bg-orange-100 dark:bg-orange-950/60 scale-110' : 'hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                        title={emoji}
                      >
                        {emoji}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setShowAllReactions(!showAllReactions)}
                    className="w-5 h-5 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition cursor-pointer text-xs font-bold shrink-0 ml-0.5 select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                    title="More reactions"
                  >
                    <Plus size={12} />
                  </button>
                </div>
              )}

              {/* Extended Reaction Picker Tray */}
              <AnimatePresence>
                {showAllReactions && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: -6 }}
                    className={`bg-white/95 dark:bg-gray-850/95 backdrop-blur-xl rounded-2xl p-2 shadow-xl border border-gray-200/60 dark:border-gray-700/60 flex flex-wrap justify-center gap-1.5 max-w-[220px] select-none chat-context-menu ${
                      menuReady ? 'pointer-events-auto' : 'pointer-events-none'
                    }`}
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    {['🔥', '🎉', '👏', '💯', '🤔', '🤝', '💡', '🚀', '😍', '🤩', '🙌', '✨'].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => {
                          handleToggleReaction(activeMenuMessage.id, emoji);
                          setActiveMenuMessage(null);
                          setShowAllReactions(false);
                        }}
                        className="text-lg hover:scale-125 active:scale-95 transition-transform p-0.5 cursor-pointer leading-none select-none"
                        style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 2. Compact Message Bubble Preview */}
              <div 
                className={`w-full rounded-2xl px-3 py-2 shadow-md border text-xs max-h-24 overflow-y-auto select-none chat-bubble-selectable ${
                  activeMenuMessage.senderId === currentUserId
                    ? 'bg-[#FFEADB] text-gray-900 dark:bg-orange-950/90 dark:text-orange-50 border-orange-200/60 dark:border-orange-800/60'
                    : 'bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 border-gray-100 dark:border-gray-700'
                }`}
                style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
              >
                {parseMessageContent(activeMenuMessage).replyTo && (
                  <div 
                    className="mb-1 pl-1.5 py-0.5 rounded border-l-2 border-[#FF5722] bg-black/5 dark:bg-white/5 text-[9px] text-gray-500 dark:text-gray-400 truncate select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    {parseMessageContent(activeMenuMessage).replyTo.text || 'Replied message'}
                  </div>
                )}
                <p 
                  className="break-words font-normal leading-snug whitespace-pre-wrap text-[11px] sm:text-xs select-none"
                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                >
                  {parseMessageContent(activeMenuMessage).text || activeMenuMessage.content}
                </p>
                <div 
                  className="flex items-center justify-end gap-1 mt-0.5 text-[8.5px] text-gray-400 dark:text-gray-500 font-medium select-none"
                  style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                >
                  {starredMessageIds[activeMenuMessage.id] && (
                    <Star size={8} className="text-amber-500 fill-amber-500 shrink-0" />
                  )}
                  <span>{formatConversationTime(activeMenuMessage.createdAt)}</span>
                </div>
              </div>

              {/* 3. Compact Native iOS/WhatsApp Action Menu */}
              <div 
                className={`w-full bg-white/95 dark:bg-gray-850/95 backdrop-blur-xl rounded-2xl shadow-xl border border-gray-200/60 dark:border-gray-700/60 overflow-hidden divide-y divide-gray-100 dark:divide-gray-800/60 select-none chat-context-menu whatsapp-menu-container ${
                  menuReady ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
                style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
              >
                {/* Reply */}
                {!activeMenuMessage.isDeleted && (
                  <button
                    onClick={() => {
                      setReplyingTo(activeMenuMessage);
                      setActiveMenuMessage(null);
                      setShowAllReactions(false);
                      setTimeout(() => inputRef.current?.focus(), 50);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">Reply</span>
                    <CornerUpLeft size={14} className="text-[#FF5722]" />
                  </button>
                )}

                {/* Star / Unstar Message */}
                {!activeMenuMessage.isDeleted && activeMenuMessage.id && (
                  <button
                    onClick={() => {
                      handleToggleStar(activeMenuMessage);
                      setShowAllReactions(false);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">{starredMessageIds[activeMenuMessage.id] ? 'Unstar' : 'Star'}</span>
                    <Star 
                      size={14} 
                      className={starredMessageIds[activeMenuMessage.id] ? "text-amber-500 fill-amber-500" : "text-gray-400"} 
                    />
                  </button>
                )}

                {/* Copy Text */}
                {!activeMenuMessage.isDeleted && (
                  <button
                    onClick={() => {
                      const txt = parseMessageContent(activeMenuMessage).text || activeMenuMessage.content;
                      navigator.clipboard.writeText(txt);
                      setActiveMenuMessage(null);
                      setShowAllReactions(false);
                      setShowCopyToast(true);
                      setTimeout(() => setShowCopyToast(false), 2000);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">Copy</span>
                    <Copy size={14} className="text-gray-400" />
                  </button>
                )}

                {/* Forward Message */}
                {!activeMenuMessage.isDeleted && (
                  <button
                    onClick={() => {
                      handleForwardMessage(activeMenuMessage);
                      setShowAllReactions(false);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">Forward</span>
                    <Forward size={14} className="text-blue-500" />
                  </button>
                )}

                {/* Pin Message */}
                {!activeMenuMessage.isDeleted && activeMenuMessage.id && (
                  <button
                    onClick={() => {
                      handleTogglePin(activeMenuMessage);
                      setShowAllReactions(false);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">{pinnedMessage?.id === activeMenuMessage.id ? 'Unpin' : 'Pin'}</span>
                    <Pin size={14} className={pinnedMessage?.id === activeMenuMessage.id ? "text-[#FF5722] fill-[#FF5722]" : "text-gray-400"} />
                  </button>
                )}

                {/* Info */}
                {!activeMenuMessage.isDeleted && (
                  <button
                    onClick={() => {
                      setInfoMessage(activeMenuMessage);
                      setActiveMenuMessage(null);
                      setShowAllReactions(false);
                    }}
                    className="w-full text-left py-2 px-3.5 text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/70 active:bg-gray-100 dark:active:bg-gray-700/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">Info</span>
                    <Info size={14} className="text-emerald-500" />
                  </button>
                )}

                {/* Delete Message */}
                {activeMenuMessage.id && !activeMenuMessage.isDeleted && (
                  activeMenuMessage.senderId === currentUserId || 
                  (selectedChat.type === 'group' && selectedChat.creatorId === currentUserId)
                ) && (
                  <button
                    onClick={() => {
                      const msgToDelete = activeMenuMessage;
                      setActiveMenuMessage(null);
                      setShowAllReactions(false);
                      handleDeleteMessage(msgToDelete);
                    }}
                    className="w-full text-left py-2 px-3.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 active:bg-red-100/60 transition font-medium text-xs flex items-center justify-between cursor-pointer select-none"
                    style={{ WebkitTouchCallout: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
                  >
                    <span className="select-none">Delete</span>
                    <Trash2 size={14} className="text-red-500" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WhatsApp-Style Message Info Dialog */}
      <AnimatePresence>
        {infoMessage && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[2600]"
            onClick={() => setInfoMessage(null)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white dark:bg-gray-800 rounded-3xl p-5 w-full max-w-xs shadow-2xl border border-gray-100 dark:border-gray-700 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700">
                <h4 className="font-bold text-gray-900 dark:text-white text-sm flex items-center gap-2">
                  <Info size={16} className="text-[#FF5722]" /> Message Info
                </h4>
                <button 
                  onClick={() => setInfoMessage(null)} 
                  className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="bg-gray-50 dark:bg-gray-900/60 p-3 rounded-2xl border border-gray-100 dark:border-gray-800">
                  <p className="font-medium text-gray-800 dark:text-gray-200 break-words leading-relaxed">
                    {parseMessageContent(infoMessage).text || infoMessage.content}
                  </p>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-gray-50 dark:border-gray-700/50">
                  <span className="text-gray-500 dark:text-gray-400">Sent</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {infoMessage.createdAt ? new Date(infoMessage.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'Just now'}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1 border-b border-gray-50 dark:border-gray-700/50">
                  <span className="text-gray-500 dark:text-gray-400">Sender</span>
                  <span className="font-semibold text-gray-800 dark:text-gray-200">
                    {infoMessage.senderId === currentUserId ? 'You' : (infoMessage.sender?.name || 'Friend')}
                  </span>
                </div>

                <div className="flex justify-between items-center py-1">
                  <span className="text-gray-500 dark:text-gray-400">Status</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCheck size={14} /> Delivered
                  </span>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* WhatsApp-Style Forward Message Modal */}
      <AnimatePresence>
        {forwardingMessage && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-[2600]"
            onClick={() => setForwardingMessage(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              transition={{ type: 'spring', damping: 25, stiffness: 350 }}
              className="bg-white dark:bg-gray-800 rounded-3xl p-5 w-full max-w-sm sm:max-w-md shadow-2xl border border-gray-100 dark:border-gray-700 flex flex-col max-h-[85vh]"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-orange-50 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400">
                    <Forward size={18} />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900 dark:text-white text-base">Forward message</h4>
                    <p className="text-[11px] text-gray-400 dark:text-gray-500 font-medium">Select a friend or group</p>
                  </div>
                </div>
                <button 
                  onClick={() => setForwardingMessage(null)} 
                  className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer transition"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Message Snippet Preview */}
              <div className="my-3 p-3 bg-gray-50 dark:bg-gray-900/60 rounded-2xl border border-gray-100 dark:border-gray-800 shrink-0">
                <div className="text-[10px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                  <CornerUpLeft size={10} /> Forwarding
                </div>
                <p className="text-xs text-gray-700 dark:text-gray-300 font-medium line-clamp-2 italic break-words">
                  "{parseMessageContent(forwardingMessage).text || forwardingMessage.content}"
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative mb-3 shrink-0">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search contacts or groups..."
                  value={forwardSearch}
                  onChange={(e) => setForwardSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-gray-100 dark:bg-gray-700/60 text-gray-900 dark:text-white rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                />
              </div>

              {/* List of Contacts and Groups */}
              <div className="overflow-y-auto flex-1 space-y-4 pr-1 custom-scrollbar">
                {/* Contacts / Friends */}
                {filteredForwardContacts.length > 0 && (
                  <div>
                    <h5 className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1.5 px-1">
                      Friends ({filteredForwardContacts.length})
                    </h5>
                    <div className="space-y-1">
                      {filteredForwardContacts.map((c) => {
                        const isSending = forwardSendingId === `direct-${c.id}`;
                        const isOnline = onlineUserIds.includes(Number(c.id));
                        return (
                          <div 
                            key={`contact-${c.id}`}
                            className="flex items-center justify-between p-2 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700/50 transition group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="relative shrink-0">
                                <UserAvatar src={c.profilePicture} name={c.name} className="w-9 h-9 rounded-full object-cover" />
                                {isOnline && (
                                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white dark:border-gray-800" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{c.name}</p>
                                <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">{c.collegeName || (isOnline ? 'Online' : 'Offline')}</p>
                              </div>
                            </div>
                            <button
                              disabled={isSending}
                              onClick={() => handleSendForward(c, 'direct')}
                              className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0 ml-2"
                            >
                              <Send size={12} />
                              <span>{isSending ? 'Sending...' : 'Send'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Groups */}
                {filteredForwardGroups.length > 0 && (
                  <div>
                    <h5 className="text-[10px] font-extrabold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-1.5 px-1">
                      Groups ({filteredForwardGroups.length})
                    </h5>
                    <div className="space-y-1">
                      {filteredForwardGroups.map((g) => {
                        const isSending = forwardSendingId === `group-${g.id}`;
                        return (
                          <div 
                            key={`group-${g.id}`}
                            className="flex items-center justify-between p-2 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700/50 transition group"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-orange-100 dark:bg-orange-950/40 text-orange-600 dark:text-orange-400 font-black text-xs flex items-center justify-center shrink-0">
                                {g.name?.[0]?.toUpperCase() || 'G'}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 dark:text-white truncate">{g.name}</p>
                                <p className="text-[10px] text-gray-400 dark:text-gray-500 truncate">{g.isPrivate ? 'Private group' : 'Public group'}</p>
                              </div>
                            </div>
                            <button
                              disabled={isSending}
                              onClick={() => handleSendForward(g, 'group')}
                              className="px-3 py-1.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0 ml-2"
                            >
                              <Send size={12} />
                              <span>{isSending ? 'Sending...' : 'Send'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {filteredForwardContacts.length === 0 && filteredForwardGroups.length === 0 && (
                  <div className="py-8 text-center text-gray-400 text-xs">
                    No contacts or groups found matching "{forwardSearch}"
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Clipboard Copy Toast */}
      <AnimatePresence>
        {showCopyToast && (
          <motion.div 
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-gray-900/95 dark:bg-gray-800/95 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-xl border border-gray-700/30 z-[3000] select-none flex items-center gap-2"
          >
            <Check size={14} className="text-emerald-500" />
            <span>Message copied to clipboard</span>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
