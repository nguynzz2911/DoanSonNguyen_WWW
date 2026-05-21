import React, { useEffect, useState, useCallback, useRef } from "react";
import SockJS from "sockjs-client";
import Stomp from "stompjs";
import axios from "axios";
import ChatSidebar from "../../components/Chat/ChatSidebar";
import ChatWindow from "../../components/Chat/ChatWindow";
import ScheduleForm from "../../components/Schedule/ScheduleForm";

const CustomerServiceDashboard = () => {
  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081/api";
  const WS_URL = import.meta.env.VITE_WS_URL || "http://localhost:8081/ws";

  const [sessions, setSessions] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [stompClient, setStompClient] = useState(null);
  const [connected, setConnected] = useState(false);
  const [showScheduleForm, setShowScheduleForm] = useState(false);
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);

  const messagesEndRef = useRef(null);

  const loadSessions = useCallback(async () => {
    try {
      const { data } = await axios.get(`${API_URL}/chat/active`);
      setSessions(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("❌ Lỗi tải danh sách phiên chat:", err);
    }
  }, [API_URL]);

  // Kết nối WebSocket
  useEffect(() => {
    loadSessions();
    const socket = new SockJS(WS_URL);
    const client = Stomp.over(socket);
    client.debug = () => {};

    client.connect(
      {},
      () => {
        setStompClient(client);
        setConnected(true);
        client.subscribe("/topic/chat/global", async msg => {
          const body = JSON.parse(msg.body);
          if (body.type === "NEW_SESSION") await loadSessions();
          if (body.type === "NEW_MESSAGE") {
            const { sessionCode, senderType, content } = body;

            setSessions(prev => {
              let updated = [...prev];
              const idx = updated.findIndex(s => s.sessionCode === sessionCode);

              if (idx !== -1) {
                let session = { ...updated[idx] };
                session.lastMessage = content;
                session.lastMessageFrom = senderType;
                session.unread = senderType === "CUSTOMER"; // chỉ đánh dấu nếu KH gửi

                updated.splice(idx, 1); // gỡ khỏi vị trí cũ
                updated.unshift(session); // đẩy lên đầu
              }

              // 🔹 Sắp xếp lại: unread trước, sau đó theo thời gian
              updated = updated.sort((a, b) => {
                if (a.unread && !b.unread) return -1;
                if (!a.unread && b.unread) return 1;
                return 0;
              });

              return updated;
            });

            // Nếu đang mở đúng session => thêm tin nhắn
            if (selectedSession?.sessionCode === sessionCode) {
              setMessages(prev => [...prev, body]);
            }
          }
        });
      },
      error => {
        console.error("❌ WebSocket failed:", error);
        setConnected(false);
      }
    );

    return () => {
      if (client.connected)
        client.disconnect(() => console.log("🔌 Disconnected"));
    };
  }, [WS_URL, loadSessions, selectedSession]);

  // Refresh mỗi 15s
  useEffect(() => {
    const interval = setInterval(() => loadSessions(), 15000);
    return () => clearInterval(interval);
  }, [loadSessions]);

  // Khi chọn session
  const handleSelectSession = async session => {
    try {
      // Cập nhật session đang chọn
      setSelectedSession(session);

      // Gọi API backend để đánh dấu "đã đọc"
      await axios.put(`${API_URL}/chat/${session.id}/read`);

      // Cập nhật lại danh sách trong frontend
      setSessions(prev =>
        prev.map(s => (s.id === session.id ? { ...s, unread: false } : s))
      );

      // Tải lịch sử tin nhắn
      const res = await axios.get(`${API_URL}/chat/${session.id}/messages`);
      setMessages(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("❌ Lỗi khi chọn hoặc tải session:", err);
    }
  };

  // Gửi tin nhắn
  const handleSend = e => {
    e.preventDefault();
    if (!input.trim() || !stompClient || !selectedSession) return;

    const msg = {
      chatId: selectedSession.id,
      senderType: "STAFF",
      senderName: "CSKH",
      content: input.trim(),
    };

    stompClient.send("/app/chat.sendMessage", {}, JSON.stringify(msg));

    // 🔹 Đánh dấu session đã phản hồi
    setSessions(prev =>
      prev.map(s => (s.id === selectedSession.id ? { ...s, unread: false } : s))
    );

    setInput("");
  };

  return (
    <div className="flex h-screen bg-white font-sans overflow-hidden">
      <ChatSidebar
        sessions={sessions}
        selectedSession={selectedSession}
        onSelect={handleSelectSession}
      />

      <div className="flex-1 flex flex-col bg-white overflow-hidden">
        {/* Header với nút đặt lịch - Màu như header chính */}
        <div className="bg-gradient-to-r from-black via-gray-900 to-purple-950 text-white shadow-lg px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-sm">
                <span className="text-2xl">💬</span>
              </div>
              <div>
                <h1 className="text-xl font-semibold">
                  Customer Service Dashboard
                </h1>
                <p className="text-sm opacity-90 mt-0.5 flex items-center gap-2">
                  <span className={`inline-block w-2 h-2 rounded-full ${connected ? "bg-green-400 animate-pulse" : "bg-red-400"}`}></span>
                  {connected ? "Đang kết nối" : "Chưa kết nối"} • {sessions.length} phiên chat đang hoạt động
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAppointmentForm(true)}
                className="bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center gap-2 border border-white/10 shadow-lg"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                Đặt lịch hẹn
              </button>
              <button
                onClick={() => setShowScheduleForm(true)}
                className="bg-white/10 hover:bg-white/20 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl font-medium transition-all duration-200 flex items-center gap-2 border border-white/10"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                  />
                </svg>
                Lịch trình
              </button>
            </div>
          </div>
        </div>
        {selectedSession ? (
          <ChatWindow
            selectedSession={selectedSession}
            messages={messages}
            input={input}
            setInput={setInput}
            handleSend={handleSend}
            connected={connected}
            messagesEndRef={messagesEndRef}
            onOpenSchedule={() => setShowScheduleForm(true)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 text-center px-8">
            <div className="w-24 h-24 mb-6 bg-gradient-to-br from-gray-100 to-gray-200 rounded-3xl flex items-center justify-center text-5xl shadow-sm">
              💬
            </div>
            <h3 className="text-xl font-semibold text-gray-800 mb-2">
              Chào mừng đến Dashboard
            </h3>
            <p className="text-gray-500 text-sm max-w-md">
              Chọn một phiên chat từ danh sách bên trái để bắt đầu trò chuyện với khách hàng
            </p>
          </div>
        )}
      </div>

      {/* Modal form đặt lịch có thông tin */}
      {showScheduleForm && (
        <ScheduleForm
          onClose={() => setShowScheduleForm(false)}
          defaultInfo={selectedSession}
        />
      )}

      {/* Modal form đặt lịch rỗng */}
      {showAppointmentForm && (
        <ScheduleForm
          onClose={() => setShowAppointmentForm(false)}
          defaultInfo={null}
        />
      )}
    </div>
  );
};

export default CustomerServiceDashboard;