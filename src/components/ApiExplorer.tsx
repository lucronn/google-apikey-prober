import { useState, useEffect } from "react";
import {
  X,
  Play,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Database,
  Shield,
  Activity,
  Globe,
  Settings2,
  Box,
  Fingerprint,
  FileJson,
  Blocks
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { getCapabilities } from "../lib/apiCapabilities";
import DataManager from "./DataManager";
import DiscoveryDashboard from "./DiscoveryDashboard";

export default function ApiExplorer({
  service,
  parsedConfig,
  accessToken,
  onClose,
}: any) {
  const [tab, setTab] = useState<"dashboard" | "gui" | "data">("dashboard");

  const capabilities = getCapabilities(service.id, service.name);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="w-full max-w-6xl bg-gray-950 border border-indigo-500/30 rounded-2xl shadow-2xl flex flex-col h-[90vh] overflow-hidden relative"
      >
        <div className="flex items-center justify-between p-5 border-b border-indigo-500/20 bg-indigo-950/20">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30 text-indigo-400">
               <Activity size={20} />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white flex items-center gap-2">
                {service.name}
              </h2>
              <div className="flex items-center gap-3 text-xs text-indigo-300/70 mt-1">
                <span className="bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded text-indigo-300">
                   {service.category}
                </span>
                <span className="font-mono text-slate-400">{service.id}</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded-lg text-slate-400 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex border-b border-white/5 px-6">
          <button 
            onClick={() => setTab('dashboard')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${tab === 'dashboard' ? 'border-indigo-400 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
          >
            Dashboard
          </button>
          
          <button 
            onClick={() => setTab('gui')}
            className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${tab === 'gui' ? 'border-indigo-400 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
          >
            <Blocks size={16} /> API Explorer GUI
          </button>
          
          {service.isFirebaseDb && (
            <button 
              onClick={() => setTab('data')}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${tab === 'data' ? 'border-indigo-400 text-indigo-400' : 'border-transparent text-slate-400 hover:text-slate-300'}`}
            >
              <Database size={16} /> Database Manager
            </button>
          )}
        </div>

        <div className="flex-1 overflow-hidden flex flex-col relative">
          
          {tab === 'dashboard' && (
            <div className="p-8 space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-300 overflow-y-auto w-full h-full">
               
               {/* Project Context */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                   <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                     <Box size={16} className="text-indigo-400" /> Environment Context
                   </h3>
                   <div className="space-y-3">
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">Project ID</span>
                       <span className="text-sm font-mono text-slate-200">
                         {parsedConfig?.projectId || 'Not injected'}
                       </span>
                     </div>
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">Project Number</span>
                       <span className="text-sm font-mono text-slate-200">
                         {parsedConfig?.projectNumber || 'Not injected'}
                       </span>
                     </div>
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">App ID</span>
                       <span className="text-sm font-mono text-slate-200">
                         {parsedConfig?.appId || 'Not injected'}
                       </span>
                     </div>
                     <div className="flex justify-between items-center">
                       <span className="text-xs text-slate-400">Target Framework</span>
                       <span className="text-sm font-mono text-slate-200">
                         {parsedConfig?.client ? 'Android / Mobile' : 'Web / Node.js'}
                       </span>
                     </div>
                   </div>
                 </div>

                 <div className="bg-white/5 border border-white/10 rounded-xl p-5">
                   <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                     <Shield size={16} className="text-emerald-400" /> Security & Auth
                   </h3>
                   <div className="space-y-3">
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">API Key Configured</span>
                       <span className={`text-sm font-medium ${parsedConfig?.apiKeys?.length ? 'text-emerald-400' : 'text-rose-400'}`}>
                         {parsedConfig?.apiKeys?.length ? 'Yes' : 'No'}
                       </span>
                     </div>
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">OAuth Client IDs</span>
                       <span className={`text-sm font-medium ${parsedConfig?.oauthClients?.length ? 'text-emerald-400' : 'text-slate-500'}`}>
                         {parsedConfig?.oauthClients?.length || 0} Clients
                       </span>
                     </div>
                     <div className="flex justify-between items-center pb-2 border-b border-white/5">
                       <span className="text-xs text-slate-400">Access Token</span>
                       <span className={`text-sm font-medium ${accessToken ? 'text-emerald-400' : 'text-rose-400'}`}>
                         {accessToken ? 'Intercepted' : 'Not Found'}
                       </span>
                     </div>
                     <div className="flex justify-between items-center">
                       <span className="text-xs text-slate-400">Data Origin</span>
                       <span className="text-xs font-mono text-slate-400 truncate max-w-[150px]">
                         {parsedConfig?.firebaseUrl || parsedConfig?.storageBucket || 'REST API'}
                       </span>
                     </div>
                   </div>
                 </div>
               </div>

               {/* Capabilities */}
               <div>
                  <h3 className="text-lg font-semibold text-white mb-4">Capabilities</h3>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                     {capabilities.map((cap, idx) => (
                       <div key={idx} className="bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-4 flex gap-3">
                         <CheckCircle2 size={18} className="text-indigo-400 flex-shrink-0 mt-0.5" />
                         <span className="text-sm text-indigo-100/90 leading-relaxed">{cap}</span>
                       </div>
                     ))}
                  </div>
               </div>

               {/* Source Configuration */}
               {parsedConfig && parsedConfig.raw && (
                 <div>
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                       <FileJson size={20} className="text-slate-400" /> Raw Configuration
                    </h3>
                    <div className="bg-black/50 border border-white/10 rounded-xl p-4 overflow-auto max-h-64 scrollbar-thin scrollbar-thumb-indigo-500/30">
                       <pre className="text-xs font-mono text-slate-300 leading-relaxed">
                          {JSON.stringify(parsedConfig.raw, null, 2)}
                       </pre>
                    </div>
                 </div>
               )}
               
               {/* Actions Default */}
               <div className="bg-white/5 border border-white/10 rounded-xl p-6 flex flex-col md:flex-row gap-6 items-center justify-between">
                  <div>
                    <h3 className="text-white font-medium mb-1">Interactive Interfaces</h3>
                    <p className="text-sm text-slate-400 max-w-xl">Dynamically generated GUI for {service.name} to view resources, fill parameters, and execute actions.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {service.isFirebaseDb && (
                      <button onClick={() => setTab('data')} className="bg-white/10 hover:bg-white/20 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors border border-white/10">
                        Firebase Database
                      </button>
                    )}
                    <button onClick={() => setTab('gui')} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2.5 rounded-lg text-sm font-medium transition-colors shadow-lg shadow-indigo-600/20 flex items-center gap-2">
                      <Blocks size={16} /> Open API GUI
                    </button>
                  </div>
               </div>

            </div>
          )}

          {tab === 'data' && service.isFirebaseDb && (
             <DataManager parsedConfig={parsedConfig} accessToken={accessToken} />
          )}

          {tab === 'gui' && (
             <DiscoveryDashboard service={service} parsedConfig={parsedConfig} accessToken={accessToken} />
          )}

        </div>
      </motion.div>
    </motion.div>
  );
}
