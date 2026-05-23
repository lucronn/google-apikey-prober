import { useState, useEffect, useMemo } from "react";
import { Loader2, Play, AlertCircle, Maximize2, Settings2, Shield, Webhook, Sparkles, Code2 } from "lucide-react";
import { fetchDiscoveryDoc } from "../lib/discoveryApi";
import SmartDashboard from "./SmartDashboard";

function getFlattenedResources(resources: any, prefix = ""): { name: string; methods: any }[] {
  let flattened: { name: string; methods: any }[] = [];
  for (const [key, val] of Object.entries(resources || {})) {
    const p = prefix ? prefix + "." + key : key;
    if ((val as any).methods) {
      flattened.push({ name: p, methods: (val as any).methods });
    }
    if ((val as any).resources) {
      flattened = flattened.concat(getFlattenedResources((val as any).resources, p));
    }
  }
  return flattened;
}

export default function DiscoveryDashboard({ service, accessToken, parsedConfig }: any) {
  const [doc, setDoc] = useState<any>(null);
  const [loadingDoc, setLoadingDoc] = useState(true);
  const [errorHeader, setErrorHeader] = useState<string | null>(null);

  const [resourceName, setResourceName] = useState<string>("");
  const [methodName, setMethodName] = useState<string>("");
  
  const [paramsInputs, setParamsInputs] = useState<Record<string, string>>({});
  const [requestBody, setRequestBody] = useState<string>("");

  const [response, setResponse] = useState<any>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [activeTab, setActiveTab] = useState<"smart" | "advanced">("smart");

  const flattenedResources = useMemo(() => {
    if (!doc) return [];
    let res = getFlattenedResources(doc.resources);
    if (doc.methods) {
      res = [{ name: 'Global Methods', methods: doc.methods }].concat(res);
    }
    return res;
  }, [doc]);

  useEffect(() => {
    setLoadingDoc(true);
    fetchDiscoveryDoc(service.url)
      .then(d => {
        setDoc(d);
        let flat = getFlattenedResources(d.resources);
        if (d.methods) {
          flat = [{ name: 'Global Methods', methods: d.methods }].concat(flat);
        }
        if (flat.length > 0) {
          const firstRes = flat[0].name;
          setResourceName(firstRes);
          const firstMeth = flat[0].methods ? Object.keys(flat[0].methods)[0] || "" : "";
          setMethodName(firstMeth);
        }
      })
      .catch(e => setErrorHeader(e.message))
      .finally(() => setLoadingDoc(false));
  }, [service.url]);

  const handleResourceChange = (resVar: string) => {
    setResourceName(resVar);
    const res = flattenedResources.find(r => r.name === resVar);
    const firstMeth = res && res.methods ? Object.keys(res.methods)[0] : "";
    setMethodName(firstMeth || "");
    setParamsInputs({});
    setRequestBody("");
    setResponse(null);
  };

  const currentMethod = useMemo(() => {
    const res = flattenedResources.find(r => r.name === resourceName);
    return res?.methods?.[methodName];
  }, [flattenedResources, resourceName, methodName]);

  const handleSend = async () => {
    if (!currentMethod) return;
    setStatus("loading");
    setResponse(null);

    let path = currentMethod.path as string;
    const searchParams = new URLSearchParams();

    // Fill path and query params
    for (const [key, val] of Object.entries(paramsInputs)) {
      if (!val) continue;
      const paramDef = (currentMethod as any).parameters?.[key];
      if (paramDef?.location === "path") {
        path = path.replace(`{${key}}`, encodeURIComponent(String(val)));
      } else {
        searchParams.append(key, String(val));
      }
    }

    if (!accessToken && parsedConfig?.apiKeys?.[0]) {
      searchParams.append("key", parsedConfig.apiKeys[0]);
    }

    const fullUrl = `https://${new URL(service.url).hostname}/${doc?.servicePath || ''}${path}?${searchParams.toString()}`;
    const meth = currentMethod.httpMethod || "GET";

    try {
      const hdrs: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) hdrs["Authorization"] = `Bearer ${accessToken}`;

      const res = await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proxyUrl: fullUrl,
          method: meth,
          headers: hdrs,
          body: ["POST", "PUT", "PATCH"].includes(meth) && requestBody ? requestBody : undefined
        })
      });
      const data = await res.json();
      setResponse({
        status: data.status,
        statusText: data.statusText,
        body: data.body,
        headers: data.headers,
        url: fullUrl
      });
      setStatus("done");
    } catch (e: any) {
      setResponse({ error: e.message, status: 500, statusText: "Internal Error" });
      setStatus("error");
    }
  };

  const handleQuickAction = (action: any) => {
    setActiveTab("advanced");
    setResourceName(action.resource);
    setMethodName(action.method);
    setParamsInputs(action.params || {});
    setRequestBody("");
    setResponse(null);
    setStatus("idle");
  };

  if (loadingDoc) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-slate-500 font-medium">
        <Loader2 className="animate-spin mb-4" size={32} />
        Loading API schema for {service.name}...
      </div>
    );
  }

  if (errorHeader || !doc) {
    return (
      <div className="flex-1 p-6">
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl flex items-center gap-3">
          <AlertCircle size={20} />
          <div>
            <strong className="block mb-1">Could not load Discovery Document</strong>
            {errorHeader}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 bg-gray-950 overflow-hidden">
      {/* Tab Switcher */}
      <div className="flex items-center px-6 border-b border-white/5 bg-gray-900/50">
        <button
          onClick={() => setActiveTab("smart")}
          className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all relative ${
            activeTab === "smart" ? "text-indigo-400" : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Sparkles size={16} />
          Smart Dashboard
          {activeTab === "smart" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]" />}
        </button>
        <button
          onClick={() => setActiveTab("advanced")}
          className={`flex items-center gap-2 px-6 py-4 text-sm font-medium transition-all relative ${
            activeTab === "advanced" ? "text-emerald-400" : "text-slate-500 hover:text-slate-300"
          }`}
        >
          <Code2 size={16} />
          Advanced Explorer
          {activeTab === "advanced" && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />}
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {activeTab === "smart" ? (
          <SmartDashboard doc={doc} service={service} onActionClick={handleQuickAction} />
        ) : (
          <div className="flex flex-col lg:flex-row divide-y lg:divide-y-0 lg:divide-x divide-white/5 flex-1 overflow-hidden">
            {/* Left Form */}
            <div className="p-6 lg:w-1/2 overflow-y-auto space-y-6">
              <div className="flex items-center gap-4 border-b border-indigo-500/20 pb-4">
                 <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/30">
                    <Webhook className="text-indigo-400" size={20} />
                 </div>
                 <div>
                   <h3 className="font-semibold text-white">{doc.title} {doc.version}</h3>
                   <p className="text-xs text-slate-400 max-w-sm truncate">{doc.description}</p>
                 </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Resource</label>
                  <select
                    value={resourceName}
                    onChange={(e) => handleResourceChange(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 text-emerald-400 font-mono text-sm rounded-lg px-3 py-2 outline-none focus:border-indigo-500"
                  >
                    {flattenedResources.map(r => (
                      <option key={r.name} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Method</label>
                  <select
                    value={methodName}
                    onChange={(e) => setMethodName(e.target.value)}
                    className="w-full bg-black/40 border border-white/10 text-emerald-400 font-mono text-sm rounded-lg px-3 py-2 outline-none focus:border-indigo-500"
                  >
                    {Object.keys(flattenedResources.find(r => r.name === resourceName)?.methods || {}).map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>

              {currentMethod && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs font-mono bg-black/30 p-2 rounded border border-white/5 text-slate-300">
                     <span className={`font-bold ${currentMethod.httpMethod === 'GET' ? 'text-blue-400' : 'text-emerald-400'}`}>
                       {currentMethod.httpMethod}
                     </span>
                     <span>{currentMethod.path}</span>
                  </div>
                  {currentMethod.description && (
                     <p className="text-sm text-slate-400 bg-white/5 p-3 rounded-lg border border-white/10">{currentMethod.description}</p>
                  )}

                  {currentMethod.parameters && Object.keys(currentMethod.parameters).length > 0 && (
                    <div className="space-y-3 pt-4">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">Parameters</label>
                      {Object.entries(currentMethod.parameters).map(([key, pdef]: [string, any]) => (
                        <div key={key}>
                          <label className="text-sm text-slate-300 flex items-center gap-2 mb-1">
                            {key}
                            {pdef.required && <span className="text-rose-400 text-xs">*</span>}
                            <span className="text-slate-600 font-mono text-[10px]">{pdef.type} ({pdef.location})</span>
                          </label>
                          <input
                            type="text"
                            placeholder={pdef.description || ""}
                            value={paramsInputs[key] || ""}
                            onChange={e => setParamsInputs({ ...paramsInputs, [key]: e.target.value })}
                            className="w-full bg-black/40 border border-white/10 text-slate-200 text-sm rounded-lg px-3 py-2 outline-none focus:border-indigo-500"
                          />
                        </div>
                      ))}
                    </div>
                  )}

                  {currentMethod.request && (
                    <div className="space-y-3 pt-4">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Request Body ({currentMethod.request.$ref})
                      </label>
                      <textarea
                        value={requestBody}
                        onChange={e => setRequestBody(e.target.value)}
                        className="w-full min-h-[150px] bg-black/40 border border-white/10 text-slate-200 font-mono text-sm rounded-lg px-3 py-2 outline-none focus:border-indigo-500"
                        placeholder="{}"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Result */}
            <div className="p-6 lg:w-1/2 flex flex-col bg-gray-900 relative">
              <div className="flex items-center justify-between mb-4">
                <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Inspector
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={handleSend}
                    disabled={status === "loading"}
                    className="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white px-5 py-2 rounded-lg font-medium flex items-center gap-2 text-sm transition-colors"
                  >
                    {status === "loading" ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} />}
                    Execute
                  </button>
                </div>
              </div>

              <div className="flex-1 bg-black/50 border border-white/5 rounded-xl text-sm font-mono overflow-auto p-4 relative">
                {status === "idle" && !response && (
                  <div className="absolute inset-0 flex items-center justify-center text-slate-600">
                    Run the API call to see results
                  </div>
                )}
                {response && (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3 border-b border-white/10 pb-3">
                      <span className={`px-2 py-0.5 rounded text-xs font-bold ${response.status >= 200 && response.status < 300 ? "bg-emerald-500/20 text-emerald-400" : "bg-rose-500/20 text-rose-400"}`}>
                        {response.status} {response.statusText}
                      </span>
                      <span className="text-xs text-slate-500 bg-white/5 border border-white/10 px-2 py-0.5 rounded truncate max-w-xs">{response.url}</span>
                    </div>

                    <div className="text-slate-300 whitespace-pre overflow-x-auto text-xs pb-10 max-h-[60vh]">
                      {(() => {
                        try {
                          if (response.body) {
                            const parsed = JSON.parse(response.body);
                            return JSON.stringify(parsed, null, 2);
                          }
                          return response.body || response.error || "Empty response";
                        } catch (e) {
                          return response.body;
                        }
                      })()}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
