import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabaseClient";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Settings,
  LogOut,
  Search,
  Plus,
  Globe,
  Inbox,
  Sparkles,
  Mail,
  Menu,
  X,
  User,
  Lock,
  ArrowLeft,
  Reply,
  Trash2,
  CheckCircle2,
  MessageSquare,
  Phone,
  Video,
  PhoneOff,
  Mic,
  MicOff
} from "lucide-react";
import "./App.css";

const TRANSLATIONS: Record<string, Record<string, string>> = {
  vi: {
    inbox: "Hộp thư đến",
    sent: "Đã gửi",
    compose: "Soạn thư",
    chat: "Chat & Gọi",
    setting: "Cài đặt",
    logout: "Đăng xuất",
    search: "Tìm kiếm",
    welcome: "Chào mừng",
    authSub: "Hệ thống @cuchimail nội bộ",
    send: "Gửi ngay",
    sending: "Đang gửi...",
    login: "Đăng nhập",
    register: "Đăng ký",
    noAccount: "Chưa có tài khoản?",
    hasAccount: "Đã có tài khoản?",
    to: "Người nhận (ví dụ: banbe@cuchimail)",
    subject: "Chủ đề thư",
    body: "Nhập nội dung thư của bạn...",
    empty: "Không có thư nào",
    selectMail: "Chọn một thư để đọc",
    back: "Quay lại",
    reply: "Trả lời",
    delete: "Xóa",
    lang: "Ngôn ngữ",
    errDomain: "Email phải kết thúc bằng @cuchimail (không có .com)",
    regSuccess: "Đăng ký thành công! Bạn có thể đăng nhập ngay.",
    chatPlaceholder: "Nhập tin nhắn...",
    peerPlaceholder: "Nhập @cuchimail để chat/gọi...",
    voiceCall: "Gọi thoại",
    videoCall: "Gọi video",
    hangup: "Kết thúc",
    incomingCall: "Cuộc gọi đến từ",
    accept: "Nghe máy",
    decline: "Từ chối"
  },
  en: {
    inbox: "Inbox",
    sent: "Sent",
    compose: "Compose",
    chat: "Chat & Call",
    setting: "Settings",
    logout: "Logout",
    search: "Search",
    welcome: "Welcome",
    authSub: "Internal @cuchimail system",
    send: "Send now",
    sending: "Sending...",
    login: "Login",
    register: "Register",
    noAccount: "New here?",
    hasAccount: "Already have an account?",
    to: "Recipient (e.g., friend@cuchimail)",
    subject: "Subject",
    body: "Write your message...",
    empty: "No messages",
    selectMail: "Select a message to read",
    back: "Back",
    reply: "Reply",
    delete: "Delete",
    lang: "Language",
    errDomain: "Email must end with @cuchimail (no .com)",
    regSuccess: "Registered! You can log in now.",
    chatPlaceholder: "Type a message...",
    peerPlaceholder: "Enter @cuchimail to chat/call...",
    voiceCall: "Voice call",
    videoCall: "Video call",
    hangup: "End call",
    incomingCall: "Incoming call from",
    accept: "Accept",
    decline: "Decline"
  }
};

const toAuthEmail = (mail: string) => `${mail.trim().toLowerCase()}.local`;
const toDisplayEmail = (authMail?: string) =>
  authMail ? authMail.replace(/\.local$/i, "") : "";

const ICE_SERVERS = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }]
};

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [view, setView] = useState<"inbox" | "sent" | "compose" | "chat" | "setting">("inbox");
  const [lang, setLang] = useState<string>(() => localStorage.getItem("cuchi_lang") || "vi");
  const [mails, setMails] = useState<any[]>([]);
  const [selectedMail, setSelectedMail] = useState<any>(null);
  const [replyTarget, setReplyTarget] = useState<{ to: string; subject: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.vi;
  const currentUserEmail = toDisplayEmail(session?.user?.email);

  const changeLang = (nextLang: string) => {
    setLang(nextLang);
    localStorage.setItem("cuchi_lang", nextLang);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  const fetchMails = async () => {
    if (!currentUserEmail) return;
    const { data } = await supabase
      .from("emails")
      .select("*")
      .or(`sender_email.eq.${currentUserEmail},recipient_email.eq.${currentUserEmail}`)
      .order("created_at", { ascending: false });
    setMails(data || []);
  };

  useEffect(() => {
    if (!currentUserEmail) return;
    fetchMails();
    const sub = supabase
      .channel("cuchimail_mac_ui")
      .on("postgres_changes", { event: "*", schema: "public", table: "emails" }, fetchMails)
      .subscribe();
    return () => {
      supabase.removeChannel(sub);
    };
  }, [currentUserEmail]);

  const filteredMails = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return mails.filter((m) => {
      const matchBox =
        view === "sent"
          ? m.sender_email === currentUserEmail
          : m.recipient_email === currentUserEmail;
      if (!matchBox) return false;
      if (!q) return true;
      return (
        (m.subject || "").toLowerCase().includes(q) ||
        (m.body || "").toLowerCase().includes(q) ||
        (m.sender_email || "").toLowerCase().includes(q) ||
        (m.recipient_email || "").toLowerCase().includes(q)
      );
    });
  }, [mails, view, currentUserEmail, searchTerm]);

  useEffect(() => {
    if (view === "inbox" || view === "sent") {
      if (window.innerWidth > 900 && filteredMails.length > 0 && !selectedMail) {
        setSelectedMail(filteredMails[0]);
      }
    }
  }, [view, filteredMails, selectedMail]);

  if (!session) return <AuthUI t={t} lang={lang} setLang={changeLang} />;

  const switchView = (nextView: "inbox" | "sent" | "compose" | "chat" | "setting") => {
    setView(nextView);
    setSelectedMail(null);
    if (nextView !== "compose") setReplyTarget(null);
    setIsMenuOpen(false);
  };

  const handleReply = (mail: any) => {
    setReplyTarget({
      to: mail.sender_email,
      subject: mail.subject?.startsWith("Re:") ? mail.subject : `Re: ${mail.subject || ""}`
    });
    setSelectedMail(null);
    setView("compose");
  };

  const handleDeleteMail = async (id: string | number) => {
    const { error } = await supabase.from("emails").delete().eq("id", id);
    if (!error) {
      setMails((prev) => prev.filter((item) => item.id !== id));
      if (selectedMail?.id === id) setSelectedMail(null);
    }
  };

  const inboxCount = mails.filter((m) => m.recipient_email === currentUserEmail).length;
  const sentCount = mails.filter((m) => m.sender_email === currentUserEmail).length;

  return (
    <div className="mac-wallpaper">
      <button
        className="mobile-menu-btn"
        aria-label="Menu"
        onClick={() => setIsMenuOpen(!isMenuOpen)}
      >
        {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>

      {isMenuOpen && (
        <div className="mac-backdrop" onClick={() => setIsMenuOpen(false)} />
      )}

      <motion.div
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="mac-window"
      >
        {/* CỘT 1: SIDEBAR */}
        <aside className={`mac-sidebar ${isMenuOpen ? "open" : ""}`}>
          <div className="mac-traffic-lights">
            <span className="dot-red" />
            <span className="dot-yellow" />
            <span className="dot-green" />
            <span className="mac-brand-title">CuchiMail</span>
          </div>

          <div className="mac-group-label">Mailboxes</div>
          <nav className="mac-nav">
            <SidebarItem
              icon={<Inbox size={16} />}
              label={t.inbox}
              count={inboxCount}
              active={view === "inbox"}
              onClick={() => switchView("inbox")}
            />
            <SidebarItem
              icon={<Send size={16} />}
              label={t.sent}
              count={sentCount}
              active={view === "sent"}
              onClick={() => switchView("sent")}
            />
            <SidebarItem
              icon={<Plus size={16} />}
              label={t.compose}
              active={view === "compose"}
              onClick={() => switchView("compose")}
            />
            <SidebarItem
              icon={<MessageSquare size={16} />}
              label={t.chat}
              active={view === "chat"}
              onClick={() => switchView("chat")}
            />
            <SidebarItem
              icon={<Settings size={16} />}
              label={t.setting}
              active={view === "setting"}
              onClick={() => switchView("setting")}
            />
          </nav>

          <div className="mac-sidebar-footer">
            <div className="mac-user-chip" title={currentUserEmail}>
              {currentUserEmail}
            </div>
            <button className="mac-logout-btn" onClick={() => supabase.auth.signOut()}>
              <LogOut size={15} /> {t.logout}
            </button>
          </div>
        </aside>

        {/* CỘT 2: DANH SÁCH THƯ */}
        <section
          className={`mac-list-pane ${
            view !== "inbox" && view !== "sent" ? "hidden-on-subview" : ""
          } ${selectedMail ? "mobile-hide" : ""}`}
        >
          <div className="mac-list-header">
            <h2>{view === "sent" ? t.sent : t.inbox}</h2>
            <span className="mac-count-pill">{filteredMails.length}</span>
          </div>

          <div className="mac-mail-scroll">
            {filteredMails.length > 0 ? (
              filteredMails.map((m) => {
                const partner = view === "sent" ? m.recipient_email : m.sender_email;
                const isSelected = selectedMail?.id === m.id;
                return (
                  <div
                    key={m.id}
                    className={`mac-mail-row ${isSelected ? "selected" : ""}`}
                    onClick={() => setSelectedMail(m)}
                  >
                    <div className="mac-row-top">
                      <strong className="mac-sender">{partner}</strong>
                      <span className="mac-time">
                        {new Date(m.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>
                    <div className="mac-subject">{m.subject || "(No subject)"}</div>
                    <p className="mac-preview">{m.body}</p>
                  </div>
                );
              })
            ) : (
              <div className="mac-empty-list">{t.empty}</div>
            )}
          </div>
        </section>

        {/* CỘT 3: TOOLBAR + Ô TÌM KIẾM + NỘI DUNG */}
        <main
          className={`mac-detail-pane ${
            (view === "inbox" || view === "sent") && selectedMail ? "mobile-show" : ""
          }`}
        >
          <header className="mac-toolbar">
            <div className="mac-toolbar-actions">
              {(view === "inbox" || view === "sent") && selectedMail && (
                <button
                  className="mac-icon-btn mobile-back"
                  title={t.back}
                  onClick={() => setSelectedMail(null)}
                >
                  <ArrowLeft size={16} />
                </button>
              )}
              <button
                className="mac-icon-btn"
                title={t.compose}
                onClick={() => switchView("compose")}
              >
                <Plus size={16} />
              </button>
              {selectedMail && (
                <>
                  {view === "inbox" && (
                    <button
                      className="mac-icon-btn"
                      title={t.reply}
                      onClick={() => handleReply(selectedMail)}
                    >
                      <Reply size={16} />
                    </button>
                  )}
                  <button
                    className="mac-icon-btn danger"
                    title={t.delete}
                    onClick={() => handleDeleteMail(selectedMail.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>

            <div className="mac-search-box">
              <Search size={14} />
              <input
                placeholder={t.search}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button className="mac-clear-btn" onClick={() => setSearchTerm("")}>
                  <X size={13} />
                </button>
              )}
            </div>
          </header>

          <div className="mac-detail-body">
            <AnimatePresence mode="wait">
              {view === "chat" ? (
                <motion.div
                  key="chat"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mac-panel-wrap mac-chat-wrap"
                >
                  <ChatCallView t={t} user={currentUserEmail} mails={mails} />
                </motion.div>
              ) : view === "compose" ? (
                <motion.div
                  key="compose"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mac-panel-wrap"
                >
                  <ComposeView
                    t={t}
                    user={currentUserEmail}
                    initialData={replyTarget}
                    onDone={() => switchView("sent")}
                  />
                </motion.div>
              ) : view === "setting" ? (
                <motion.div
                  key="setting"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mac-panel-wrap"
                >
                  <SettingsView t={t} lang={lang} setLang={changeLang} user={currentUserEmail} />
                </motion.div>
              ) : selectedMail ? (
                <motion.article
                  key={selectedMail.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="mac-message-card"
                >
                  <div className="mac-msg-header">
                    <div className="mac-msg-avatar">
                      {selectedMail.sender_email?.[0]?.toUpperCase() || "C"}
                    </div>
                    <div className="mac-msg-meta">
                      <strong>{selectedMail.sender_email}</strong>
                      <span>To: {selectedMail.recipient_email}</span>
                    </div>
                    <div className="mac-msg-date">
                      {new Date(selectedMail.created_at).toLocaleString()}
                    </div>
                  </div>

                  <h1 className="mac-msg-subject">{selectedMail.subject || "(No subject)"}</h1>
                  <div className="mac-msg-text">{selectedMail.body}</div>
                </motion.article>
              ) : (
                <div className="mac-empty-detail">
                  <Mail size={28} />
                  <span>{t.selectMail}</span>
                </div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </motion.div>
    </div>
  );
}

/* ================= CHAT REALTIME + WEBRTC CALL ================= */

function ChatCallView({ t, user, mails }: any) {
  const recentPeers = useMemo(() => {
    const set = new Set<string>();
    (mails || []).forEach((m: any) => {
      if (m.sender_email && m.sender_email !== user) set.add(m.sender_email);
      if (m.recipient_email && m.recipient_email !== user) set.add(m.recipient_email);
    });
    return Array.from(set);
  }, [mails, user]);

  const [peerInput, setPeerInput] = useState(recentPeers[0] || "");
  const [activePeer, setActivePeer] = useState(recentPeers[0] || "");
  const [messages, setMessages] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [callState, setCallState] = useState<"idle" | "calling" | "incoming" | "connected">("idle");
  const [isVideoCall, setIsVideoCall] = useState(false);
  const [muted, setMuted] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const incomingOfferRef = useRef<{ from: string; offer: RTCSessionDescriptionInit; video: boolean } | null>(null);
  const signalChannelRef = useRef<any>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const cleanupCall = () => {
    pcRef.current?.close();
    pcRef.current = null;
    localStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    localStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    incomingOfferRef.current = null;
    setMuted(false);
    setCallState("idle");
  };

  const createPeerConnection = (targetPeer: string) => {
    const pc = new RTCPeerConnection(ICE_SERVERS);

    pc.onicecandidate = (ev) => {
      if (ev.candidate && signalChannelRef.current) {
        signalChannelRef.current.send({
          type: "broadcast",
          event: "signal",
          payload: {
            from: user,
            to: targetPeer,
            kind: "ice",
            candidate: ev.candidate
          }
        });
      }
    };

    pc.ontrack = (ev) => {
      if (remoteVideoRef.current && ev.streams[0]) {
        remoteVideoRef.current.srcObject = ev.streams[0];
      }
    };

    pcRef.current = pc;
    return pc;
  };

  // Kênh tín hiệu WebRTC theo tài khoản của user hiện tại
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel(`webrtc-${user}`, {
      config: { broadcast: { self: false } }
    });

    ch.on("broadcast", { event: "signal" }, async ({ payload }) => {
      if (!payload || payload.to !== user) return;

      if (payload.kind === "offer") {
        incomingOfferRef.current = {
          from: payload.from,
          offer: payload.offer,
          video: Boolean(payload.video)
        };
        setActivePeer(payload.from);
        setPeerInput(payload.from);
        setIsVideoCall(Boolean(payload.video));
        setCallState("incoming");
      } else if (payload.kind === "answer" && pcRef.current) {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(payload.answer));
        setCallState("connected");
      } else if (payload.kind === "ice" && pcRef.current && payload.candidate) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(payload.candidate));
        } catch {
          // Bỏ qua ICE đến sớm trước khi setRemoteDescription
        }
      } else if (payload.kind === "hangup") {
        cleanupCall();
      }
    }).subscribe();

    signalChannelRef.current = ch;
    return () => {
      cleanupCall();
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Tải lịch sử chat & lắng nghe realtime giữa user và activePeer
  useEffect(() => {
    if (!user || !activePeer) {
      setMessages([]);
      return;
    }

    const loadChat = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .or(
          `and(sender_email.eq.${user},recipient_email.eq.${activePeer}),and(sender_email.eq.${activePeer},recipient_email.eq.${user})`
        )
        .order("created_at", { ascending: true });
      setMessages(data || []);
    };

    loadChat();

    const sub = supabase
      .channel(`chat-${user}-${activePeer}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (payload) => {
        const m: any = payload.new;
        const related =
          (m.sender_email === user && m.recipient_email === activePeer) ||
          (m.sender_email === activePeer && m.recipient_email === user);
        if (related) {
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
  }, [user, activePeer]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const selectPeer = (target: string) => {
    const clean = target.trim().toLowerCase();
    if (!clean.endsWith("@cuchimail") || clean.includes(".com")) {
      alert(t.errDomain);
      return;
    }
    setActivePeer(clean);
    setPeerInput(clean);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePeer || !text.trim()) return;
    const msgContent = text.trim();
    setText("");
    const { error } = await supabase.from("messages").insert({
      sender_email: user,
      recipient_email: activePeer,
      content: msgContent
    });
    if (error) alert(error.message);
  };

  const startCall = async (video: boolean) => {
    if (!activePeer) {
      alert(t.errDomain);
      return;
    }
    try {
      setIsVideoCall(video);
      setCallState("calling");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      localStreamRef.current = stream;
      if (localVideoRef.current && video) localVideoRef.current.srcObject = stream;

      const pc = createPeerConnection(activePeer);
      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const remoteCh = supabase.channel(`webrtc-${activePeer}`);
      await remoteCh.subscribe();
      await remoteCh.send({
        type: "broadcast",
        event: "signal",
        payload: { from: user, to: activePeer, kind: "offer", offer, video }
      });
      await supabase.removeChannel(remoteCh);
    } catch {
      alert("Không thể truy cập micro/camera");
      cleanupCall();
    }
  };

  const acceptCall = async () => {
    const inc = incomingOfferRef.current;
    if (!inc) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: inc.video });
      localStreamRef.current = stream;
      if (localVideoRef.current && inc.video) localVideoRef.current.srcObject = stream;

      const pc = createPeerConnection(inc.from);
      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(inc.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const remoteCh = supabase.channel(`webrtc-${inc.from}`);
      await remoteCh.subscribe();
      await remoteCh.send({
        type: "broadcast",
        event: "signal",
        payload: { from: user, to: inc.from, kind: "answer", answer }
      });
      await supabase.removeChannel(remoteCh);
      setCallState("connected");
    } catch {
      cleanupCall();
    }
  };

  const hangupCall = async () => {
    if (activePeer) {
      const remoteCh = supabase.channel(`webrtc-${activePeer}`);
      await remoteCh.subscribe();
      await remoteCh.send({
        type: "broadcast",
        event: "signal",
        payload: { from: user, to: activePeer, kind: "hangup" }
      });
      await supabase.removeChannel(remoteCh);
    }
    cleanupCall();
  };

  const toggleMute = () => {
    const audioTrack = localStreamRef.current?.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = muted;
      setMuted(!muted);
    }
  };

  return (
    <div className="mac-chat-box">
      <div className="mac-chat-topbar">
        <form
          className="mac-peer-form"
          onSubmit={(e) => {
            e.preventDefault();
            selectPeer(peerInput);
          }}
        >
          <input
            placeholder={t.peerPlaceholder}
            value={peerInput}
            onChange={(e) => setPeerInput(e.target.value)}
          />
          <button type="submit" className="mac-mini-btn">OK</button>
        </form>

        <div className="mac-call-actions">
          <button
            type="button"
            className="mac-icon-btn"
            title={t.voiceCall}
            disabled={!activePeer || callState !== "idle"}
            onClick={() => startCall(false)}
          >
            <Phone size={15} />
          </button>
          <button
            type="button"
            className="mac-icon-btn"
            title={t.videoCall}
            disabled={!activePeer || callState !== "idle"}
            onClick={() => startCall(true)}
          >
            <Video size={15} />
          </button>
        </div>
      </div>

      {recentPeers.length > 0 && (
        <div className="mac-recent-peers">
          {recentPeers.map((p) => (
            <button
              key={p}
              type="button"
              className={`mac-peer-chip ${activePeer === p ? "active" : ""}`}
              onClick={() => selectPeer(p)}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      {callState !== "idle" && (
        <div className="mac-call-banner">
          <span>
            {callState === "incoming"
              ? `${t.incomingCall} ${activePeer}...`
              : `${activePeer} • ${callState}`}
          </span>
          {isVideoCall && (
            <div className="mac-video-grid">
              <video ref={remoteVideoRef} autoPlay playsInline />
              <video ref={localVideoRef} autoPlay playsInline muted />
            </div>
          )}
          <div className="mac-call-btns">
            {callState === "incoming" ? (
              <>
                <button type="button" className="mac-primary-btn" onClick={acceptCall}>
                  {t.accept}
                </button>
                <button type="button" className="mac-logout-btn" onClick={hangupCall}>
                  {t.decline}
                </button>
              </>
            ) : (
              <>
                <button type="button" className="mac-icon-btn" onClick={toggleMute}>
                  {muted ? <MicOff size={15} /> : <Mic size={15} />}
                </button>
                <button type="button" className="mac-logout-btn" onClick={hangupCall}>
                  <PhoneOff size={15} /> {t.hangup}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className="mac-chat-messages">
        {messages.map((m) => {
          const mine = m.sender_email === user;
          return (
            <div key={m.id} className={`mac-bubble ${mine ? "mine" : "theirs"}`}>
              <p>{m.content}</p>
              <span>
                {new Date(m.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit"
                })}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form className="mac-chat-input-row" onSubmit={handleSendMessage}>
        <input
          placeholder={t.chatPlaceholder}
          value={text}
          disabled={!activePeer}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="mac-primary-btn" disabled={!activePeer || !text.trim()}>
          <Send size={15} />
        </button>
      </form>
    </div>
  );
}

/* ================= SUB-COMPONENTS ================= */

function SidebarItem({ icon, label, count, active, onClick }: any) {
  return (
    <button className={`mac-nav-item ${active ? "active" : ""}`} onClick={onClick}>
      <span className="mac-nav-icon">{icon}</span>
      <span className="mac-nav-label">{label}</span>
      {typeof count === "number" && count > 0 && (
        <span className="mac-nav-count">{count}</span>
      )}
    </button>
  );
}

function AuthUI({ t, lang, setLang }: any) {
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.endsWith("@cuchimail") || cleanEmail.includes(".com")) {
      setMessage({ type: "error", text: t.errDomain });
      return;
    }

    setLoading(true);
    const supabaseEmail = toAuthEmail(cleanEmail);
    const { error } = isRegister
      ? await supabase.auth.signUp({ email: supabaseEmail, password })
      : await supabase.auth.signInWithPassword({ email: supabaseEmail, password });

    if (error) {
      setMessage({ type: "error", text: error.message });
    } else if (isRegister) {
      setMessage({ type: "success", text: t.regSuccess });
      setIsRegister(false);
    }
    setLoading(false);
  };

  return (
    <div className="mac-wallpaper mac-auth-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="mac-auth-card"
      >
        <div className="mac-traffic-lights auth-dots">
          <span className="dot-red" />
          <span className="dot-yellow" />
          <span className="dot-green" />
        </div>

        <div className="mac-auth-logo">
          <Sparkles size={24} color="#007aff" />
        </div>
        <h2>{isRegister ? t.register : t.login}</h2>
        <p className="mac-auth-sub">{t.authSub}</p>

        <form onSubmit={handleAuth} className="mac-auth-form">
          <div className="mac-input-row">
            <User size={16} />
            <input
              type="text"
              placeholder="username@cuchimail"
              value={email}
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="mac-input-row">
            <Lock size={16} />
            <input
              type="password"
              placeholder="Password"
              value={password}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {message && (
            <div className={`mac-auth-alert ${message.type}`}>
              {message.type === "success" && <CheckCircle2 size={15} />}
              <span>{message.text}</span>
            </div>
          )}

          <button type="submit" disabled={loading} className="mac-primary-btn">
            {loading ? "..." : isRegister ? t.register : t.login}
          </button>
        </form>

        <p className="mac-auth-switch">
          {isRegister ? t.hasAccount : t.noAccount}{" "}
          <span
            onClick={() => {
              setIsRegister(!isRegister);
              setMessage(null);
            }}
          >
            {isRegister ? t.login : t.register}
          </span>
        </p>

        <div className="mac-auth-lang">
          <Globe size={13} />
          <button
            type="button"
            className={lang === "vi" ? "active" : ""}
            onClick={() => setLang("vi")}
          >
            VI
          </button>
          <button
            type="button"
            className={lang === "en" ? "active" : ""}
            onClick={() => setLang("en")}
          >
            EN
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function ComposeView({ t, user, initialData, onDone }: any) {
  const [to, setTo] = useState(initialData?.to || "");
  const [sub, setSub] = useState(initialData?.subject || "");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTo = to.trim().toLowerCase();
    if (!cleanTo.endsWith("@cuchimail") || cleanTo.includes(".com")) {
      alert(t.errDomain);
      return;
    }
    setSending(true);
    const { error } = await supabase.from("emails").insert({
      sender_email: user,
      recipient_email: cleanTo,
      subject: sub.trim() || "(No subject)",
      body
    });
    setSending(false);
    if (error) {
      alert(error.message);
      return;
    }
    onDone();
  };

  return (
    <form onSubmit={handleSend} className="mac-compose-form">
      <h3>{t.compose}</h3>
      <div className="mac-field">
        <input
          placeholder={t.to}
          value={to}
          required
          onChange={(e) => setTo(e.target.value)}
        />
        <small>{t.errDomain}</small>
      </div>
      <input
        placeholder={t.subject}
        value={sub}
        onChange={(e) => setSub(e.target.value)}
      />
      <textarea
        placeholder={t.body}
        rows={8}
        value={body}
        required
        onChange={(e) => setBody(e.target.value)}
      />
      <button type="submit" disabled={sending} className="mac-primary-btn mac-send-btn">
        <Send size={15} /> {sending ? t.sending : t.send}
      </button>
    </form>
  );
}

function SettingsView({ t, lang, setLang, user }: any) {
  return (
    <div className="mac-settings-box">
      <h3>{t.setting}</h3>
      <div className="mac-setting-row">
        <div>
          <strong>{t.lang}</strong>
          <p>{user}</p>
        </div>
        <div className="mac-lang-pills">
          <button
            type="button"
            className={lang === "vi" ? "active" : ""}
            onClick={() => setLang("vi")}
          >
            Tiếng Việt
          </button>
          <button
            type="button"
            className={lang === "en" ? "active" : ""}
            onClick={() => setLang("en")}
          >
            English
          </button>
        </div>
      </div>
    </div>
  );
}
