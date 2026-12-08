import React, { useState, useEffect, useRef } from 'react';
import apiService from '../services/api.js';
import { useAuth } from '../Context/AuthContext.jsx';
import { MessageCircle, Send, CheckCircle, Clock, Search, User, CreditCard } from 'lucide-react';

const SupportChat = () => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // all, pending, in_progress, resolved
  const [typeFilter, setTypeFilter] = useState('all'); // all, general, complaint, return
  const [dealerFilter, setDealerFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('all'); // all, today, week, month
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState('');
  const messagesEndRef = useRef(null);
  const conversationListRef = useRef(null);

  // Load conversations
  const loadConversations = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }
      const response = await apiService.getChatConversations(params);
      if (response.success) {
        let filtered = response.conversations || [];
        
        // Apply type filter
        if (typeFilter !== 'all') {
          filtered = filtered.filter(conv => conv.type === typeFilter);
        }
        
        // Apply dealer filter
        if (dealerFilter.trim()) {
          const dealerQuery = dealerFilter.toLowerCase();
          filtered = filtered.filter(conv => 
            conv.dealerName?.toLowerCase().includes(dealerQuery) ||
            conv.dealerCode?.toLowerCase().includes(dealerQuery)
          );
        }
        
        // Apply date filter
        if (dateFilter !== 'all') {
          const now = new Date();
          let startDate;
          switch (dateFilter) {
            case 'today':
              startDate = new Date(now.setHours(0, 0, 0, 0));
              break;
            case 'week':
              startDate = new Date(now.setDate(now.getDate() - 7));
              break;
            case 'month':
              startDate = new Date(now.setMonth(now.getMonth() - 1));
              break;
            default:
              startDate = null;
          }
          if (startDate) {
            filtered = filtered.filter(conv => {
              const convDate = new Date(conv.createdAt || conv.updatedAt);
              return convDate >= startDate;
            });
          }
        }
        
        // Apply search filter
        if (searchQuery.trim()) {
          const query = searchQuery.toLowerCase();
          filtered = filtered.filter(conv => 
            conv.dealerName?.toLowerCase().includes(query) ||
            conv.dealerCode?.toLowerCase().includes(query) ||
            conv.type?.toLowerCase().includes(query) ||
            conv.lastMessage?.toLowerCase().includes(query)
          );
        }
        
        // Sort by last message date (most recent first)
        filtered.sort((a, b) => {
          const dateA = new Date(a.lastMessageAt || a.updatedAt || a.createdAt);
          const dateB = new Date(b.lastMessageAt || b.updatedAt || b.createdAt);
          return dateB - dateA;
        });
        
        setConversations(filtered);
      }
    } catch (error) {
      console.error('Error loading conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  // Load messages for selected conversation
  const loadMessages = async (conversationId) => {
    try {
      const response = await apiService.getChatMessages(conversationId);
      if (response.success) {
        setMessages(response.messages || []);
        // Scroll to bottom
        setTimeout(() => {
          messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
    }
  };

  // Send message
  const handleSendMessage = async () => {
    if (!messageText.trim() || !selectedConversation || sending) return;

    try {
      setSending(true);
      await apiService.sendChatMessage(
        selectedConversation._id || selectedConversation.id,
        messageText,
        'text'
      );
      
      // Add message to local state
      const newMessage = {
        _id: Date.now().toString(),
        message: messageText,
        isDealer: false,
        isAI: false,
        createdAt: new Date().toISOString(),
        time: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages([...messages, newMessage]);
      setMessageText('');
      
      // Reload conversations to update last message
      loadConversations();
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error sending message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  // Mark conversation as resolved
  const handleMarkResolved = async (conversationId) => {
    if (!window.confirm('Are you sure you want to mark this conversation as resolved?')) {
      return;
    }

    try {
      await apiService.markConversationResolved(conversationId);
      await loadConversations();
      if (selectedConversation?._id === conversationId || selectedConversation?.id === conversationId) {
        setSelectedConversation(null);
        setMessages([]);
      }
      alert('Conversation marked as resolved successfully!');
    } catch (error) {
      console.error('Error marking conversation as resolved:', error);
      alert('Error marking conversation as resolved. Please try again.');
    }
  };

  // Create credit note from conversation
  const handleCreateCreditNote = async () => {
    if (!selectedConversation) return;
    
    // Prompt for credit amount if not provided
    const defaultAmount = selectedConversation.collectedInfo?.amount || 0;
    const amountInput = window.prompt(
      'Enter credit note amount:',
      defaultAmount > 0 ? defaultAmount.toString() : ''
    );
    
    if (amountInput === null) {
      // User cancelled
      return;
    }
    
    const creditAmount = parseFloat(amountInput) || 0;
    if (creditAmount <= 0) {
      alert('Credit amount must be greater than 0');
      return;
    }
    
    const creditNoteData = {
      dealer: selectedConversation.dealer?._id || selectedConversation.dealer,
      reason: `Support Chat - ${selectedConversation.type || 'complaint'}`,
      amount: creditAmount,
      creditAmount: creditAmount, // Also send as creditAmount for backend
      status: 'Pending',
      remarks: `Created from support chat conversation. Issue: ${selectedConversation.collectedInfo?.issueDescription || 'N/A'}`,
      internalNotes: `Conversation ID: ${selectedConversation._id || selectedConversation.id}\nIssue Type: ${selectedConversation.type}\nOrder Number: ${selectedConversation.collectedInfo?.orderNumber || 'N/A'}\nInvoice Number: ${selectedConversation.collectedInfo?.invoiceNumber || 'N/A'}`
    };

    try {
      const response = await apiService.createCreditNoteFromConversation(
        selectedConversation._id || selectedConversation.id,
        creditNoteData
      );
      
      if (response.success) {
        alert('Credit note created successfully!');
        // Reload conversations instead of full page refresh
        await loadConversations();
        // Mark conversation as resolved in UI
        if (selectedConversation) {
          setSelectedConversation({
            ...selectedConversation,
            status: 'resolved'
          });
        }
      }
    } catch (error) {
      console.error('Error creating credit note:', error);
      const errorMessage = error.response?.data?.message || error.message || 'Error creating credit note. Please try again.';
      alert(`Error creating credit note: ${errorMessage}`);
    }
  };

  // Handle conversation selection
  const handleSelectConversation = async (conversation) => {
    setSelectedConversation(conversation);
    await loadMessages(conversation._id || conversation.id);
  };

  // Auto-refresh conversations
  useEffect(() => {
    loadConversations();
    
    if (autoRefresh) {
      const interval = setInterval(() => {
        loadConversations();
        if (selectedConversation) {
          loadMessages(selectedConversation._id || selectedConversation.id);
        }
      }, 10000); // Refresh every 10 seconds
      
      return () => clearInterval(interval);
    }
  }, [searchQuery, statusFilter, typeFilter, dealerFilter, dateFilter, autoRefresh]);

  // Format date
  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Get status badge
  const getStatusBadge = (status) => {
    const badges = {
      pending: { bg: 'bg-yellow-100', text: 'text-yellow-800', icon: Clock, label: 'Pending' },
      in_progress: { bg: 'bg-blue-100', text: 'text-blue-800', icon: MessageCircle, label: 'In Progress' },
      resolved: { bg: 'bg-green-100', text: 'text-green-800', icon: CheckCircle, label: 'Resolved' },
    };
    const badge = badges[status] || badges.pending;
    const Icon = badge.icon;
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${badge.bg} ${badge.text}`}>
        <Icon size={12} className="mr-1" />
        {badge.label}
      </span>
    );
  };

  return (
    <div className="h-[calc(100vh-8rem)] flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Support Chat</h1>
            <p className="text-sm text-gray-500 mt-1">Manage dealer support conversations</p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-gray-600">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="rounded"
              />
              Auto-refresh
            </label>
            <button
              onClick={loadConversations}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              Refresh
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Conversations List */}
        <div className="w-1/3 bg-white border-r border-gray-200 flex flex-col">
          {/* Search and Filter */}
          <div className="p-4 border-b border-gray-200 bg-gradient-to-br from-gray-50 to-white">
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Search conversations, dealers, messages..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm"
              />
            </div>
            
            {/* Filters in single row with dropdowns */}
            <div className="flex items-center gap-3">
              {/* Status Filter */}
              <div className="flex-shrink-0">
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Status</label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm cursor-pointer min-w-[140px]"
                >
                  <option value="all">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
              
              {/* Type Filter */}
              <div className="flex-shrink-0">
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Type</label>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm cursor-pointer min-w-[120px]"
                >
                  <option value="all">All Types</option>
                  <option value="general">General</option>
                  <option value="complaint">Complaint</option>
                  <option value="return">Return</option>
                </select>
              </div>
              
              {/* Date Filter */}
              <div className="flex-shrink-0">
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Date</label>
                <select
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm cursor-pointer min-w-[120px]"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
              </div>
              
              {/* Dealer Filter */}
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs font-semibold text-gray-600 mb-1.5 block">Dealer</label>
                <input
                  type="text"
                  placeholder="Filter by dealer name or code..."
                  value={dealerFilter}
                  onChange={(e) => setDealerFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm shadow-sm"
                />
              </div>
            </div>
          </div>

          {/* Conversations */}
          <div ref={conversationListRef} className="flex-1 overflow-y-auto">
            {loading && conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
                  <p className="text-sm text-gray-500">Loading conversations...</p>
                </div>
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-gray-500">
                  <MessageCircle size={48} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No conversations found</p>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {conversations.map((conversation) => {
                  const isSelected = selectedConversation?._id === conversation._id || selectedConversation?.id === conversation.id;
                  return (
                    <div
                      key={conversation._id || conversation.id}
                      onClick={() => handleSelectConversation(conversation)}
                      className={`p-4 cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 border-l-4 border-l-blue-600'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <User size={16} className="text-gray-400" />
                            <span className="font-semibold text-gray-900">
                              {conversation.dealerName || 'Unknown Dealer'}
                            </span>
                            {conversation.dealerCode && (
                              <span className="text-xs text-gray-500">({conversation.dealerCode})</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mb-2">
                            {conversation.type?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'General'}
                          </p>
                        </div>
                        {getStatusBadge(conversation.status)}
                      </div>
                      {conversation.lastMessage && (
                        <p className="text-sm text-gray-600 truncate mb-2">
                          {conversation.lastMessage}
                        </p>
                      )}
                      <div className="flex items-center justify-between text-xs text-gray-400">
                        <span>{formatDate(conversation.lastMessageAt || conversation.updatedAt)}</span>
                        {conversation.messageCount > 0 && (
                          <span className="bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full">
                            {conversation.messageCount} messages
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
        <div className="flex-1 flex flex-col bg-white">
          {selectedConversation ? (
            <>
              {/* Chat Header */}
              <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900">
                      {selectedConversation.dealerName || 'Unknown Dealer'}
                    </h2>
                    <p className="text-sm text-gray-500">
                      {selectedConversation.dealerCode && `Code: ${selectedConversation.dealerCode} • `}
                      {selectedConversation.type?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'General'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {getStatusBadge(selectedConversation.status)}
                    {selectedConversation.status !== 'resolved' && (
                      <>
                        <button
                          onClick={() => handleCreateCreditNote()}
                          className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2"
                        >
                          <CreditCard size={16} />
                          Create Credit Note
                        </button>
                        <button
                          onClick={() => handleMarkResolved(selectedConversation._id || selectedConversation.id)}
                          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg text-sm font-medium transition-colors"
                        >
                          Mark Resolved
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50">
                {messages.map((message) => (
                  <div
                    key={message._id || message.id}
                    className={`flex ${message.isDealer ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-md rounded-lg px-4 py-2 ${
                        message.isDealer
                          ? 'bg-white border border-gray-200'
                          : 'bg-blue-600 text-white'
                      }`}
                    >
                      {message.imageUrl && (
                        <img
                          src={`${apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api'}${message.imageUrl}`}
                          alt="Attachment"
                          className="mb-2 rounded-lg max-w-full h-auto cursor-pointer hover:opacity-90 transition-opacity"
                          onClick={() => {
                            setSelectedImage(`${apiService.axios?.defaults?.baseURL || 'http://localhost:5000/api'}${message.imageUrl}`);
                            setImageModalOpen(true);
                          }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      )}
                      <p className="text-sm">{message.message}</p>
                      <p
                        className={`text-xs mt-1 ${
                          message.isDealer ? 'text-gray-400' : 'text-blue-100'
                        }`}
                      >
                        {message.time || formatDate(message.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              {selectedConversation.status !== 'resolved' && (
                <div className="border-t border-gray-200 px-6 py-4 bg-white">
                  <div className="flex items-center gap-3">
                    <input
                      type="text"
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      onKeyPress={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSendMessage();
                        }
                      }}
                      placeholder="Type a message..."
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      disabled={sending}
                    />
                    <button
                      onClick={handleSendMessage}
                      disabled={!messageText.trim() || sending}
                      className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {sending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Sending...
                        </>
                      ) : (
                        <>
                          <Send size={18} />
                          Send
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-gray-50">
              <div className="text-center text-gray-500">
                <MessageCircle size={64} className="mx-auto mb-4 opacity-50" />
                <p className="text-lg font-medium">Select a conversation to start chatting</p>
                <p className="text-sm mt-2">Choose a conversation from the list to view messages and respond</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Image Modal */}
      {imageModalOpen && selectedImage && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
          onClick={() => setImageModalOpen(false)}
        >
          <div className="relative max-w-4xl max-h-[90vh] mx-4" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setImageModalOpen(false)}
              className="absolute top-4 right-4 text-white bg-black bg-opacity-50 hover:bg-opacity-75 rounded-full p-2 transition-colors z-10"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
              </svg>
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

