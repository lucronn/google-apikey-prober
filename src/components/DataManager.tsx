import { useState, useEffect } from "react";
import { Loader2, Plus, RefreshCw, Trash2, Edit2, Save, X, ChevronRight, ChevronDown, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

const TreeNode = ({ name, value, path, onUpdate, onDelete, onAdd }: any) => {
  const [expanded, setExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");

  const isObject = value !== null && typeof value === 'object';
  
  const handleSave = () => {
    let parsed;
    try {
      parsed = JSON.parse(editValue);
    } catch {
      parsed = editValue; 
    }
    onUpdate(path, parsed);
    setIsEditing(false);
  };

  const handleAdd = () => {
    if (!newKey.trim()) return;
    let parsed;
    try {
      parsed = JSON.parse(newValue);
    } catch {
      parsed = newValue; 
    }
    onAdd(path, newKey, parsed);
    setIsAdding(false);
    setNewKey("");
    setNewValue("");
    setExpanded(true);
  };

  return (
    <div className="pl-4 border-l border-white/10 my-1 font-mono text-sm">
      <div className="flex items-center gap-2 group hover:bg-white/5 p-1 rounded -ml-4 pl-4 transition-colors">
        {isObject ? (
          <button onClick={() => setExpanded(!expanded)} className="p-0.5 text-slate-400 hover:text-white">
            {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          </button>
        ) : <div className="w-4" />}
        
        <span className="text-indigo-300 font-semibold">{name}:</span>
        
        {!isObject && !isEditing && (
          <span className="text-emerald-400 truncate max-w-[200px] sm:max-w-[400px]">
            {typeof value === 'string' ? `"${value}"` : String(value)}
          </span>
        )}

        {isEditing && (
          <div className="flex items-center gap-2 flex-1">
            <input 
              autoFocus
              className="bg-black border border-indigo-500/50 rounded px-2 py-0.5 text-slate-200 w-full"
              value={editValue}
              onChange={e => setEditValue(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSave()}
            />
            <button onClick={handleSave} className="text-emerald-400 p-1"><Save size={14}/></button>
            <button onClick={() => setIsEditing(false)} className="text-rose-400 p-1"><X size={14}/></button>
          </div>
        )}

        <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 ml-auto">
          {!isEditing && !isObject && (
            <button onClick={() => { setIsEditing(true); setEditValue(typeof value === 'string' ? value : JSON.stringify(value)); }} className="text-slate-400 hover:text-indigo-400 p-1"><Edit2 size={14}/></button>
          )}
          {isObject && (
            <button onClick={() => setIsAdding(true)} className="text-slate-400 hover:text-emerald-400 p-1"><Plus size={14}/></button>
          )}
          {path !== '' && (
             <button onClick={() => onDelete(path)} className="text-slate-400 hover:text-rose-400 p-1"><Trash2 size={14}/></button>
          )}
        </div>
      </div>

      {isAdding && (
         <div className="flex items-center gap-2 mt-2 ml-4 p-2 bg-black/30 rounded border border-white/5">
           <input placeholder="Key" value={newKey} onChange={e=>setNewKey(e.target.value)} className="bg-black border border-white/10 rounded px-2 py-1 text-slate-200 w-1/3" />
           <input placeholder="Value (JSON or string)" value={newValue} onChange={e=>setNewValue(e.target.value)} className="bg-black border border-white/10 rounded px-2 py-1 text-slate-200 flex-1" />
           <button onClick={handleAdd} className="text-emerald-400 p-1"><Save size={14}/></button>
           <button onClick={() => setIsAdding(false)} className="text-rose-400 p-1"><X size={14}/></button>
         </div>
      )}

      {expanded && isObject && Object.entries(value).map(([k, v]) => (
        <TreeNode 
          key={k} 
          name={k} 
          value={v} 
          path={path ? `${path}/${k}` : k} 
          onUpdate={onUpdate}
          onDelete={onDelete}
          onAdd={onAdd}
        />
      ))}
      
      {expanded && isObject && Object.keys(value).length === 0 && (
         <div className="ml-6 text-slate-500 italic text-xs">Empty</div>
      )}
    </div>
  );
};

export default function DataManager({ parsedConfig, accessToken }: any) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dbUrl = parsedConfig?.firebaseUrl;

  const fetchData = async () => {
    if (!dbUrl) return;
    setLoading(true);
    setError(null);
    try {
      const hdrs: Record<string, string> = { "Content-Type": "application/json" };
      let finalUrl = dbUrl;
      const isRTDB = dbUrl.includes("firebaseio.com");
      if (isRTDB) finalUrl += "/.json";
      
      if (accessToken) {
         hdrs["Authorization"] = `Bearer ${accessToken}`;
      } else if (parsedConfig.apiKeys?.[0]) {
         finalUrl += `${finalUrl.includes('?') ? '&' : '?'}key=${parsedConfig.apiKeys[0]}`;
      }

      const res = await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proxyUrl: finalUrl,
          method: "GET",
          headers: hdrs
        }),
      });
      const d = await res.json();
      if (d.status >= 400) {
         throw new Error(d.body || d.statusText);
      }
      
      const parsed = d.body ? JSON.parse(d.body) : null;
      setData(parsed || {});
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [dbUrl, accessToken]);

  const handleUpdate = async (path: string, val: any) => {
    if (!dbUrl) return;
    try {
      const ht = { "Content-Type": "application/json", ...(accessToken ? {"Authorization": `Bearer ${accessToken}`} : {}) };
      
      const isRTDB = dbUrl.includes("firebaseio.com");
      let fU = isRTDB ? `${dbUrl}/${path}.json` : `${dbUrl}/${path}`;
      
      if (!accessToken && parsedConfig.apiKeys?.[0]) {
        fU += `${fU.includes('?') ? '&' : '?'}key=${parsedConfig.apiKeys[0]}`;
      }
      
      await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proxyUrl: fU,
          method: "PUT",
          headers: ht,
          body: JSON.stringify(val)
        })
      });
      fetchData();
    } catch {}
  };

  const handleDelete = async (path: string) => {
    if (!dbUrl) return;
    try {
      const ht = { "Content-Type": "application/json", ...(accessToken ? {"Authorization": `Bearer ${accessToken}`} : {}) };
      
      const isRTDB = dbUrl.includes("firebaseio.com");
      let fU = isRTDB ? `${dbUrl}/${path}.json` : `${dbUrl}/${path}`;
      
      if (!accessToken && parsedConfig.apiKeys?.[0]) {
        fU += `${fU.includes('?') ? '&' : '?'}key=${parsedConfig.apiKeys[0]}`;
      }
      
      await fetch("/api/proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proxyUrl: fU,
          method: "DELETE",
          headers: ht
        })
      });
      fetchData();
    } catch {}
  };

  const handleAdd = async (parentPath: string, key: string, val: any) => {
     handleUpdate(parentPath ? `${parentPath}/${key}` : key, val);
  };

  if (!dbUrl) {
    return (
      <div className="flex-1 flex items-center justify-center text-slate-500 font-medium">
        No Firebase RTDB URL configured in this project snippet.
      </div>
    );
  }

  return (
    <div className="p-6 flex flex-col h-full bg-gray-950 overflow-hidden relative">
      <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/5">
        <div>
          <h2 className="text-lg font-semibold text-white">Data Manager</h2>
          <p className="text-xs text-slate-400 font-mono mt-1">{dbUrl}</p>
        </div>
        <button onClick={fetchData} disabled={loading} className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-lg text-sm text-white transition-colors">
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Refresh Data
        </button>
      </div>

      <div className="flex-1 overflow-auto bg-black/40 border border-white/5 rounded-xl p-4">
        {loading && !data && (
           <div className="h-full flex items-center justify-center text-slate-500">
              <Loader2 className="animate-spin" size={24} />
           </div>
        )}
        {error && (
           <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-lg flex items-center gap-3">
             <AlertCircle size={20} />
             <div className="text-sm">
                <strong className="block mb-1">Failed to read database</strong>
                {error}
             </div>
           </div>
        )}
        {!loading && !error && data !== null && (
           <TreeNode 
             name="root" 
             value={data} 
             path="" 
             onUpdate={handleUpdate} 
             onDelete={handleDelete}
             onAdd={handleAdd}
           />
        )}
      </div>
    </div>
  );
}
