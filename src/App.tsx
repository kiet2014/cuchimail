import { useEffect, useMemo, useState } from "react";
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
  CheckCircle2
} from "lucide-react";
import "./App.css";

const TRANSLATIONS: Record<string, Record<string, string>> = {
  vi: {
    inbox: "Hộp thư đến",
    sent: "Đã gửi",
    compose: "Soạn thư",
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
    regSuccess: "Đăng ký thành công! Bạn có thể đăng nhập ngay."
  },
  en: {
    inbox: "Inbox",
    sent: "Sent",
    compose: "Compose",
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
    regSuccess: "Registered! You can log in now."
  }
};

const toAuthEmail = (mail: string) => `${mail.trim().toLowerCase()}.local`;
const toDisplayEmail = (authMail?: string) =>
  authMail ? authMail.replace(/\.local$/i, "") : "";

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [view, setView] = useState<"inbox" | "sent" | "compose" | "setting">("inbox");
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

  const switchView = (nextView: "inbox" | "sent" | "compose" | "setting") => {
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
              {view === "compose" ? (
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
