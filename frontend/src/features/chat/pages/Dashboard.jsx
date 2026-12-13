import { useAuth } from "../../auth/hook/useAuth";
import { useChat } from "../hook/useChat";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useSelector } from "react-redux";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Loading from "../../auth/components/Loading";
import { startListening, stopListening } from "../services/speechRecognition";
import Icon from "../components/Icon";
import { useNotice } from "../../notice/hook/useNotice";

const starterPrompts = [
  {
    icon: "lightbulb",
    title: "Help me brainstorm",
    prompt: "Help me brainstorm a few creative ideas for my next project.",
  },
  {
    icon: "code",
    title: "Write some code",
    prompt:
      "Help me write a simple function that makes a list of tasks easier to prioritize.",
  },
  {
    icon: "notice",
    title: "Today's latest news",
    prompt:
      "Give me a summary of today's latest news in the technology industry.",
  },
];

const Dashboard = () => {
  const {
    initializeSocketConnection,
    handleSendMessage,
    handleGetChats,
    handleOpenChat,
    handleNewChat,
    handleDeleteChat,
  } = useChat();
  const {
    handleUploadNotice,
    handleGetNotices,
    handleGetSummary,
    handleDeleteNotice,
  } = useNotice();

  const [activeChatId, setActiveChatId] = useState(null);
  const [activeNoticeId, setActiveNoticeId] = useState(null);
  const [sidebarSection, setSidebarSection] = useState("chats");
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [pendingReply, setPendingReply] = useState(null);
  const [openPopover, setOpenPopover] = useState(null);
  const [settings, setSettings] = useState({
    webSearch: true,
    soundEffects: false,
  });
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const endOfMessagesRef = useRef(null);
  const noticeFileInputRef = useRef(null);
  const noticeDialogRef = useRef(null);
  const [fileUpload, setFileUpload] = useState(null);
  const [noticeBuddyOpen, setNoticeBuddyOpen] = useState(false);
  const [noticeFile, setNoticeFile] = useState(null);
  const [noticeFileError, setNoticeFileError] = useState("");
  const [noticeDropActive, setNoticeDropActive] = useState(false);

  const [status, setStatus] = useState("");
  const speechBaseTextRef = useRef("");
  const speechTranscriptRef = useRef("");
  const shouldCommitSpeechRef = useRef(false);
  const audioLevelsRef = useRef(new Array(44).fill(0));
  const listeningBarsRef = useRef(null);
  const audioContextRef = useRef(null);
  const audioStreamRef = useRef(null);
  const audioFrameRef = useRef(null);
  const audioRequestRef = useRef(0);

  const updateListeningBars = (levels) => {
    Array.from(listeningBarsRef.current?.children || []).forEach(
      (bar, index) => {
        const amplitude = levels[index];
        const height = 3 + amplitude * 34;
        bar.setAttribute("y", `${20 - height / 2}`);
        bar.setAttribute("height", `${height}`);
        bar.setAttribute("opacity", `${0.55 + amplitude * 0.45}`);
      },
    );
  };

  const stopAudioVisualization = () => {
    audioRequestRef.current += 1;
    if (audioFrameRef.current !== null) {
      cancelAnimationFrame(audioFrameRef.current);
      audioFrameRef.current = null;
    }
    audioStreamRef.current?.getTracks().forEach((track) => track.stop());
    audioStreamRef.current = null;
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current
        .close()
        .catch((error) =>
          console.error("Failed to close microphone audio context.", error),
        );
    }
    audioContextRef.current = null;
    audioLevelsRef.current = new Array(44).fill(0);
    updateListeningBars(audioLevelsRef.current);
  };

  const startAudioVisualization = async () => {
    const requestId = audioRequestRef.current + 1;
    audioRequestRef.current = requestId;
    let audioContext;
    let audioStream;

    try {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContextClass();
      await audioContext.resume();

      audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requestId !== audioRequestRef.current) {
        audioStream.getTracks().forEach((track) => track.stop());
        await audioContext.close();
        return;
      }

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.75;
      audioContext.createMediaStreamSource(audioStream).connect(analyser);
      const audioSamples = new Uint8Array(analyser.frequencyBinCount);
      audioContextRef.current = audioContext;
      audioStreamRef.current = audioStream;

      const updateAudioBars = () => {
        if (requestId !== audioRequestRef.current) return;
        analyser.getByteFrequencyData(audioSamples);
        audioLevelsRef.current = audioLevelsRef.current.map(
          (previousSample, index) => {
            const sampleIndex = Math.floor(1 + (index * 44) / 44);
            const currentSample = audioSamples[sampleIndex] / 255;
            return previousSample * 0.25 + currentSample * 0.75;
          },
        );
        updateListeningBars(audioLevelsRef.current);
        audioFrameRef.current = requestAnimationFrame(updateAudioBars);
      };

      updateAudioBars();
    } catch (error) {
      audioStream?.getTracks().forEach((track) => track.stop());
      if (audioContext && audioContext.state !== "closed") {
        audioContext
          .close()
          .catch((closeError) =>
            console.error(
              "Failed to close microphone audio context.",
              closeError,
            ),
          );
      }
      if (requestId === audioRequestRef.current) {
        console.error(
          "Could not start microphone waveform visualization.",
          error,
        );
        audioRequestRef.current += 1;
        audioLevelsRef.current = new Array(44).fill(0);
        updateListeningBars(audioLevelsRef.current);
      }
    }
  };

  const handleChatFile = async (file) => {
    if (!file || pendingReply || isUploadingFile) return;

    setFileUpload({ chatId: activeChatId, file });
    await handleUploadNotice(file);
  };

  const handleStart = () => {
    stopAudioVisualization();
    speechBaseTextRef.current = message.trim();
    speechTranscriptRef.current = "";
    shouldCommitSpeechRef.current = false;
    startAudioVisualization();
    startListening(
      (transcript) => {
        speechTranscriptRef.current = transcript;
      },
      (error) => {
        stopAudioVisualization();
        setStatus(error);
      },
      () => {
        setStatus("Listening...");
      },
      () => {
        if (shouldCommitSpeechRef.current) {
          const transcript = speechTranscriptRef.current.trim();
          if (transcript) {
            setMessage(
              [speechBaseTextRef.current, transcript].filter(Boolean).join(" "),
            );
          }
          shouldCommitSpeechRef.current = false;
        }
        stopAudioVisualization();
        setStatus("Stopped");
      },
    );
  };

  const handleStop = () => {
    shouldCommitSpeechRef.current = true;
    stopListening();
  };

  const {
    chats = {},
    currentChatId,
    loading,
    error,
  } = useSelector((state) => state.chat);
  const chatList = Object.values(chats);


  const { user } = useSelector((state) => state.auth);
  const {
    notices: noticeUploadResponse,
    noticeSummary: noticeSummaryResponse,
    loading: noticeLoading,
    error: noticeError,
  } = useSelector((state) => state.notice);
  const noticeList = noticeUploadResponse.notices
    ? noticeUploadResponse.notices
    : [];

  const { handleLogout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    initializeSocketConnection();
    handleGetChats();
    handleGetNotices();
    return () => stopAudioVisualization();
  }, []);

  useEffect(() => {
    if (currentChatId && currentChatId !== activeChatId) {
      setActiveChatId(currentChatId);
    }
  }, [currentChatId, activeChatId]);

  const activeChat = activeChatId ? chats[activeChatId] : null;
  const activeMessages = activeChat?.messages || [];
  const selectedNotice =
    noticeSummaryResponse?.notice?._id === activeNoticeId
      ? noticeSummaryResponse.notice
      : null;
  const selectedNoticeFallback = noticeList.find(
    (notice) => notice._id === activeNoticeId,
  );
  const displayedNotice = selectedNotice || selectedNoticeFallback;
  const selectedNoticeSummary = selectedNotice?.summary;
  const selectedNoticeSummaryText =
    typeof selectedNoticeSummary === "string"
      ? selectedNoticeSummary
      : selectedNoticeSummary?.hinglish_output ||
        selectedNoticeSummary?.original_text;
  const noticeSummary = noticeUploadResponse?.notice?.summary;
  const noticeSummaryText =
    typeof noticeSummary === "string"
      ? noticeSummary
      : noticeSummary?.hinglish_output || noticeSummary?.original_text;
  const visibleFileUpload =
    fileUpload?.chatId === activeChatId
      ? {
          ...fileUpload,
          status: noticeLoading
            ? "uploading"
            : noticeError || !noticeSummaryText
              ? "error"
              : "complete",
          summaryText: noticeSummaryText,
          error:
            noticeError ||
            (!noticeSummaryText
              ? "The uploaded file did not return a summary."
              : null),
        }
      : null;
  const isUploadingFile = Boolean(fileUpload && noticeLoading);
  const isGenerating =
    Boolean(pendingReply) && pendingReply.chatId === activeChatId;
  const isWaitingForReply = Boolean(pendingReply);
  const filteredChats = chatList.filter((chat) =>
    (chat.title || "").toLowerCase().includes(search.toLowerCase()),
  );
  const filteredNotices = noticeList.filter((notice) => {
    const summary =
      typeof notice.summary === "string"
        ? notice.summary
        : [notice.summary?.hinglish_output, notice.summary?.original_text]
            .filter((text) => typeof text === "string")
            .join(" ");
    const searchableText = [notice.fileType, summary, notice.extractedText]
      .filter((text) => typeof text === "string")
      .join(" ")
      .toLowerCase();
    return searchableText.includes(search.toLowerCase());
  });

  const logoutHandler = async () => {
    await handleLogout();
    navigate("/");
  };

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeChatId, activeMessages, pendingReply]);

  const startNewChat = () => {
    handleNewChat();
    setActiveChatId(null);
    setActiveNoticeId(null);
    setPendingReply(null);
    setMessage("");
    setOpenPopover(null);
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = message.trim();
    if (!content || pendingReply || isUploadingFile) return;

    const chatToUse = activeChatId;
    setPendingReply({ chatId: chatToUse || "new-chat" });
    try {
      await handleSendMessage({ message: content, chatId: chatToUse });
      setMessage("");
    } finally {
      setPendingReply(null);
    }
  };

  const toggleSetting = (settingName) => {
    setSettings((currentSettings) => ({
      ...currentSettings,
      [settingName]: !currentSettings[settingName],
    }));
  };

  const handleNoticeFile = (file) => {
    setNoticeFileError("");
    if (!file) return;

    if (file.type !== "application/pdf" && !file.type.startsWith("image/")) {
      setNoticeFile(null);
      setNoticeFileError("Choose a PDF or image file.");
      return;
    }

    setNoticeFile(file);
  };

  const closeNoticeBuddy = () => {
    setNoticeBuddyOpen(false);
    setNoticeDropActive(false);
    setNoticeFileError("");
    setNoticeFile(null);
  };

  const handleSummarizeNotice = () => {
    if (!noticeFile || pendingReply || isUploadingFile) return;

    const file = noticeFile;
    closeNoticeBuddy();
    handleChatFile(file);
  };

  useEffect(() => {
    if (!noticeBuddyOpen) return undefined;

    const handleDialogKeyDown = (event) => {
      if (event.key === "Escape") {
        setNoticeBuddyOpen(false);
        setNoticeDropActive(false);
        setNoticeFileError("");
        setNoticeFile(null);
      }
    };

    document.addEventListener("keydown", handleDialogKeyDown);
    noticeDialogRef.current?.focus();
    return () => document.removeEventListener("keydown", handleDialogKeyDown);
  }, [noticeBuddyOpen]);

  return (
    <div className="flex h-screen min-h-[560px] overflow-hidden bg-[#0b0d11] text-slate-100 selection:bg-teal-300/30">
      <style>{`
        @property --composer-rotate {
          syntax: "<angle>";
          initial-value: 0deg;
          inherits: false;
        }
        @keyframes composer-border-rotate {
          from { --composer-rotate: 0deg; }
          to { --composer-rotate: 360deg; }
        }
        .composer-frame {
          border: 1.5px solid rgba(255, 255, 255, 0.09);
          animation: composer-border-rotate 2.5s linear infinite paused;
          transition: border-color 0.3s ease;
        }
        .composer-frame:focus-within:not(.composer-frame-generating) {
          border-color: rgba(94, 234, 212, 0.65);
          
        }
        .composer-frame-generating {
          border-color: rgba(94, 234, 212, 0.25);
          background:
            linear-gradient(#13161b, #13161b) padding-box,
            conic-gradient(
              from var(--composer-rotate),
              #13161b,
              #13161b,
              #123f3c,
              #36d8bf,
              #4565c8,
              #b27bde,
              #123f3c
            ) border-box;
          animation-play-state: running;
        }
        @keyframes speech-wave {
          from { transform: scaleY(0.22); opacity: 0.45; }
          to { transform: scaleY(1); opacity: 1; }
        }
        .listening-wave {
          height: 40px;
          filter: drop-shadow(0 0 5px rgba(45, 212, 191, 0.35));
        }
        .listening-wave-bar {
          transform-box: fill-box;
          transform-origin: center;
          animation: speech-wave 0.85s ease-in-out infinite alternate;
        }
        @media (prefers-reduced-motion: reduce) {
          .listening-wave-bar { animation: none; }
        }
      `}</style>

      <aside className="relative z-10 flex w-[280px] shrink-0 flex-col border-r border-white/[0.07] bg-[#101216] max-md:w-[76px]">
        <div className="flex h-[72px] items-center justify-between px-5 max-md:justify-center max-md:px-0">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl bg-teal-300 text-[#08110f]">
              <Icon name="sparkle" size={21} />
            </span>
            <span className="text-[17px] font-semibold tracking-tight max-md:hidden">
              Perplexity
            </span>
          </div>
        </div>

        <div className="px-3 max-md:px-2">
          <button
            type="button"
            onClick={startNewChat}
            className="flex h-10 w-full items-center cursor-pointer gap-2.5 rounded-xl border border-white/[0.09] bg-white/[0.035] px-3 text-base font-medium text-slate-200 transition hover:border-white/[0.16] hover:bg-white/[0.07] max-md:justify-center max-md:px-0"
          >
            <Icon name="plus" size={17} />
            <span className="max-md:hidden">New chat</span>
          </button>
          <label className="mt-3 flex h-10 items-center gap-2.5 rounded-xl px-3 text-base text-slate-400 transition focus-within:bg-white/[0.05] max-md:hidden">
            <Icon name="search" size={17} />
            <input
              aria-label={`Search ${sidebarSection}`}
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Search ${sidebarSection}`}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-600"
            />
            <span className="rounded border border-white/[0.08] px-1.5 py-0.5 text-xs text-slate-600">
              /
            </span>
          </label>
        </div>

        <div className="mt-7 flex-1 overflow-y-auto px-3 max-md:px-2">
          <div className="mb-2 px-2 text-[13px] font-medium uppercase tracking-[0.14em] text-slate-600 max-md:hidden">
            {sidebarSection === "chats" ? "Your chats" : "Your notices"}
          </div>
          <div className="mb-4 flex items-center gap-5 border-b border-white/[0.07] px-2">
            <button
              type="button"
              aria-pressed={sidebarSection === "chats"}
              onClick={() => setSidebarSection("chats")}
              className={`pb-2 text-sm transition max-md:mx-auto ${
                sidebarSection === "chats"
                  ? "text-teal-200 underline decoration-teal-200 decoration-2 underline-offset-8"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="max-md:hidden">Chats</span>
              <span className="md:hidden" aria-hidden="true">
                <Icon name="message" size={17} />
              </span>
              <span className="sr-only md:hidden">Chats</span>
            </button>
            <button
              type="button"
              aria-pressed={sidebarSection === "notices"}
              onClick={() => setSidebarSection("notices")}
              className={`pb-2 text-sm transition max-md:mx-auto ${
                sidebarSection === "notices"
                  ? "text-teal-200 underline decoration-teal-200 decoration-2 underline-offset-8"
                  : "text-slate-500 hover:text-slate-300"
              }`}
            >
              <span className="max-md:hidden">Notices</span>
              <span className="md:hidden" aria-hidden="true">
                <Icon name="notice" size={17} />
              </span>
              <span className="sr-only md:hidden">Notices</span>
            </button>
          </div>
          <div className="space-y-1">
            {sidebarSection === "chats" &&
              filteredChats.map((chat) => (
                <button
                  type="button"
                  key={chat.id}
                  onClick={() => {
                    setActiveChatId(chat.id);
                    setActiveNoticeId(null);
                    setOpenPopover(null);
                    handleOpenChat(chat.id, chats);
                  }}
                  title={chat.title}
                  className={`group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[15px] cursor-pointer transition max-md:justify-center max-md:px-0 ${
                    chat.id === activeChatId
                      ? "bg-white/[0.075] text-slate-100"
                      : "text-slate-400 hover:bg-white/[0.045] hover:text-slate-200"
                  }`}
                >
                  <Icon
                    name="message"
                    size={16}
                    className="shrink-0 text-slate-500"
                  />
                  <span className="min-w-0 flex-1 truncate max-md:hidden">
                    {chat.title}
                  </span>
                  <button
                    title="Delete chat"
                    onClick={() => {
                      handleDeleteChat(chat.id);
                    }}
                    disabled={loading}
                    className={`hidden shrink-0 ${loading?"disabled:cursor-not-allowed":""} text-xs text-slate-600 group-hover:inline max-md:hidden cursor-pointer hover:text-rose-300`}
                  >
                    <Icon name="delete" size={16} />
                  </button>
                </button>
              ))}
            {sidebarSection === "chats" && filteredChats.length === 0 && (
              <p className="px-2 py-3 text-sm text-slate-600 max-md:hidden">
                No conversations found
              </p>
            )}
            {sidebarSection === "notices" &&
              filteredNotices.map((notice) => {
                return (
                  <div
                    key={notice._id}
                    className={`group flex items-center rounded-xl transition ${
                      activeNoticeId === notice._id
                        ? "bg-white/[0.075]"
                        : "hover:bg-white/[0.045]"
                    }`}
                  >
                    <button
                      type="button"
                      title={notice.title}
                      onClick={() => {
                        setActiveChatId(null);
                        setOpenPopover(null);
                        setActiveNoticeId(notice._id);
                        handleGetSummary(notice._id);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left text-[15px] text-slate-400 transition max-md:justify-center max-md:px-0"
                    >
                      <Icon
                        name="notice"
                        size={16}
                        className="shrink-0 text-slate-500"
                      />
                      <span className="min-w-0 flex-1 truncate max-md:hidden">
                        {notice.title}
                      </span>
                    </button>
                    <button
                      type="button"
                      title="Delete notice"
                      aria-label={`Delete ${notice.title || "notice"}`}
                      onClick={async () => {
                        const deleted = await handleDeleteNotice(notice._id);
                        if (deleted && activeNoticeId === notice._id) {
                          setActiveNoticeId(null);
                        }
                      }}
                      className="mr-2 hidden shrink-0 cursor-pointer text-slate-600 hover:text-rose-300 group-hover:inline max-md:hidden"
                    >
                      <Icon name="delete" size={16} />
                    </button>
                  </div>
                );
              })}
            {sidebarSection === "notices" && filteredNotices.length === 0 && (
              <p className="px-2 py-3 text-sm text-slate-600 max-md:hidden">
                {noticeList.length === 0
                  ? "No notices yet"
                  : "No notices match your search"}
              </p>
            )}
          </div>
        </div>

        <div className="relative border-t border-white/[0.07] p-3 max-md:px-2">
          {openPopover === "settings" && (
            <div className="absolute bottom-[calc(100%+8px)] left-3 right-3 rounded-2xl border border-white/[0.1] bg-[#171a20] p-4 shadow-2xl max-md:left-[84px] max-md:right-2">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Settings</h2>
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={() => setOpenPopover(null)}
                  className="rounded-md p-1 text-slate-500 hover:bg-white/[0.07] hover:text-white cursor-pointer"
                >
                  <Icon name="close" size={15} />
                </button>
              </div>
              <div className="space-y-1">
                {[
                  {
                    key: "webSearch",
                    label: "Web search",
                    description: "Use the web for current answers",
                  },
                  {
                    key: "soundEffects",
                    label: "Sound effects",
                    description: "Play sounds for responses",
                  },
                ].map((setting) => (
                  <button
                    type="button"
                    key={setting.key}
                    onClick={() => toggleSetting(setting.key)}
                    className="flex w-full items-center justify-between gap-3 rounded-lg py-2 text-left"
                  >
                    <span>
                      <span className="block text-sm font-medium text-slate-200">
                        {setting.label}
                      </span>
                      <span className="mt-0.5 block text-xs text-slate-500">
                        {setting.description}
                      </span>
                    </span>
                    <span
                      className={`relative h-5 w-9 shrink-0 rounded-full transition-all duration-300 ${
                        settings[setting.key] ? "bg-teal-300" : "bg-slate-700"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 size-4 rounded-full bg-white transition-all duration-300 ${
                          settings[setting.key] ? "left-[18px]" : "left-0.5"
                        }`}
                      />
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-3 border-t border-white/[0.07] pt-3">
                <span className="text-xs uppercase tracking-wider text-slate-600">
                  Appearance
                </span>
                <div className="mt-2 flex items-center justify-between text-sm text-slate-300">
                  <span>Theme</span>
                  <span className="rounded-md bg-white/[0.07] px-2 py-1 text-slate-400">
                    Dark
                  </span>
                </div>
              </div>
            </div>
          )}

          {accountMenuOpen && (
            <div className="absolute bottom-[calc(100%+8px)] left-3 right-3 rounded-2xl border border-white/[0.1] bg-[#171a20] p-4 shadow-2xl max-md:left-[84px] max-md:right-2">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-gradient-to-br from-teal-200 to-cyan-500 text-base font-semibold text-[#08201d]">
                  {user?.username[0].toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-base font-medium text-slate-100">
                    {user?.username}
                  </p>
                  <p className="truncate text-sm text-slate-500">
                    {user?.email}
                  </p>
                </div>
              </div>
              <div className="mt-4 border-t border-white/[0.07] pt-3 text-sm text-slate-500">
                Personal account
                <span className="mt-1 block text-slate-400">Free plan</span>
              </div>
              <button
                onClick={logoutHandler}
                type="button"
                className="mt-4 flex h-10 w-full items-center gap-2 rounded-xl hover:bg-[#282d35] cursor-pointer px-3 text-left text-sm font-medium text-slate-300 transition-all "
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  className="size-4"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="m16 17 5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
                Log out
              </button>
            </div>
          )}

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-expanded={openPopover === "settings"}
              onClick={() => {
                setOpenPopover(openPopover === "settings" ? null : "settings");
                setAccountMenuOpen(false);
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-slate-400 transition cursor-pointer hover:bg-white/[0.05] hover:text-slate-200 max-md:justify-center max-md:px-0"
            >
              <Icon name="settings" size={17} />
              <span className="text-sm max-md:hidden">Settings</span>
            </button>
            <button
              type="button"
              aria-label="View account details"
              aria-expanded={accountMenuOpen}
              onClick={() => {
                setAccountMenuOpen(!accountMenuOpen);
                setOpenPopover(null);
              }}
              className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.05] text-slate-300 transition hover:border-teal-200/30 hover:text-teal-100"
            >
              <Icon name="user" size={17} />
            </button>
          </div>
          <div className="mt-1 flex items-center justify-between px-2.5 text-xs text-slate-600 max-md:hidden">
            <span>{user?.username}</span>
            <span>Free plan</span>
          </div>
        </div>
      </aside>

      <main className="relative flex min-w-0 flex-1 flex-col">
        <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-white/[0.06] px-7 max-sm:px-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.035] text-teal-200">
              <Icon name="sparkle" size={16} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-medium text-slate-200">
                {activeNoticeId
                  ? displayedNotice?.title || "Notice"
                  : activeChat?.title || "New conversation"}
              </p>
              <p className="text-[13px] text-slate-600">
                {activeNoticeId ? "Notice summary" : "AI chat"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setSettings((current) => ({
                ...current,
                webSearch: !current.webSearch,
              }))
            }
            className={`flex h-9 items-center cursor-pointer gap-2 rounded-full border px-3 text-sm transition ${
              settings.webSearch
                ? "border-teal-200/15 bg-teal-200/[0.07] text-teal-100"
                : "border-white/[0.08] text-slate-400 hover:bg-white/[0.04]"
            }`}
          >
            <Icon name="globe" size={15} />
            <span className="max-sm:hidden">
              {settings.webSearch ? "Web search on" : "Web search off"}
            </span>
            <Icon name="down" size={13} className="text-slate-500" />
          </button>
        </header>

        <section
          aria-label="Conversation"
          className="flex min-h-0 flex-1 flex-col overflow-y-auto"
        >
          <div className="mx-auto flex w-full max-w-[780px] flex-1 flex-col px-8 pb-8 pt-10 max-sm:px-4 max-sm:pt-7">
            {activeNoticeId ? (
              <div className="flex-1 space-y-8 pb-8">
                {noticeLoading && !selectedNotice ? (
                  <>
                    <span className="sr-only" role="status">
                      Loading notice
                    </span>
                    <article className="flex justify-end">
                      <div className="h-18 w-80 bg-amber-400 animate-pulse rounded-3xl rounded-br-lg bg-white/[0.08]" />
                    </article>
                    <article className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                        <Icon name="sparkle" size={16} />
                      </span>
                      <div className="flex items-center gap-2 pt-2 text-sm text-slate-500">
                        <span className="flex gap-1">
                          <span className="size-1 animate-pulse rounded-full bg-teal-200" />
                          <span className="size-1 animate-pulse rounded-full bg-teal-200 [animation-delay:150ms]" />
                          <span className="size-1 animate-pulse rounded-full bg-teal-200 [animation-delay:300ms]" />
                        </span>
                        Loading notice
                      </div>
                    </article>
                  </>
                ) : noticeError && !selectedNotice ? (
                  <article className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                      <Icon name="sparkle" size={16} />
                    </span>
                    <p role="alert" className="pt-1 text-sm text-rose-300">
                      {noticeError}
                    </p>
                  </article>
                ) : selectedNotice ? (
                  <>
                    <article className="flex justify-end">
                      {selectedNotice.fileUrl ? (
                        <a
                          href={selectedNotice.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Open ${selectedNotice.title || "uploaded notice"} in a new tab`}
                          className="flex w-80 max-w-[480px] items-center gap-4 rounded-3xl rounded-br-lg border border-white/[0.12] bg-[#1a1d23] px-4 py-3 text-left text-slate-100 transition hover:border-white/[0.2] hover:bg-[#20232a] max-sm:max-w-[92%]"
                        >
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                              selectedNotice.fileType === "pdf"
                                ? "text-rose-400"
                                : "text-teal-200"
                            }`}
                          >
                            <Icon
                              name={
                                selectedNotice.fileType === "pdf"
                                  ? "pdf"
                                  : selectedNotice.fileType === "image"
                                    ? "image"
                                    : "uploadFile"
                              }
                              size={24}
                            />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-base font-medium">
                              {selectedNotice.fileName || "Uploaded notice"}
                            </span>
                            <span className="mt-1 block text-sm text-slate-400">
                              {selectedNotice.fileType === "pdf"
                                ? "PDF"
                                : selectedNotice.fileType === "image"
                                  ? "Image"
                                  : "Open file"}
                            </span>
                          </span>
                        </a>
                      ) : (
                        <div className="flex w-full max-w-[480px] items-center gap-4 rounded-3xl rounded-br-lg border border-white/[0.08] bg-[#1a1d23] px-5 py-4 text-sm text-slate-400 max-sm:max-w-[92%]">
                          <Icon name="notice" size={20} />
                          Uploaded file unavailable
                        </div>
                      )}
                    </article>
                    <article className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                        <Icon name="sparkle" size={16} />
                      </span>
                      <div className="max-w-[680px] pt-1 text-base leading-7 text-slate-300 [&_a]:text-teal-200 [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-600 [&_blockquote]:pl-4 [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-900 [&_pre]:p-4 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6">
                        <p className="mb-2 text-sm font-medium text-slate-500">
                          Perplexity
                        </p>
                        {selectedNoticeSummaryText ? (
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {selectedNoticeSummaryText}
                          </ReactMarkdown>
                        ) : (
                          <p className="text-slate-500">
                            No summary is available for this notice.
                          </p>
                        )}
                      </div>
                    </article>
                  </>
                ) : (
                  <p role="alert" className="text-sm text-rose-300">
                    Notice details are unavailable.
                  </p>
                )}
              </div>
            ) : sidebarSection === "notices" ? (
              <div className="flex flex-1 flex-col items-center justify-center pb-8 text-center">
                <span className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-teal-200/[0.14] bg-teal-200/[0.07] text-teal-200">
                  <Icon name="notice" size={24} />
                </span>
                <h1 className="text-xl font-semibold text-slate-100">
                  {noticeList.length ? "Select a notice" : "No notices yet"}
                </h1>
                <p className="mt-2 max-w-sm text-sm leading-6 text-slate-500">
                  {noticeList.length
                    ? "Choose a notice from the sidebar to view its file and summary."
                    : "Upload a notice with NoticeBuddy to see its file and summary here."}
                </p>
              </div>
            ) : activeMessages.length === 0 && !visibleFileUpload ? (
              <div className="flex flex-1 flex-col justify-center pb-8">
                <div className="mb-6 flex size-12 items-center justify-center rounded-2xl border border-teal-200/[0.14] bg-teal-200/[0.07] text-teal-200">
                  <Icon name="sparkle" size={24} />
                </div>
                <p className="mb-2 text-base font-medium text-teal-200">
                  Your AI workspace
                </p>
                <h1 className="max-w-xl text-5xl font-semibold leading-tight tracking-tight text-slate-100 max-sm:text-4xl">
                  What would you like to explore?
                </h1>
                <p className="mt-3 max-w-lg text-base leading-7 text-slate-500">
                  Ask a question, explore an idea, or understand an official
                  notice with NoticeBuddy.
                </p>
                <div className="mt-8 grid max-w-2xl grid-cols-3 gap-3 max-sm:grid-cols-1">
                  {starterPrompts.map((starter) => (
                    <button
                      type="button"
                      key={starter.title}
                      onClick={() => setMessage(starter.prompt)}
                      className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 text-left transition hover:border-teal-200/20 hover:bg-white/[0.045] cursor-pointer"
                    >
                      <Icon
                        name={starter.icon}
                        size={18}
                        className="mb-5 text-slate-500 transition group-hover:text-teal-200"
                      />
                      <span className="block text-sm font-medium text-slate-300">
                        {starter.title}
                      </span>
                      <span className="mt-1 block text-[13px] text-slate-600">
                        Click to get started
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex-1 space-y-8 pb-8">
                {activeMessages.map((chatMessage, index) => (
                  <article
                    key={`${activeChatId}-${index}`}
                    className={
                      chatMessage.role === "user"
                        ? "flex justify-end"
                        : "flex items-start gap-3"
                    }
                  >
                    {chatMessage.role === "ai" && (
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                        <Icon name="sparkle" size={16} />
                      </span>
                    )}
                    {chatMessage.role === "user" ? (
                      <div className="max-w-[82%] rounded-3xl rounded-br-lg border border-white/[0.08] bg-[#1a1d23] px-5 py-3.5 text-base leading-7 text-slate-100 max-sm:max-w-[92%]">
                        {chatMessage.content}
                      </div>
                    ) : (
                      <div className="max-w-[680px] pt-1 text-base leading-7 text-slate-300 [&_a]:text-teal-200 [&_a]:underline [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:border-slate-600 [&_blockquote]:pl-4 [&_code]:rounded [&_code]:bg-white/10 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_h1]:mb-3 [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:font-semibold [&_li]:my-1 [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-slate-900 [&_pre]:p-4 [&_th]:border [&_th]:border-white/10 [&_th]:bg-white/[0.04] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:font-semibold [&_th]:text-slate-100 [&_td]:border [&_td]:border-white/10 [&_td]:px-3 [&_td]:py-2 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:pl-6">
                        <p className="mb-2 text-sm font-medium text-slate-500">
                          Perplexity
                        </p>
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            table: ({ children }) => (
                              <div className="my-4 overflow-x-auto">
                                <table className="w-full border-collapse text-left text-sm">
                                  {children}
                                </table>
                              </div>
                            ),
                          }}
                        >
                          {chatMessage.content}
                        </ReactMarkdown>
                      </div>
                    )}
                  </article>
                ))}
                {visibleFileUpload && (
                  <>
                    <article
                      className="flex justify-end"
                      aria-label={`File attachment: ${visibleFileUpload.file.name}`}
                    >
                      <div className="max-w-[82%] min-w-[240px] rounded-3xl rounded-br-lg border border-white/[0.08] bg-[#1a1d23] px-5 py-4 max-sm:max-w-[92%]">
                        <div className="flex items-center gap-3">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-teal-200/[0.08] text-teal-200">
                            <Icon name="uploadFile" size={19} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-200">
                              {visibleFileUpload.file.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              {visibleFileUpload.status === "uploading"
                                ? "Uploading file..."
                                : visibleFileUpload.status === "error"
                                  ? "Upload failed"
                                  : "File uploaded"}
                            </p>
                          </div>
                        </div>
                        {visibleFileUpload.status === "uploading" && (
                          <div
                            className="mt-4 space-y-2"
                            aria-label="File upload in progress"
                          >
                            <div className="h-2 w-full animate-pulse rounded-full bg-white/[0.1]" />
                            <div className="h-2 w-2/3 animate-pulse rounded-full bg-white/[0.07]" />
                          </div>
                        )}
                      </div>
                    </article>
                    <article className="flex items-start gap-3">
                      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                        <Icon name="sparkle" size={16} />
                      </span>
                      {visibleFileUpload.status === "uploading" ? (
                        <div
                          role="status"
                          className="flex items-center gap-2 pt-2 text-sm text-slate-400"
                        >
                          <span>Generating Summary...</span>
                          <span className="flex gap-1" aria-hidden="true">
                            <span className="size-1 animate-bounce rounded-full bg-teal-200" />
                            <span className="size-1 animate-bounce rounded-full bg-teal-200 [animation-delay:150ms]" />
                            <span className="size-1 animate-bounce rounded-full bg-teal-200 [animation-delay:300ms]" />
                          </span>
                        </div>
                      ) : visibleFileUpload.status === "error" ? (
                        <p role="alert" className="pt-1 text-sm text-rose-300">
                          {visibleFileUpload.error}
                        </p>
                      ) : (
                        <div className="max-w-[680px] pt-1 text-base leading-7 text-slate-300">
                          <p className="mb-2 text-sm font-medium text-slate-500">
                            Perplexity
                          </p>
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {visibleFileUpload.summaryText}
                          </ReactMarkdown>
                        </div>
                      )}
                    </article>
                  </>
                )}
                {isGenerating && (
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl border border-teal-200/[0.12] bg-teal-200/[0.06] text-teal-200">
                      <Icon name="sparkle" size={16} />
                    </span>
                    <div className="flex items-center gap-2 pt-2 text-sm text-slate-500">
                      <span className="flex gap-1">
                        <span className="size-1 animate-pulse rounded-full bg-teal-200" />
                        <span className="size-1 animate-pulse rounded-full bg-teal-200 [animation-delay:150ms]" />
                        <span className="size-1 animate-pulse rounded-full bg-teal-200 [animation-delay:300ms]" />
                      </span>
                      Thinking
                    </div>
                  </div>
                )}
                <div ref={endOfMessagesRef} />
              </div>
            )}
            {activeMessages.length === 0 && <div ref={endOfMessagesRef} />}
          </div>
        </section>

        {!activeNoticeId && (
          <div className="shrink-0 px-8 pb-5 pt-2 max-sm:px-4">
            <div className="mx-auto max-w-[780px]">
              <form
                onSubmit={sendMessage}
                className={`composer-frame transition-all duration-300 relative rounded-[26px] ${
                  isWaitingForReply ? "composer-frame-generating" : ""
                }`}
              >
                <div className="relative rounded-[25px] bg-[#13161b] shadow-[0_12px_60px_-28px_rgba(0,0,0,0.9)]">
                  <div className="relative">
                    <textarea
                      aria-label="Message the AI"
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          event.currentTarget.form?.requestSubmit();
                        }
                      }}
                      placeholder={
                        status === "Listening..." ? "" : "Ask anything..."
                      }
                      rows={2}
                      className={`block max-h-4 min-h-[68px] w-full resize-none bg-transparent px-5 pb-2 pt-4 no-scrollbar text-base leading-7 outline-none placeholder:text-slate-600 ${
                        status === "Listening..."
                          ? "max-h-none min-h-[88px] text-transparent caret-transparent"
                          : "text-slate-100"
                      }`}
                    />
                    {status === "Listening..." && (
                      <svg
                        aria-label="Listening"
                        role="img"
                        className={`listening-wave pointer-events-none absolute left-5 right-5 "top-4" w-[calc(100%-2.5rem)] text-teal-200`}
                        viewBox="0 0 1000 40"
                        preserveAspectRatio="none"
                      >
                        <g ref={listeningBarsRef}>
                          {Array.from({ length: 44 }, (_, index) => (
                            <rect
                              key={index}
                              className="listening-wave-bar"
                              x={8 + index * 22.4}
                              y="18.5"
                              width="3.5"
                              height="3"
                              rx="1.75"
                              fill="currentColor"
                              style={{ animationDelay: `${index * -0.035}s` }}
                            />
                          ))}
                        </g>
                      </svg>
                    )}
                  </div>
                  <div className="flex items-center justify-between px-3 pb-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="Upload an official notice with NoticeBuddy"
                        onClick={() => {
                          setNoticeFile(null);
                          setNoticeFileError("");
                          setNoticeBuddyOpen(true);
                        }}
                        className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-teal-200/[0.07] px-2 text-[13px] font-medium text-teal-100 transition hover:bg-teal-200/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200"
                      >
                        <Icon name="notice" size={15} />
                        NoticeBuddy
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((current) => ({
                            ...current,
                            webSearch: !current.webSearch,
                          }))
                        }
                        className={`flex h-8 items-center cursor-pointer gap-1.5 rounded-lg px-2 text-[13px] transition ${
                          settings.webSearch
                            ? "bg-teal-200/[0.07] text-teal-100"
                            : "text-slate-500 hover:bg-white/[0.05] hover:text-slate-300"
                        }`}
                      >
                        <Icon name="globe" size={14} />
                        Search
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-600 max-sm:hidden">
                        AI can make mistakes
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          status === "Listening..."
                            ? handleStop()
                            : handleStart()
                        }
                        title={status === "Listening..." ? "Stop" : "Dictate"}
                        aria-label="Voice input"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-700"
                      >
                        {status === "Listening..." ? (
                          <Icon
                            name="stop"
                            size={20}
                            className="hover:text-teal-200"
                          />
                        ) : (
                          <Icon
                            name="mic"
                            size={20}
                            className="hover:text-teal-200"
                          />
                        )}
                      </button>
                      <button
                        type="submit"
                        disabled={
                          !message.trim() ||
                          Boolean(pendingReply) ||
                          isUploadingFile
                        }
                        aria-label="Send message"
                        className="flex size-9 items-center cursor-pointer justify-center rounded-xl bg-teal-200 text-[#071411] transition hover:bg-teal-100 disabled:cursor-not-allowed disabled:bg-white/[0.08] disabled:text-slate-600"
                      >
                        <Icon name="send" size={17} />
                      </button>
                    </div>
                  </div>
                </div>
              </form>
              <p className="mt-3 text-center text-xs text-slate-600">
                Perplexity may display inaccurate info, so please double-check
                important details.
              </p>
            </div>
          </div>
        )}
      </main>
      {noticeBuddyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeNoticeBuddy}
        >
          <section
            ref={noticeDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="notice-dialog-title"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-[720px] rounded-3xl border border-white/[0.1] bg-[#101216] p-6 shadow-2xl outline-none max-sm:p-4"
          >
            <header className="mb-5 flex items-center gap-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-teal-200/[0.08] text-teal-200">
                <Icon name="notice" size={23} />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="notice-dialog-title"
                  className="text-xl font-semibold text-slate-100"
                >
                  Understand your notice
                </h2>
                <p className="mt-1 text-sm text-slate-400">
                  Your personal notice assistant
                </p>
              </div>
              <button
                type="button"
                aria-label="Close NoticeBuddy"
                onClick={closeNoticeBuddy}
                className="flex size-9 cursor-pointer shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.06] hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200"
              >
                <Icon name="close" size={18} />
              </button>
            </header>

            <input
              ref={noticeFileInputRef}
              type="file"
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(event) => {
                handleNoticeFile(event.target.files?.[0]);
                event.target.value = "";
              }}
            />
            <div
              onDragEnter={(event) => {
                event.preventDefault();
                setNoticeDropActive(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setNoticeDropActive(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setNoticeDropActive(false);
                }
              }}
              onDrop={(event) => {
                event.preventDefault();
                setNoticeDropActive(false);
                handleNoticeFile(event.dataTransfer.files?.[0]);
              }}
              className={`flex min-h-[280px] flex-col items-center justify-center rounded-2xl border px-5 py-8 text-center transition-colors max-sm:min-h-[240px] ${
                noticeDropActive
                  ? "border-teal-200/60 bg-teal-200/[0.07]"
                  : "border-white/[0.1] bg-[#0b0d11]"
              }`}
            >
              <span className="mb-5 flex size-14 items-center justify-center rounded-xl bg-white/[0.045] text-teal-200">
                <Icon name="uploadFile" size={32} />
              </span>
              <h3 className="text-xl font-semibold text-slate-100">
                {noticeFile
                  ? "Notice ready to review"
                  : "Drop your notice here"}
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                {noticeFile
                  ? noticeFile.name
                  : "PDF, scanned document or image"}
              </p>
              {noticeFileError && (
                <p role="alert" className="mt-2 text-sm text-rose-300">
                  {noticeFileError}
                </p>
              )}
              <button
                type="button"
                disabled={Boolean(
                  noticeFile && (pendingReply || isUploadingFile),
                )}
                onClick={() =>
                  noticeFile
                    ? handleSummarizeNotice()
                    : noticeFileInputRef.current?.click()
                }
                className="mt-5 min-h-12 w-full max-w-[560px] rounded-full bg-teal-200 px-5 py-3 text-base font-semibold text-[#071411] transition hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 cursor-pointer focus-visible:outline-teal-200 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {noticeFile ? "Summarize notice" : "Choose file"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
