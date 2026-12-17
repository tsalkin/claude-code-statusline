import json,collections,datetime,os
end=datetime.datetime(2026,12,17,5,13,tzinfo=datetime.timezone.utc); start=end-datetime.timedelta(days=8)
P={"claude-opus-5-5":8,"claude-fable-5-2":16,"claude-sonnet-5-5":4,"claude-haiku-5-5":0.2}
K={"claude-fable-5-2":7.6}
rows=[];seen=set()
for l in open(__import__("os").path.expanduser("~/.claude/pace-band/spend/2026-12.jsonl")):
    r=json.loads(l)
    if r["msg"] in seen or r["side"]: continue
    seen.add(r["msg"])
    ts=datetime.datetime.fromisoformat(r["ts"].replace("Z","+00:00"))
    if start<=ts<end: rows.append((r["session"],ts,r))
rows.sort(key=lambda x:(x[0],x[1]))
targets=[];prev={}
for s,ts,r in rows:
    p=prev.get(s)
    if r["cache_creation_input_tokens"]>=100000 and p and (ts-p).total_seconds()>3600 and ts>=end-datetime.timedelta(days=7):
        targets.append(r)
    prev[s]=ts
def kind(t):
    if "cross-session-message" in t or "agent-message" in t: 
        if "Квитанция" in t[:600] or "К сведению" in t[:600]: return "стук соседа: квитанция/к сведению"
        return "стук соседа: просьба/письмо"
    if "Stop hook feedback" in t: return "возврат стража"
    if "task-notification" in t: return "уведомление фоновой задачи"
    if "scheduled" in t.lower() or "<<autonomous" in t: return "расписание"
    return "сообщение владельца"
C=collections.Counter();W=collections.Counter()
cache={}
for r in targets:
    f=os.path.expanduser(f"~/.claude/projects/{r['project']}/{r['session']}.jsonl")
    if f not in cache:
        try: cache[f]=open(f).read().splitlines()
        except OSError: cache[f]=None
    lines=cache[f]; k="журнал не найден"
    if lines:
        idx=next((i for i,l in enumerate(lines) if r["msg"] in l),None)
        if idx is not None:
            k="не найдено"
            for l in reversed(lines[:idx]):
                try: d=json.loads(l)
                except: continue
                if d.get("type")=="user":
                    c=d["message"]["content"]
                    if isinstance(c,list) and all(isinstance(x,dict) and x.get("type")=="tool_result" for x in c): continue
                    t=c if isinstance(c,str) else " ".join(x.get("text","") for x in c if isinstance(x,dict))
                    k=kind(t); break
    pts=r["cache_creation_input_tokens"]*P.get(r["model"],8)/1e6/K.get(r["model"],14.1)
    C[k]+=1; W[k]+=pts
T=sum(W.values())
print(f"пробуждений после паузы >1 ч с перезаписью ≥100k: {len(targets)}, {T:.1f} п. лимита на перезапись")
for k,v in C.most_common(): print(f"  {k:36} {v:4d}  {W[k]:5.1f} п.")
