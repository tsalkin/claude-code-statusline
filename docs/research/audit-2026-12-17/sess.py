import json,collections,datetime,sys
P={"claude-opus-5-5":(4,20,0.2,5,8),"claude-fable-5-2":(8,40,0.2,10,16),"claude-sonnet-5-5":(2,10,0.1,2.5,4),"claude-haiku-5-5":(0.1,0.5,0.01,0.125,0.2)}
K_NF,K_F,K_CR=14.1,7.6,271.7
end=datetime.datetime(2026,12,17,5,13,tzinfo=datetime.timezone.utc); start=end-datetime.timedelta(days=7)
S=collections.defaultdict(lambda:{"usd":0,"pts":0,"n":0,"maxctx":0,"models":collections.Counter(),"side":0,"cr":0,"cw":0,"out":0,"t0":None,"t1":None})
seen=set()
for f in (__import__("os").path.expanduser("~/.claude/pace-band/spend/2026-12.jsonl"),):
    for l in open(f):
        r=json.loads(l)
        if "claude-code-statusline" not in r.get("project",""): continue
        ts=datetime.datetime.fromisoformat(r["ts"].replace("Z","+00:00"))
        if not(start<=ts<end): continue
        if r["msg"] in seen: continue
        seen.add(r["msg"])
        m=r["model"]; p=P.get(m)
        if not p: continue
        i,o,cr,c5,c1=p
        u_in=r["input_tokens"]*i/1e6; u_out=r["output_tokens"]*o/1e6; u_cr=r["cache_read_input_tokens"]*cr/1e6
        u_cw=(r.get("cache_5m",0)*c5+r.get("cache_1h",0)*c1)/1e6
        ncr=u_in+u_out+u_cw
        pts=(ncr/K_F if "fable" in m else ncr/K_NF)+u_cr/K_CR
        s=S[r["session"]]
        s["usd"]+=ncr+u_cr; s["pts"]+=pts; s["n"]+=1; s["cr"]+=u_cr; s["cw"]+=u_cw; s["out"]+=u_out
        ctx=r["input_tokens"]+r["cache_read_input_tokens"]+r["cache_creation_input_tokens"]
        s["maxctx"]=max(s["maxctx"],ctx); s["models"][m.replace("claude-","")+(" агент" if r["side"] else "")]+=pts; s["side"]+=pts if r["side"] else 0
        s["t0"]=min(s["t0"] or ts,ts); s["t1"]=max(s["t1"] or ts,ts)
tot=sum(s["pts"] for s in S.values()); usd=sum(s["usd"] for s in S.values())
print(f"проект за 7 дн.: ${usd:.0f}, {tot:.2f} п. лимита, бесед {len(S)}")
for sid,s in sorted(S.items(),key=lambda x:-x[1]["pts"])[:6]:
    print(f"{sid} {s['t0']:%d.%m %H:%M}–{s['t1']:%d.%m %H:%M} UTC ${s['usd']:.1f} {s['pts']:.2f} п. ({s['pts']/tot*100:.0f} %) ответов {s['n']} макс.контекст {s['maxctx']//1000} тыс.; агенты {s['side']/s['pts']*100:.0f} %; "+", ".join(f"{k} {v:.2f}" for k,v in s["models"].most_common(4)))
