import { useEffect, useState } from "react";
import { supabase } from "./supabaseClient";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Settings, LogOut, Search, Plus, Globe, Inbox,
  Heart, Sparkles, Languages, Mail, Menu, X, User, Lock,
  ArrowLeft, Reply, CheckCircle2
} from "lucide-react";
import "./App.css";

const TRANSLATIONS: Record<string, Record<string, string>> = {
  vi: {
    inbox: "Hộp thư đến",
    sent: "Đã gửi",
    compose: "Soạn thư",
    setting: "Cài đặt",
    logout: "Đăng xuất",
    search: "Tìm kiếm thư...",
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
    empty: "Chưa có thư nào ở đây",
    selectMail: "Chọn một thư để đọc nội dung",
    back: "Quay lại",
    reply: "Trả lời",
    lang: "Ngôn ngữ hiển thị",
    errDomain: "Email phải kết thúc bằng @cuchimail (không có .com)",
    regSuccess: "Đăng ký thành công! Bạn có thể đăng nhập ngay."
  },
  en: {
    inbox: "Inbox",
    sent: "Sent",
    compose: "Compose",
    setting: "Settings",
    logout: "Logout",
    search: "Search mail...",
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
    empty: "No messages here yet",
    selectMail: "Select a message to read",
    back: "Back",
    reply: "Reply",
    lang: "Display Language",
    errDomain: "Email must end with @cuchimail (no .com)",
    regSuccess: "Registered successfully! You can log in now."
  }
};

// Chuyển đổi giữa email hiển thị (@cuchimail) và email hợp lệ cho Supabase Auth (@cuchimail.local)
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

  const changeLang = (newLang: string) => {
    setLang(newLang);
    localStorage.setItem("cuchi_lang", newLang);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUserEmail) return;
    const fetchMails = async () => {
      const { data } = await supabase
        .from("emails")
        .select("*")
        .or(`sender_email.eq.${currentUserEmail},recipient_email.eq.${currentUserEmail}`)
        .order("created_at", { ascending: false });
      setMails(data || []);
    };
    fetchMails();

    const sub = supabase
      .channel("cuchimail_realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "emails" }, fetchMails)
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
  }, [currentUserEmail]);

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

  return (
    <div className="cuchi-layout">
      {/* NÚT MENU MOBILE */}
      <button
        className="mobile-menu-btn"
        aria-label="Menu"
        onClick={() => setIsMenuOpen(!isMenuOpen)}
      >
        {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* LỚP NỀN MỜ KHI MỞ MENU TRÊN MOBILE */}
      {isMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setIsMenuOpen(false)} />
      )}

      {/* SIDEBAR */}
      <aside className={`cuchi-sidebar ${isMenuOpen ? "open" : ""}`}>
        <div className="brand">
          <div className="logo-icon-bg">
            <Mail size={22} color="#fff" />
          </div>
          <h2>CuchiMail</h2>
        </div>

        <nav className="cuchi-nav">
          <NavItem
            icon={<Inbox size={20} />}
            label={t.inbox}
            active={view === "inbox"}
            count={mails.filter((m) => m.recipient_email === currentUserEmail).length}
            onClick={() => switchView("inbox")}
          />
          <NavItem
            icon={<Send size={20} />}
            label={t.sent}
            active={view === "sent"}
            onClick={() => switchView("sent")}
          />
          <NavItem
            icon={<Plus size={20} />}
            label={t.compose}
            active={view === "compose"}
            onClick={() => switchView("compose")}
          />
          <NavItem
            icon={<Settings size={20} />}
            label={t.setting}
            active={view === "setting"}
            onClick={() => switchView("setting")}
          />
        </nav>

        <div className="user-info-sidebar">
          <p title={currentUserEmail}>{currentUserEmail}</p>
          <button className="btn-logout" onClick={() => supabase.auth.signOut()}>
            <LogOut size={16} /> {t.logout}
          </button>
        </div>
      </aside>

      {/* NỀN XANH MINT & NỘI DUNG */}
      <main className="cuchi-main">
        <header className="cuchi-header">
          <div className="search-container">
            <Search size={18} className="search-icon" />
            <input
              placeholder={t.search}
              onChange={(e) => setSearchTerm(e.target.value)}
              value={searchTerm}
            />
            {searchTerm && (
              <button className="clear-search" onClick={() => setSearchTerm("")}>
                <X size={16} />
              </button>
            )}
          </div>
        </header>

        <section className="view-container">
          <AnimatePresence mode="wait">
            <motion.div
              key={view}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.2 }}
              className="view-content"
            >
              {view === "compose" ? (
                <ComposeView
                  t={t}
                  user={currentUserEmail}
                  initialData={replyTarget}
                  onDone={() => switchView("inbox")}
                />
              ) : view === "setting" ? (
                <SettingsView t={t} lang={lang} setLang={changeLang} user={currentUserEmail} />
              ) : (
                <MailWorkspace
                  t={t}
                  mails={mails}
                  view={view}
                  user={currentUserEmail}
                  search={searchTerm}
                  selectedMail={selectedMail}
                  onSelectMail={setSelectedMail}
                  onReply={handleReply}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </section>
      </main>
    </div>
  );
}

/* ================= COMPONENT ĐĂNG NHẬP / ĐĂNG KÝ ================= */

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
    <div className="auth-wrapper">
      <div className="aurora-effect"></div>
      <motion.div
        initial={{ scale: 0.94, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="auth-card glass"
      >
        <div className="auth-header">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
            className="logo-icon-auth"
          >
            <Sparkles size={32} color="#10b981" />
          </motion.div>
          <h2>{isRegister ? t.register : t.login}</h2>
          <p>{t.authSub}</p>
        </div>

        <form onSubmit={handleAuth} className="auth-form">
          <div className="input-box">
            <User size={18} />
            <input
              type="text"
              placeholder="username@cuchimail"
              value={email}
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="input-box">
            <Lock size={18} />
            <input
              type="password"
              placeholder="Password (min 6 chars)"
              value={password}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {message && (
            <div className={`auth-alert ${message.type}`}>
              {message.type === "success" && <CheckCircle2 size={16} />}
              <span>{message.text}</span>
            </div>
          )}

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={loading}
            className="btn-auth-submit"
          >
            {loading ? "..." : isRegister ? t.register : t.login}
          </motion.button>
        </form>

        <p className="auth-toggle-text">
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

        <div className="auth-lang-switcher">
          <Globe size={14} />
          <span onClick={() => setLang("vi")} className={lang === "vi" ? "active" : ""}>
            VI
          </span>
          <span onClick={() => setLang("en")} className={lang === "en" ? "active" : ""}>
            EN
          </span>
        </div>
      </motion.div>
    </div>
  );
}

/* ================= CÁC COMPONENT CHỨC NĂNG ================= */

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
      subject: sub.trim() || "(Không có tiêu đề)",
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
    <form className="compose-clean" onSubmit={handleSend}>
      <div className="compose-header">
        <Sparkles size={20} color="#10b981" />
        <h3>{t.compose}</h3>
      </div>
      <div className="input-group">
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
        rows={9}
        value={body}
        required
        onChange={(e) => setBody(e.target.value)}
      />
      <button type="submit" disabled={sending} className="btn-send-main">
        <Send size={18} /> {sending ? t.sending : t.send}
      </button>
    </form>
  );
}

function NavItem({ icon, label, active, count, onClick }: any) {
  return (
    <div className={`cuchi-nav-item ${active ? "active" : ""}`} onClick={onClick}>
      <span className="nav-icon">{icon}</span>
      <span className="nav-label">{label}</span>
      {count > 0 && <span className="nav-badge">{count}</span>}
    </div>
  );
}

function MailWorkspace({ t, mails, view, user, search, selectedMail, onSelectMail, onReply }: any) {
  const list = mails.filter((m: any) => {
    const isTarget = view === "sent" ? m.sender_email === user : m.recipient_email === user;
    const q = search.toLowerCase();
    const matchText =
      (m.subject || "").toLowerCase().includes(q) ||
      (m.body || "").toLowerCase().includes(q) ||
      (m.sender_email || "").toLowerCase().includes(q);
    return isTarget && matchText;
  });

  return (
    <div className={`mail-workspace ${selectedMail ? "has-selection" : ""}`}>
      {/* CỘT DANH SÁCH THƯ */}
      <div className="mail-list-clean">
        {list.length > 0 ? (
          list.map((m: any) => {
            const partner = view === "sent" ? m.recipient_email : m.sender_email;
            return (
              <div
                key={m.id}
                className={`mail-item-clean ${selectedMail?.id === m.id ? "selected" : ""}`}
                onClick={() => onSelectMail(m)}
              >
                <div className="mail-avatar">{partner[0]?.toUpperCase()}</div>
                <div className="mail-info">
                  <div className="mail-top-row">
                    <strong>{partner}</strong>
                    <span className="mail-time">
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
                  <div className="mail-subj">{m.subject}</div>
                  <p>{m.body}</p>
                </div>
              </div>
            );
          })
        ) : (
          <div className="empty-box">
            {t.empty} <Heart size={16} color="#10b981" />
          </div>
        )}
      </div>

      {/* CỘT ĐỌC CHI TIẾT THƯ (TỰ FULL MÀN HÌNH TRÊN MOBILE KHI CHỌN THƯ) */}
      <div className="mail-reader-pane">
        {selectedMail ? (
          <div className="reader-content">
            <div className="reader-toolbar">
              <button className="btn-back-mobile" onClick={() => onSelectMail(null)}>
                <ArrowLeft size={18} /> {t.back}
              </button>
              {view === "inbox" && (
                <button className="btn-reply" onClick={() => onReply(selectedMail)}>
                  <Reply size={16} /> {t.reply}
                </button>
              )}
            </div>

            <h2 className="reader-subject">{selectedMail.subject}</h2>
            <div className="reader-meta">
              <div className="mail-avatar large">
                {selectedMail.sender_email[0]?.toUpperCase()}
              </div>
              <div>
                <strong>{selectedMail.sender_email}</strong>
                <p>
                  → {selectedMail.recipient_email} •{" "}
                  {new Date(selectedMail.created_at).toLocaleString()}
                </p>
              </div>
            </div>

            <div className="reader-body">{selectedMail.body}</div>
          </div>
        ) : (
          <div className="empty-box desktop-only">
            <Mail size={24} /> <span>{t.selectMail}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsView({ t, lang, setLang, user }: any) {
  return (
    <div className="setting-page">
      <h2>
        <Languages size={26} color="#10b981" /> {t.setting}
      </h2>
      <div className="setting-card">
        <div>
          <p>{t.lang}</p>
          <small>{user}</small>
        </div>
        <div className="lang-btns">
          <button onClick={() => setLang("vi")} className={lang === "vi" ? "active" : ""}>
            Tiếng Việt
          </button>
          <button onClick={() => setLang("en")} className={lang === "en" ? "active" : ""}>
            English
          </button>
        </div>
      </div>
    </div>
  );
}
