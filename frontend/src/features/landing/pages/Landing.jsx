import { useSelector } from "react-redux";
import { Link, Navigate } from "react-router";

const LandingIcon = ({ name, size = 20, className = "" }) => {
  const icons = {
    sparkle: (
      <>
        <path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" />
        <path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" />
      </>
    ),
    chat: (
      <>
        <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H6l-3 2v-6a7.5 7.5 0 1 1 17-3.5Z" />
        <path d="M8 11h8m-8-3h5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4 4" />
      </>
    ),
    notice: (
      <>
        <rect x="5" y="4" width="14" height="16" rx="3" />
        <path d="M9 9h6m-6 4h4" />
      </>
    ),
    arrow: (
      <>
        <path d="M5 12h14" />
        <path d="m13 6 6 6-6 6" />
      </>
    ),
    send: (
      <>
        <path d="m21 3-7.2 18-3.7-7.1L3 10.2 21 3Z" />
        <path d="M10.1 13.9 15 9" />
      </>
    ),
  };

  return (
    <svg
      aria-hidden="true"
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name] || icons.sparkle}
    </svg>
  );
};

const Landing = () => {
  const { user } = useSelector((state) => state.auth);

  if (user) {
    return <Navigate to={"/dashboard"} replace />;
  }

  return (
    <main className="min-h-screen overflow-hidden bg-[#0b0d11] text-slate-100 selection:bg-teal-300/30">
      <header className="border-b border-white/[0.06]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <a href="#home" className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-teal-200 text-[#08110f]">
              <LandingIcon name="sparkle" size={19} />
            </span>
            <span className="text-lg font-semibold tracking-tight">
              Perplexity
            </span>
          </a>

          <nav className="hidden items-center gap-9 text-sm text-slate-400 sm:flex">
            <a className="text-teal-200" href="#home">
              Home
            </a>
            <a className="transition hover:text-slate-100" href="#features">
              Features
            </a>
            <a className="transition hover:text-slate-100" href="#about">
              About
            </a>
          </nav>

          <Link
            to="/register"
            className="rounded-xl bg-teal-200 px-4 py-2.5 text-sm font-semibold text-[#071411] transition hover:bg-teal-100"
          >
            Get started
          </Link>
        </div>
      </header>

      <section
        id="home"
        className="relative mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 md:min-h-[440px] md:grid-cols-2 md:py-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-36 top-8 size-96 rounded-full bg-teal-300/[0.06] blur-[100px]"
        />
        <div className="relative z-10">
          <p className="mb-4 text-sm font-semibold tracking-wide text-teal-200">
            Your AI assistant
          </p>
          <h1 className="max-w-xl text-5xl font-semibold leading-[1.08] tracking-[-0.04em] sm:text-6xl">
            Chat, search,
            <br />
            stay updated
            <br />
            <span className="bg-gradient-to-r from-teal-200 to-cyan-300 bg-clip-text text-transparent">
              with NoticeBuddy.
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base leading-7 text-slate-400">
            Get answers, search the web, and understand important notices—all in
            one place.
          </p>
          <Link
            to="/login"
            className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-full bg-teal-200 px-6 py-3 text-sm font-semibold text-[#071411] transition hover:bg-teal-100"
          >
            Start now
            <LandingIcon name="arrow" size={16} />
          </Link>
        </div>

        <div className="relative mx-auto w-full max-w-[470px]">
          <div className="absolute -inset-5 rounded-[2rem] bg-teal-300/[0.06] blur-2xl" />
          <div className="relative rounded-3xl border border-white/[0.09] bg-[#11151b] p-5 shadow-2xl sm:p-6">
            <div className="mb-4 rounded-xl border border-white/[0.07] bg-[#0b0d11] px-4 py-3 text-sm text-slate-500">
              How can I help you today?
            </div>
            <div className="space-y-2.5">
              {[
                {
                  icon: "chat",
                  label: "Normal Chat",
                  color: "text-teal-200",
                },
                {
                  icon: "search",
                  label: "Web Search",
                  color: "text-cyan-200",
                },
                {
                  icon: "notice",
                  label: "NoticeBuddy",
                  color: "text-teal-200",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-3"
                >
                  <span
                    className={`flex size-9 items-center justify-center rounded-lg bg-white/[0.05] ${item.color}`}
                  >
                    <LandingIcon name={item.icon} size={18} />
                  </span>
                  <span className="flex-1 text-sm font-medium text-slate-200">
                    {item.label}
                  </span>
                  <LandingIcon
                    name="arrow"
                    size={16}
                    className="text-slate-500"
                  />
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#0b0d11] py-2 pl-4 pr-2">
              <span className="text-sm text-slate-600">
                Type your message...
              </span>
              <span className="flex size-8 items-center justify-center rounded-lg bg-teal-200 text-[#071411]">
                <LandingIcon name="send" size={15} />
              </span>
            </div>
          </div>
        </div>
      </section>

      <section
        id="features"
        className="border-t border-white/[0.06] bg-white/[0.015] px-6 py-14 sm:py-16"
      >
        <div className="mx-auto max-w-5xl">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-200">
              Our features
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Everything you need, in one place
            </h2>
            <p className="mt-3 text-sm text-slate-400">
              Simple tools to make your day easier.
            </p>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: "chat",
                title: "Normal Chat",
                description:
                  "Ask anything and get helpful responses from your AI assistant.",
                iconStyle: "bg-teal-200/[0.09] text-teal-200",
              },
              {
                icon: "search",
                title: "Web Search",
                description:
                  "Search the web for current information while exploring a question.",
                iconStyle: "bg-cyan-200/[0.09] text-cyan-200",
              },
              {
                icon: "notice",
                title: "NoticeBuddy",
                description:
                  "Make college, government, and exam notices easier to understand.",
                iconStyle: "bg-teal-200/[0.09] text-teal-200",
              },
            ].map((feature) => (
              <article
                key={feature.title}
                className="rounded-2xl border border-white/[0.08] bg-[#11151b] p-5"
              >
                <span
                  className={`flex size-11 items-center justify-center rounded-xl ${feature.iconStyle}`}
                >
                  <LandingIcon name={feature.icon} size={21} />
                </span>
                <h3 className="mt-4 font-semibold text-slate-200">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {feature.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <footer
        id="about"
        className="mx-auto max-w-6xl px-6 py-5 text-center text-xs text-slate-600"
      >
        Perplexity · AI chat, web search, and NoticeBuddy
      </footer>
    </main>
  );
};

export default Landing;
