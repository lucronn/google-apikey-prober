import { useState, useRef, useMemo, useEffect } from "react";
import * as LucideIcons from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import SERVICES from "./probes.json";
import ApiExplorer from "./components/ApiExplorer";

const {
  Key,
  Unlock,
  Lock,
  ShieldAlert,
  Loader2,
  Search,
  AlertCircle,
  FileJson,
  Server,
  HardDrive,
} = LucideIcons;

export default function App() {
  const [inputData, setInputData] = useState("");
  const [status, setStatus] = useState<"idle" | "probing" | "done">("idle");
  const [results, setResults] = useState<
    Record<string, { state: string; msg: string; raw?: any }>
  >({});
  const [globalError, setGlobalError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [accessToken, setAccessToken] = useState("");
  const [selectedService, setSelectedService] = useState<any>(null);

  const parsedConfig = useMemo(() => {
    if (!inputData.trim()) return null;
    try {
      const j = JSON.parse(inputData);
      if (j.project_info || j.client) {
        const keys = new Set<string>();
        const ocl = new Set<string>();
        j.client?.forEach((c: any) => {
          c.api_key?.forEach((k: any) => {
            if (k.current_key) keys.add(k.current_key);
          });
          c.oauth_client?.forEach((o: any) => {
            if (o.client_id) ocl.add(o.client_id);
          });
        });
        return {
          type: "json",
          projectId: j.project_info?.project_id,
          projectNumber: j.project_info?.project_number,
          firebaseUrl: j.project_info?.firebase_url,
          storageBucket: j.project_info?.storage_bucket,
          apiKeys: Array.from(keys),
          oauthClients: Array.from(ocl),
        };
      }
    } catch (e) {}
    return { type: "text", apiKeys: [inputData.trim()], oauthClients: [] };
  }, [inputData]);

  const allTasks = useMemo(() => {
    let tasks: any[] = [...SERVICES];
    if (parsedConfig?.type === "json" && parsedConfig) {
      if (parsedConfig.firebaseUrl) {
        tasks.push({
          id: "firebase_rtdb",
          name: "Firebase RTDB Access",
          category: "Config Info & OAuth",
          icon: "HardDrive",
          isFirebaseDb: true,
          firebaseUrl: parsedConfig.firebaseUrl,
          url: `${parsedConfig.firebaseUrl}/.json`,
          method: "GET",
        });
      }
      parsedConfig.oauthClients.forEach((id, idx) => {
        tasks.push({
          id: `oauth_${idx}`,
          name: `OAuth Client ID`,
          category: "Config Info & OAuth",
          icon: "Lock",
          isOauth: true,
          clientId: id,
        });
      });
    }
    return tasks;
  }, [parsedConfig]);

  const startProbe = async () => {
    if (!parsedConfig || !parsedConfig.apiKeys.length) return;
    if (abortControllerRef.current) abortControllerRef.current.abort();

    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus("probing");
    setResults({});
    setGlobalError(null);

    const promises = allTasks.map(async (service) => {
      if (controller.signal.aborted) return;
      try {
        let res;
        if (service.isOauth) {
          res = await fetch("/api/probe-oauth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ clientId: service.clientId }),
            signal: controller.signal,
          });
        } else if (service.isFirebaseDb) {
          res = await fetch("/api/probe-firebase", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ firebaseUrl: service.firebaseUrl }),
            signal: controller.signal,
          });
        } else {
          res = await fetch("/api/probe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              apiKey: parsedConfig.apiKeys[0],
              accessToken,
              serviceId: service.id,
            }),
            signal: controller.signal,
          });
        }

        const data = await res.json();

        if (controller.signal.aborted) return;

        if (
          data.state === "invalid_key" &&
          !service.isOauth &&
          !service.isFirebaseDb
        ) {
          setGlobalError(data.msg || "API Key is invalid");
          controller.abort();
        } else {
          setResults((prev) => ({ ...prev, [service.id]: data }));
        }
      } catch (err: any) {
        if (err.name === "AbortError") return;
        setResults((prev) => ({
          ...prev,
          [service.id]: { state: "error", msg: err.message },
        }));
      }
    });

    await Promise.allSettled(promises);
    if (!controller.signal.aborted) {
      setStatus("done");
    } else {
      setStatus("idle");
    }
  };

  const enabledCount = Object.values(results).filter(
    (r: any) => r.state === "enabled",
  ).length;
  const disabledCount = Object.values(results).filter(
    (r: any) => r.state === "disabled",
  ).length;
  const restrictedCount = Object.values(results).filter(
    (r: any) => r.state === "restricted",
  ).length;
  const testedCount = Object.keys(results).length;

  const getStatusDisplay = (serviceId: string) => {
    const res = results[serviceId];
    if (!res) {
      if (status === "probing")
        return {
          label: "Waiting...",
          icon: Loader2,
          classes: "text-gray-400 bg-gray-900",
          spin: true,
        };
      return {
        label: "Untested",
        icon: Lock,
        classes: "text-gray-500 bg-gray-900",
        spin: false,
      };
    }
    switch (res.state) {
      case "enabled":
        return {
          label: "Enabled",
          icon: Unlock,
          classes:
            "text-emerald-400 bg-emerald-400/10 border-emerald-400/20 border",
          spin: false,
        };
      case "disabled":
        return {
          label: "Disabled",
          icon: Lock,
          classes: "text-rose-400 bg-rose-400/10 border-rose-400/20 border",
          spin: false,
        };
      case "restricted":
        return {
          label: "Restricted",
          icon: ShieldAlert,
          classes: "text-amber-400 bg-amber-400/10 border-amber-400/20 border",
          spin: false,
        };
      case "error":
        return {
          label: "Error",
          icon: AlertCircle,
          classes:
            "text-orange-400 bg-orange-400/10 border-orange-400/20 border",
          spin: false,
        };
      default:
        return {
          label: "Unknown",
          icon: AlertCircle,
          classes: "text-gray-400 bg-gray-900",
          spin: false,
        };
    }
  };

  const categories = Array.from(new Set(allTasks.map((s) => s.category)));
  const primaryApiKey = parsedConfig?.apiKeys?.[0];

  return (
    <div className="min-h-screen bg-gray-950 text-slate-300 font-sans selection:bg-indigo-500/30">
      <header className="border-b border-white/5 bg-gray-950/50 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400">
              <Key size={20} />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-slate-100">
                Google API Key Prober
              </h1>
              <p className="text-xs text-slate-500">
                Discover permissions and enabled services
              </p>
            </div>
          </div>
          {testedCount > 0 && !globalError && (
            <div className="flex items-center gap-4 text-sm font-medium">
              <div className="flex items-center gap-2 text-emerald-400">
                <Unlock size={14} /> {enabledCount}
              </div>
              <div className="flex items-center gap-2 text-rose-400">
                <Lock size={14} /> {disabledCount}
              </div>
              <div className="flex items-center gap-2 text-amber-400">
                <ShieldAlert size={14} /> {restrictedCount}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12 space-y-12">
        {/* Input Section */}
        <div className="max-w-3xl bg-gray-900 border border-white/5 rounded-2xl p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent" />
          <h2 className="text-lg font-medium text-white mb-2">Probe Target</h2>
          <p className="text-sm text-slate-400 mb-6">
            Paste an API key or google-services.json content below to discover
            which services are enabled. Probes are executed securely from the
            backend to avoid CORS restrictions.
          </p>

          <div className="flex flex-col gap-4">
            <textarea
              value={inputData}
              onChange={(e) => setInputData(e.target.value)}
              placeholder="Paste AIzaSy... OR complete google-services.json payload here..."
              className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-slate-100 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 min-h-[120px] resize-y"
              disabled={status === "probing"}
              onKeyDown={(e) =>
                e.key === "Enter" && (e.ctrlKey || e.metaKey) && startProbe()
              }
            />

            <AnimatePresence>
              {parsedConfig?.type === "json" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 overflow-hidden"
                >
                  <div className="flex items-center gap-2 text-indigo-400 mb-3 text-sm font-semibold">
                    <FileJson size={16} /> JSON Configuration Detected
                  </div>
                  <div className="grid grid-cols-2 gap-x-8 gap-y-2 text-sm">
                    {parsedConfig.projectId && (
                      <div className="flex justify-between border-b border-indigo-500/10 pb-1">
                        <span className="text-slate-500">Project ID</span>
                        <span className="text-slate-200 font-mono text-xs">
                          {parsedConfig.projectId}
                        </span>
                      </div>
                    )}
                    {parsedConfig.projectNumber && (
                      <div className="flex justify-between border-b border-indigo-500/10 pb-1">
                        <span className="text-slate-500">Project Number</span>
                        <span className="text-slate-200 font-mono text-xs">
                          {parsedConfig.projectNumber}
                        </span>
                      </div>
                    )}
                    {parsedConfig.firebaseUrl && (
                      <div className="flex justify-between border-b border-indigo-500/10 pb-1">
                        <span className="text-slate-500">Firebase URL</span>
                        <span
                          className="text-slate-200 font-mono text-xs truncate max-w-[200px]"
                          title={parsedConfig.firebaseUrl}
                        >
                          {parsedConfig.firebaseUrl}
                        </span>
                      </div>
                    )}
                    {parsedConfig.storageBucket && (
                      <div className="flex justify-between border-b border-indigo-500/10 pb-1">
                        <span className="text-slate-500">Storage Bucket</span>
                        <span
                          className="text-slate-200 font-mono text-xs truncate max-w-[200px]"
                          title={parsedConfig.storageBucket}
                        >
                          {parsedConfig.storageBucket}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-b border-indigo-500/10 pb-1 col-span-2">
                      <span className="text-slate-500">
                        Found Configurations
                      </span>
                      <span className="text-slate-200 font-mono text-xs truncate">
                        {parsedConfig.apiKeys.length} API Keys,{" "}
                        {parsedConfig.oauthClients.length} OAuth Clients
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <button
              onClick={startProbe}
              disabled={
                status === "probing" ||
                !parsedConfig ||
                !parsedConfig.apiKeys.length
              }
              className="bg-indigo-600 self-start hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white px-8 py-3 rounded-xl font-medium flex items-center gap-2 transition-all mt-2"
            >
              {status === "probing" ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Search size={18} />
              )}
              Probe{" "}
              {primaryApiKey
                ? parsedConfig?.type === "json"
                  ? "Config & Key"
                  : "Key"
                : "Target"}
            </button>
          </div>

          <div className="flex flex-col gap-4 mt-8 border-t border-white/5 pt-8">
            <div className="flex flex-col items-start gap-4">
              <div className="space-y-1">
                <h3 className="text-sm font-medium text-white">
                  OAuth 2.0 Access Token
                </h3>
                <p className="text-xs text-slate-500">
                  Provide an access token to test services that require user
                  authentication.
                </p>
              </div>
              {parsedConfig?.oauthClients?.[0] && (
                <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-4 text-sm max-w-full">
                  <p className="text-indigo-300 font-medium mb-3">
                    How to get an Access Token (External App Audit)
                  </p>
                  <p className="text-indigo-400/80 mb-3 text-xs leading-relaxed">
                    Because this is an external Client ID parsed from{" "}
                    <code>google-services.json</code>, you cannot use a standard
                    OAuth login button here. Google requires the redirect URI to
                    exactly match the target application's registered domains.
                  </p>
                  <p className="text-slate-300 text-xs mb-2">
                    <b>Method A: Intercept traffic (Web & Android)</b>
                    <br />
                    <b>For Web:</b> Go to the target application's actual
                    website, log in, and paste the script below into the{" "}
                    <b>DevTools Console (F12)</b> to intercept the Bearer Token.
                    <br />
                    <br />
                    <b>For Android:</b> Set up an intercepting proxy like{" "}
                    <a
                      href="https://httptoolkit.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-indigo-300"
                    >
                      HTTP Toolkit
                    </a>{" "}
                    (requires 1-click ADB integration) or Burp Suite. Run the
                    app on an emulator, trigger a request, and look for{" "}
                    <code>Authorization: Bearer ya29...</code> headers in
                    requests to Firebase or Google APIs.
                    <br />
                    <br />
                    <i>Web Intercept Script:</i>
                  </p>
                  <code className="block bg-black/40 text-[10px] text-pink-400 p-2.5 rounded border border-white/5 mb-4 break-all select-all font-mono whitespace-pre overflow-x-auto">
                    {`(function() {
  if (window.__tokSearchActive) return;
  window.__tokSearchActive = true;
  
  console.log('%c🔍 Searching for tokens in storage...', 'color: cyan; font-weight: bold;');
  const findGToken = (str) => {
    if (typeof str !== 'string') return null;
    let match = str.match(/(ya29\\.[a-zA-Z0-9_\\-]+)/);
    if (!match) match = str.match(/([a-zA-Z0-9_\\-]{30,})/); // generic long token fallback
    return match ? match[1] : null;
  };

  const searchObj = (obj, name) => {
    try {
      for (let k in obj) {
        let t = typeof obj[k] === 'string' && obj[k].length > 20 ? findGToken(obj[k]) : null;
        if (t) console.log('\\n%cFound Potential Token in '+name+'['+k+']: \\n'+t, 'color: #0f0; font-size: 14px; font-family: monospace;');
      }
    } catch(e) {}
  };

  searchObj(localStorage, 'localStorage');
  searchObj(sessionStorage, 'sessionStorage');
  setTimeout(() => searchObj(sessionStorage, 'sessionStorage (delayed)'), 2000);
  setTimeout(() => searchObj(localStorage, 'localStorage (delayed)'), 2000);
  
  try {
    for (let c of document.cookie.split(';')) {
      let t = findGToken(c);
      if (t) console.log('\\n%cFound Potential Token in Cookies: \\n'+t, 'color: #0f0; font-size: 14px; font-family: monospace;');
    }
  } catch(e){}

  console.log('%c📡 Intercepting Network Requests...', 'color: cyan; font-weight: bold;');
  const F = window.fetch;
  window.fetch = function() {
    try {
      let h = arguments[1]?.headers;
      let url = arguments[0];
      if (typeof url === 'string' && url.includes('token=')) console.log('%cFetch URL token: ' + url, 'color: yellow');
      if (h) {
         let auth = h instanceof Headers ? (h.get('authorization') || h.get('x-authorization')) : (h?.authorization || h?.Authorization);
         if (!auth && typeof h === 'object') {
           for (let k in h) if (/auth|token|bearer/i.test(k)) auth = h[k];
         }
         if (auth) {
            let isGgl = typeof auth === 'string' && auth.includes('ya29.');
            console.log('\\n%cFetch Auth Header: \\n'+auth, 'color:' + (isGgl ? '#0f0' : '#fa0') + ';font-size:14px');
         }
      }
    } catch(e){}
    return F.apply(this, arguments);
  };

  const X = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function(k, v) {
    try {
      if (typeof k === 'string' && typeof v === 'string') {
        if (/authorization|bearer|token/i.test(k) || /bearer/i.test(v) || /ya29\\./.test(v)) {
           let isGgl = v.includes('ya29.');
           console.log('\\n%cXHR Header ['+k+']: \\n'+v, 'color:' + (isGgl ? '#0f0' : '#fa0') + ';font-size:14px');
        }
      }
    } catch(e){}
    return X.apply(this, arguments);
  };
})();`}
                  </code>
                  <p className="text-slate-300 text-xs">
                    <b>Method B: Generate your own test token (Fastest)</b>
                    <br />
                    If you just want to test what data is exposed to <i>
                      any
                    </i>{" "}
                    authorized user, use the{" "}
                    <a
                      href="https://developers.google.com/oauthplayground/"
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-indigo-300"
                    >
                      Google OAuth Playground
                    </a>{" "}
                    to generate a custom token for your own Google account.
                    Paste{" "}
                    <code>https://www.googleapis.com/auth/cloud-platform</code>{" "}
                    into the "Input your own scopes" box, authorize, exchange,
                    and copy the Access Token. Google validates the token's
                    scopes, often ignoring which specific Client ID generated
                    it.
                  </p>
                </div>
              )}
            </div>
            <input
              type="text"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="ya29.a0..."
              className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-slate-100 font-mono text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
              disabled={status === "probing"}
            />
          </div>

          <AnimatePresence>
            {globalError && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-3 text-rose-400 text-sm"
              >
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <p>{globalError}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Results Section */}
        <div className="grid gap-10">
          {categories.map((category) => {
            const categoryServices = allTasks.filter(
              (s) => s.category === category,
            );
            return (
              <div key={category} className="space-y-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                  {category}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {categoryServices.map((service) => {
                    const st = getStatusDisplay(service.id);
                    const StatusIcon = st.icon;
                    const resultData = results[service.id];

                    const ServiceIcon =
                      (LucideIcons as any)[service.icon] ||
                      LucideIcons.HelpCircle;

                    return (
                      <button
                        key={service.id}
                        onClick={() =>
                          !service.isOauth && setSelectedService(service)
                        }
                        disabled={service.isOauth}
                        className={`text-left group relative bg-gray-900 border border-white/5 rounded-xl p-5 transition-all duration-300 ${!service.isOauth ? "hover:border-indigo-500/50 hover:bg-gray-800/80 cursor-pointer" : "opacity-80 cursor-default"}`}
                      >
                        <div className="flex flex-col h-full gap-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="p-2 rounded-lg bg-white/5 text-slate-400 group-hover:text-slate-300 transition-colors">
                              <ServiceIcon size={20} strokeWidth={1.5} />
                            </div>
                            <div
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium uppercase tracking-widest ${st.classes}`}
                            >
                              {st.spin ? (
                                <StatusIcon
                                  size={10}
                                  className="animate-spin"
                                />
                              ) : (
                                <StatusIcon size={10} />
                              )}
                              {st.label}
                            </div>
                          </div>

                          <div className="space-y-1">
                            {service.isOauth ? (
                              <>
                                <h4 className="font-medium text-slate-200 truncate pr-2">
                                  {service.name}
                                </h4>
                                <p
                                  className="text-[10px] text-slate-500 font-mono truncate"
                                  title={service.clientId}
                                >
                                  {service.clientId}
                                </p>
                              </>
                            ) : (
                              <h4 className="font-medium text-slate-200 leading-tight pr-2">
                                {service.name}
                              </h4>
                            )}
                            {resultData?.msg &&
                              resultData.state !== "enabled" && (
                                <p
                                  className="text-xs text-slate-500 line-clamp-2 mt-1 leading-snug"
                                  title={resultData.msg}
                                >
                                  {resultData.msg}
                                </p>
                              )}
                            {resultData?.msg &&
                              resultData.state === "enabled" && (
                                <p
                                  className="text-[11px] text-emerald-400/80 line-clamp-2 mt-0.5 leading-snug font-mono"
                                  title={resultData.msg}
                                >
                                  {resultData.msg}
                                </p>
                              )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </main>

      <AnimatePresence>
        {selectedService && (
          <ApiExplorer
            service={selectedService}
            parsedConfig={parsedConfig}
            accessToken={accessToken}
            onClose={() => setSelectedService(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
