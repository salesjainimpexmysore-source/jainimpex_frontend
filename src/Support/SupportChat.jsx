import React, { useState, useEffect, useRef, useMemo } from 'react';
import apiService from '../services/api.js';
import {
  MessageCircle,
  Send,
  CheckCircle,
  Clock,
  Search,
  User,
  CreditCard,
  RefreshCw,
  X,
  Package,
  FileText,
  ShoppingBag,
} from 'lucide-react';

const QUICK_REPLIES = [
  'We are checking this for you.',
  'Please share the order number or photo.',
  'Replacement has been approved.',
  'Credit note will be issued shortly.',
];

const SupportChat = () => {
  const [allConversations, setAllConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending, in_progress, resolved
  const [typeFilter, setTypeFilter] = useState('all'); // all, general, complaint, return
  const [dateFilter, setDateFilter] = useState('all'); // all, today, week, month
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState('');
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [creditAmountInput, setCreditAmountInput] = useState('');
  const [creditSubmitting, setCreditSubmitting] = useState(false);
  const [resolveModalOpen, setResolveModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const messagesEndRef = useRef(null);
  const selectedConvIdRef = useRef(null);

  const showToast = (text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => setToast(null), 3000);
  };

  // Keep ref in sync so polling never uses a stale selectedConversation
  useEffect(() => {
    selectedConvIdRef.current = selectedConversation?._id || selectedConversation?.id || null;
  }, [selectedConversation]);

  // Load conversations from backend (sorted by most recent message)
  const loadConversations = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const params = { limit: 200 };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const response = await apiService.getChatConversations(params);
      if (response.success) {
        const list = response.conversations || [];
        list.sort((a, b) => {
          const dateA = new Date(a.lastMessageAt || a.updatedAt || a.createdAt);
          const dateB = new Date(b.lastMessageAt || b.updatedAt || b.createdAt);
          return dateB - dateA;
        });
        setAllConversations(list);

        // Keep selected conversation updated
        const curId = selectedConvIdRef.current;
        if (curId) {
          const updated = list.find((c) => (c._id || c.id) === curId);
          if (updated) setSelectedConversation(updated);
        }
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  // Status counts for quick tabs
  const statusCounts = useMemo(() => {
    const counts = { all: allConversations.length, pending: 0, in_progress: 0, resolved: 0 };
    allConversations.forEach((c) => {
      if (c.status === 'pending') counts.pending += 1;
      else if (c.status === 'in_progress') counts.in_progress += 1;
      else if (c.status === 'resolved') counts.resolved += 1;
    });
    return counts;
  }, [allConversations]);

  // Client-side filter on status, type, date, search
  const conversations = useMemo(() => {
    let filtered = [...allConversations];

    if (statusFilter !== 'all') {
      filtered = filtered.filter((conv) => conv.status === statusFilter);
    }
    if (typeFilter !== 'all') {
      filtered = filtered.filter((conv) => conv.type === typeFilter);
    }
    if (dateFilter !== 'all') {
      const now = new Date();
      let startDate = null;
      if (dateFilter === 'today') {
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      } else if (dateFilter === 'week') {
        startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      } else if (dateFilter === 'month') {
        startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      }
      if (startDate) {
        filtered = filtered.filter((conv) => {
          const convDate = new Date(conv.lastMessageAt || conv.updatedAt || conv.createdAt);
          return convDate >= startDate;
        });
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (conv) =>
          conv.dealerName?.toLowerCase().includes(q) ||
          conv.dealerCode?.toLowerCase().includes(q) ||
          conv.type?.toLowerCase().includes(q) ||
          conv.lastMessage?.toLowerCase().includes(q) ||
          conv.collectedInfo?.orderNumber?.toLowerCase().includes(q) ||
          conv.collectedInfo?.invoiceNumber?.toLowerCase().includes(q)
      );
    }
    return filtered;
  }, [allConversations, statusFilter, typeFilter, dateFilter, searchQuery]);

  // Load messages for selected conversation
  const loadMessages = async (conversationId, scrollToBottom = true) => {
    if (!conversationId) return;
    try {
      const response = await apiService.getChatMessages(conversationId);
      if (response.success) {
        setMessages(response.messages || []);
        if (scrollToBottom) {
          setTimeout(() => {
            messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
          }, 80);
        }
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  // Send message
  const handleSendMessage = async (overrideText) => {
    const text = (overrideText !== undefined ? overrideText : messageText).trim();
    if (!text || !selectedConversation || sending) return;

    const convId = selectedConversation._id || selectedConversation.id;
    try {
      setSending(true);
      await apiService.sendChatMessage(convId, text, 'text');

      const newMessage = {
        _id: Date.now().toString(),
        message: text,
        isDealer: false,
        isAI: false,
        createdAt: new Date().toISOString(),
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, newMessage]);
      if (overrideText === undefined) setMessageText('');
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      loadConversations(true);
    } catch (error) {
      console.error('Error sending message:', error);
      showToast('Error sending message. Please try again.', 'error');
    } finally {
      setSending(false);
    }
  };

  // Mark conversation as resolved
  const confirmMarkResolved = async () => {
    if (!selectedConversation) return;
    const convId = selectedConversation._id || selectedConversation.id;
    try {
      await apiService.markConversationResolved(convId);
      setResolveModalOpen(false);
      await loadConversations(true);
      setSelectedConversation((prev) => (prev ? { ...prev, status: 'resolved' } : null));
      showToast('Conversation marked as resolved');
    } catch (error) {
      console.error('Error marking conversation as resolved:', error);
      showToast('Failed to mark conversation as resolved', 'error');
    }
  };

  // Open Credit Note modal
  const openCreditNoteModal = () => {
    if (!selectedConversation) return;
    const defaultAmount = selectedConversation.collectedInfo?.amount || '';
    setCreditAmountInput(defaultAmount ? String(defaultAmount) : '');
    setCreditModalOpen(true);
  };

  const submitCreditNote = async (e) => {
    e.preventDefault();
    if (!selectedConversation) return;
    const creditAmount = parseFloat(creditAmountInput) || 0;
    if (creditAmount <= 0) {
      showToast('Credit amount must be greater than 0', 'error');
      return;
    }

    const convId = selectedConversation._id || selectedConversation.id;
    const creditNoteData = {
      dealer: selectedConversation.dealer?._id || selectedConversation.dealer,
      reason: `Support Chat - ${selectedConversation.type || 'complaint'}`,
      amount: creditAmount,
      creditAmount,
      status: 'Pending',
      remarks: `Created from support chat conversation. Issue: ${
        selectedConversation.collectedInfo?.issueDescription || 'N/A'
      }`,
      internalNotes: `Conversation ID: ${convId}\nIssue Type: ${
        selectedConversation.type
      }\nOrder Number: ${
        selectedConversation.collectedInfo?.orderNumber || 'N/A'
      }\nInvoice Number: ${selectedConversation.collectedInfo?.invoiceNumber || 'N/A'}`,
    };

    try {
      setCreditSubmitting(true);
      const response = await apiService.createCreditNoteFromConversation(convId, creditNoteData);
      if (response.success) {
        setCreditModalOpen(false);
        showToast('Credit note created successfully!');
        await loadConversations(true);
        setSelectedConversation((prev) => (prev ? { ...prev, status: 'resolved' } : null));
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || error.message || 'Error creating credit note.';
      showToast(errorMessage, 'error');
    } finally {
      setCreditSubmitting(false);
    }
  };

  const handleSelectConversation = async (conversation) => {
    setSelectedConversation(conversation);
    selectedConvIdRef.current = conversation._id || conversation.id;
    await loadMessages(conversation._id || conversation.id, true);
  };

  // Initial load & search refresh
  useEffect(() => {
    const t = setTimeout(() => {
      loadConversations(allConversations.length > 0);
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Auto-refresh polling without stale closure on selectedConversation
  useEffect(() => {
    if (!autoRefresh) return undefined;
    const interval = setInterval(() => {
      loadConversations(true);
      if (selectedConvIdRef.current) {
        loadMessages(selectedConvIdRef.current, false);
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [autoRefresh]);

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const diff = Date.now() - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
  };

  const getStatusBadge = (status) => {
    const badges = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Pending' },
      in_progress: { bg: 'bg-blue-100', text: 'text-blue-800', icon: MessageCircle, label: 'In Progress' },
      resolved: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Resolved' },
    };
    const badge = badges[status] || badges.pending;
    const Icon = badge.icon;
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}
      >
        <Icon size={12} className="mr-1" />
        {badge.label}
      </span>
    );
  };

  const collected = selectedConversation?.collectedInfo || {};

  return (
    <div className="h-[calc(100vh-5rem)] flex flex-col bg-gray-50 relative">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium text-white ${
            toast.type === 'error' ? 'bg-red-600' : 'bg-emerald-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-3.5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Support Chat</h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {allConversations.length} total conversations • {statusCounts.pending} pending
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded text-blue-600"
              />
              Auto-refresh (8s)
            </label>
            <button
              onClick={() => loadConversations(false)}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
            >
              <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Conversations Sidebar */}
        <div className="w-[360px] flex-shrink-0 bg-white border-r border-gray-200 flex flex-col">
          {/* Search + Status Tabs + Compact Filters */}
          <div className="p-3 border-b border-gray-200 bg-gray-50/70 space-y-2.5">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                size={16}
              />
              <input
                type="text"
                placeholder="Search dealer name, code, order #..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-8 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm bg-white"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Quick Status Tabs */}
            <div className="grid grid-cols-4 gap-1 bg-gray-200/70 p-1 rounded-lg">
              {[
                { key: 'all', label: 'All', count: statusCounts.all },
                { key: 'pending', label: 'Pending', count: statusCounts.pending },
                { key: 'in_progress', label: 'Active', count: statusCounts.in_progress },
                { key: 'resolved', label: 'Done', count: statusCounts.resolved },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setStatusFilter(t.key)}
                  className={`py-1.5 px-1 rounded-md text-xs font-semibold transition-colors ${
                    statusFilter === t.key
                      ? 'bg-white text-blue-700 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {t.label} ({t.count})
                </button>
              ))}
            </div>

            {/* Type + Date in 2 clean columns */}
            <div className="grid grid-cols-2 gap-2">
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 bg-white focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Types</option>
                <option value="complaint">Complaint</option>
                <option value="return">Return</option>
                <option value="general">General</option>
              </select>

              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 bg-white focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">Last 30 Days</option>
              </select>
            </div>
          </div>

          {/* Conversations List */}
          <div className="flex-1 overflow-y-auto">
            {loading && conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">Loading conversations...</p>
                </div>
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full px-4">
                <div className="text-center text-gray-500">
                  <MessageCircle size={40} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm font-medium">No conversations found</p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {conversations.map((conversation) => {
                  const convId = conversation._id || conversation.id;
                  const isSelected =
                    (selectedConversation?._id || selectedConversation?.id) === convId;
                  return (
                    <div
                      key={convId}
                      onClick={() => handleSelectConversation(conversation)}
                      className={`p-3.5 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 border-l-4 border-l-blue-600'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <User size={14} className="text-gray-400 flex-shrink-0" />
                            <span className="font-semibold text-sm text-gray-900 truncate">
                              {conversation.dealerName || conversation.dealer?.name || 'Unknown Dealer'}
                            </span>
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {conversation.dealerCode || conversation.dealer?.code || ''}
                            {(conversation.dealerCode || conversation.dealer?.code) ? ' • ' : ''}
                            {conversation.type?.replace('_', ' ').replace(/\b\w/g, (l) => l.toUpperCase()) ||
                              'General'}
                          </p>
                        </div>
                        {getStatusBadge(conversation.status)}
                      </div>
                      {conversation.lastMessage && (
                        <p className="text-xs text-gray-600 truncate mt-1">
                          {conversation.lastMessage}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-[11px] text-gray-400 mt-1.5">
                        <span>{formatDate(conversation.lastMessageAt || conversation.updatedAt)}</span>
                        {conversation.messageCount > 0 && (
                          <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-medium">
                            {conversation.messageCount} msgs
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col bg-white min-w-0">
          {selectedConversation ? (
            <>
              {/* Chat Header */}
              <div className="border-b border-gray-200 px-6 py-3.5 bg-gray-50">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold text-gray-900 truncate">
                      {selectedConversation.dealerName ||
                        selectedConversation.dealer?.name ||
                        'Unknown Dealer'}
                    </h2>
                    <p className="text-xs text-gray-500">
                      {(selectedConversation.dealerCode || selectedConversation.dealer?.code) &&
                        `Code: ${
                          selectedConversation.dealerCode || selectedConversation.dealer?.code
                        } • `}
                      {selectedConversation.type
                        ?.replace('_', ' ')
                        .replace(/\b\w/g, (l) => l.toUpperCase()) || 'General'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 flex-shrink-0">
                    {getStatusBadge(selectedConversation.status)}
                    {selectedConversation.status !== 'resolved' && (
                      <>
                        <button
                          onClick={openCreditNoteModal}
                          className="px-3.5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5"
                        >
                          <CreditCard size={15} />
                          Create Credit Note
                        </button>
                        <button
                          onClick={() => setResolveModalOpen(true)}
                          className="px-3.5 py-2 bg-gray-700 hover:bg-gray-800 text-white rounded-lg text-xs font-semibold transition-colors"
                        >
                          Mark Resolved
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Quick Issue Context Summary Bar */}
                {(collected.orderNumber ||
                  collected.invoiceNumber ||
                  collected.selectedProductName ||
                  collected.issueType) && (
                  <div className="mt-2.5 pt-2.5 border-t border-gray-200 flex flex-wrap gap-2 text-xs">
                    {collected.issueType && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
                        Issue: {collected.issueType.replace(/_/g, ' ')}
                      </span>
                    )}
                    {collected.orderNumber && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 font-medium">
                        <ShoppingBag size={12} /> Order: {collected.orderNumber}
                      </span>
                    )}
                    {collected.invoiceNumber && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-purple-50 text-purple-800 border border-purple-200 font-medium">
                        <FileText size={12} /> Invoice: {collected.invoiceNumber}
                      </span>
                    )}
                    {collected.selectedProductName && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                        <Package size={12} /> Product: {collected.selectedProductName}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50">
                {messages.map((message) => (
                  <div
                    key={message._id || message.id}
                    className={`flex ${message.isDealer ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-md rounded-xl px-4 py-2.5 shadow-sm ${
                        message.isDealer
                          ? 'bg-white border border-gray-200 text-gray-900'
                          : message.isAI
                            ? 'bg-indigo-50 border border-indigo-200 text-indigo-950'
                            : 'bg-blue-600 text-white'
                      }`}
                    >
                      {message.imageUrl && (
                        <img
                          src={`${
                            apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api'
                          }${message.imageUrl}`}
                          alt="Attachment"
                          className="mb-2 rounded-lg max-w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => {
                            setSelectedImage(
                              `${
                                apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api'
                              }${message.imageUrl}`
                            );
                            setImageModalOpen(true);
                          }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      )}
                      <p className="text-sm whitespace-pre-wrap">{message.message}</p>
                      <p
                        className={`text-[11px] mt-1 ${
                          message.isDealer
                            ? 'text-gray-400'
                            : message.isAI
                              ? 'text-indigo-500'
                              : 'text-blue-100'
                        }`}
                      >
                        {message.isAI ? 'AI Assistant · ' : ''}
                        {message.time || formatDate(message.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Replies & Input */}
              {selectedConversation.status !== 'resolved' && (
                <div className="border-t border-gray-200 px-6 py-3 bg-white space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr}
                        type="button"
                        onClick={() => handleSendMessage(qr)}
                        disabled={sending}
                        className="text-xs px-2.5 py-1 rounded-full bg-gray-100 hover:bg-blue-50 text-gray-700 hover:text-blue-700 border border-gray-200 transition-colors"
                      >
                        {qr}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Type a message..."
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                      disabled={sending}
                    />
                    <button
                      onClick={() => handleSendMessage()}
                      disabled={!messageText.trim() || sending}
                      className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      <Send size={16} />
                      {sending ? 'Sending...' : 'Send'}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-gray-50">
              <div className="text-center text-gray-500">
                <MessageCircle size={56} className="mx-auto mb-3 opacity-40" />
                <p className="text-base font-medium">Select a conversation to start chatting</p>
                <p className="text-xs mt-1">
                  Use status tabs or search by dealer name, code, or order number
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Credit Note Modal */}
      {creditModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setCreditModalOpen(false)}
        >
          <form
            onSubmit={submitCreditNote}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">Create Credit Note</h3>
              <button
                type="button"
                onClick={() => setCreditModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={20} />
              </button>
            </div>
            <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1">
              <div>
                <span className="font-semibold text-gray-800">Dealer:</span>{' '}
                {selectedConversation?.dealerName || selectedConversation?.dealer?.name}
              </div>
              {collected.orderNumber && (
                <div>
                  <span className="font-semibold text-gray-800">Order:</span>{' '}
                  {collected.orderNumber}
                </div>
              )}
              {collected.selectedProductName && (
                <div>
                  <span className="font-semibold text-gray-800">Product:</span>{' '}
                  {collected.selectedProductName}
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Credit Amount (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                autoFocus
                value={creditAmountInput}
                onChange={(e) => setCreditAmountInput(e.target.value)}
                placeholder="Enter credit note amount"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCreditModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creditSubmitting}
                className="px-4 py-2 text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-lg disabled:opacity-50"
              >
                {creditSubmitting ? 'Creating...' : 'Create Credit Note'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Resolve Confirmation Modal */}
      {resolveModalOpen && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          onClick={() => setResolveModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-xl shadow-xl max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-gray-900">Mark as Resolved?</h3>
            <p className="text-sm text-gray-600">
              Are you sure you want to mark this conversation with{' '}
              <span className="font-semibold">{selectedConversation?.dealerName}</span> as resolved?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setResolveModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmMarkResolved}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Mark Resolved
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Image Modal */}
      {imageModalOpen && selectedImage && (
        <div
          className="fixed inset-0 bg-black/75 flex items-center justify-center z-50"
          onClick={() => setImageModalOpen(false)}
        >
          <div
            className="relative max-w-4xl max-h-[90vh] mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setImageModalOpen(false)}
              className="absolute top-4 right-4 text-white bg-black/50 hover:bg-black/75 rounded-full p-2 transition-colors z-10"
            >
              <X size={20} />
            </button>
            <img
              src={selectedImage}
              alt="Full size"
              className="max-w-full max-h-[90vh] rounded-lg"
              onError={(e) => {
                e.target.style.display = 'none';
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default SupportChat;
